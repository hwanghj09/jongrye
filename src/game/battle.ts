import {
  ENEMIES, mapOfStage, MAX_MORALE, MAX_UNIT_LEVEL, STAGES, STUDENTS,
  type EnemyId, type Point, type StudentId,
} from '../data';

export interface Student {
  slot: number;
  kind: StudentId;
  hp: number;
  level: number;
  cooldown: number;
  stunned: number;
}

export interface Enemy {
  id: number;
  kind: EnemyId;
  distance: number;
  hp: number;
  maxHp: number;
  age: number;
  slow: number;
  ability: number;
  phase: 1 | 2 | 3;
}

export interface Battle {
  stage: number;
  wave: number;
  mode: 'ready' | 'wave' | 'victory' | 'defeat';
  hp: number;
  coins: number;
  spawnIndex: number;
  spawnTime: number;
  preparation: number;
  nextEnemy: number;
  students: Student[];
  enemies: Enemy[];
  defeated: number;
  leaks: number;
  loss: 'morale' | 'boss' | null;
}

export type BattleEvent =
  | { type: 'spawn'; kind: EnemyId }
  | { type: 'shot'; slot: number; kind: StudentId; from: Point; to: Point }
  | { type: 'enemy-action'; id: number; kind: 'teacher' | 'scold' | 'exam'; from: Point; to?: Point }
  | { type: 'ink'; at: Point; color: number }
  | { type: 'leak'; kind: EnemyId }
  | { type: 'boss'; phase: Enemy['phase'] }
  | { type: 'countdown' }
  | { type: 'class-start' }
  | { type: 'clear' }
  | { type: 'finish'; victory: boolean };

const routes = STAGES.map((_, index) => {
  const { path } = mapOfStage(index);
  const segments = path.slice(1).map((end, segmentIndex) => {
    const start = path[segmentIndex];
    return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) };
  });
  return {
    segments, end: path[path.length - 1],
    length: segments.reduce((total, segment) => total + segment.length, 0),
  };
});
const spawnPlans = STAGES.map((stage) => stage.waves.map((wave) =>
  wave.groups.flatMap(([kind, count, delay]) =>
    Array.from({ length: count }, () => ({ kind, delay })),
  ),
));

export function pathLength(stage: number): number {
  return routes[stage].length;
}

export function pointOnPath(stage: number, distance: number): Point {
  const route = routes[stage];
  let remaining = Math.max(0, distance);
  for (const segment of route.segments) {
    if (remaining <= segment.length) {
      const fraction = remaining / segment.length;
      return {
        x: segment.start.x + (segment.end.x - segment.start.x) * fraction,
        y: segment.start.y + (segment.end.y - segment.start.y) * fraction,
      };
    }
    remaining -= segment.length;
  }
  return route.end;
}

function within(from: Point, to: Point, range: number): boolean {
  return (from.x - to.x) ** 2 + (from.y - to.y) ** 2 <= range ** 2;
}

export function preparationSeconds(wave: number): number {
  return wave === 0 ? 18 : 8;
}

export function newBattle(stage = 0): Battle {
  return {
    stage, wave: 0, mode: 'ready', hp: MAX_MORALE, coins: STAGES[stage].startingCoins,
    spawnIndex: 0, spawnTime: 0, preparation: preparationSeconds(0), nextEnemy: 1, students: [], enemies: [],
    defeated: 0, leaks: 0, loss: null,
  };
}

export function currentPlan(battle: Battle) {
  return spawnPlans[battle.stage][battle.wave];
}

export function studentStats(student: Student) {
  const { damage, hp, range, interval } = STUDENTS[student.kind];
  const upgrades = student.level - 1;
  return {
    damage: Math.round(damage * (1 + 0.44 * upgrades)),
    hp: hp + 16 * upgrades,
    range: range + 13 * upgrades,
    interval: interval * (1 - 0.11 * upgrades),
  };
}

export function upgradeCost(student: Student): number {
  return Math.round(STUDENTS[student.kind].price * (student.level === 1 ? 0.65 : 1.05));
}

export function sellValue(student: Student): number {
  const paid = STUDENTS[student.kind].price + (student.level > 1 ? upgradeCost({ ...student, level: 1 }) : 0)
    + (student.level > 2 ? upgradeCost({ ...student, level: 2 }) : 0);
  return Math.floor(paid * 0.55);
}

function isActive(battle: Battle): boolean {
  return battle.mode === 'ready' || battle.mode === 'wave';
}

export function deploy(battle: Battle, kind: StudentId, slot: number): boolean {
  const data = STUDENTS[kind];
  if (!isActive(battle) || !mapOfStage(battle.stage).positions[slot] || battle.coins < data.price
    || battle.students.some((student) => student.slot === slot)) return false;
  battle.coins -= data.price;
  battle.students.push({ slot, kind, hp: data.hp, level: 1, cooldown: 0, stunned: 0 });
  return true;
}

export function upgrade(battle: Battle, slot: number): boolean {
  const student = battle.students.find((entry) => entry.slot === slot);
  if (!isActive(battle) || !student || student.level >= MAX_UNIT_LEVEL || battle.coins < upgradeCost(student)) return false;
  battle.coins -= upgradeCost(student);
  student.level += 1;
  student.hp = Math.min(studentStats(student).hp, student.hp + 27);
  return true;
}

export function sell(battle: Battle, slot: number): boolean {
  const index = battle.students.findIndex((entry) => entry.slot === slot);
  if (!isActive(battle) || index === -1) return false;
  battle.coins += sellValue(battle.students[index]);
  battle.students.splice(index, 1);
  return true;
}

function spawn(battle: Battle, kind: EnemyId, events: BattleEvent[], distance = 0) {
  const hp = kind === 'exam' ? ENEMIES.exam.hp : Math.round(ENEMIES[kind].hp * STAGES[battle.stage].enemyHealth);
  battle.enemies.push({
    id: battle.nextEnemy++, kind, hp, maxHp: hp, distance, age: 0,
    slow: 0, ability: kind === 'exam' ? 6.5 : kind === 'scold' ? 7.2 : 1.9, phase: 1,
  });
  events.push({ type: 'spawn', kind });
}

function speed(enemy: Enemy): number {
  const base = ENEMIES[enemy.kind].speed;
  if (enemy.kind === 'exam') return base * [1, 1.22, 1.5][enemy.phase - 1];
  const slow = enemy.slow > 0 ? 0.56 : 1;
  if (enemy.kind === 'assignment') return (base + Math.min(enemy.age * 3, 62)) * slow;
  if (enemy.kind === 'teacher' && enemy.hp <= enemy.maxHp * 0.45) return base * 1.3 * slow;
  return base * slow;
}

function enemyAbility(battle: Battle, enemy: Enemy, events: BattleEvent[]) {
  if (enemy.ability > 0 || enemy.distance < 75) return;
  const { kind, id } = enemy;
  if (kind !== 'exam' && kind !== 'teacher' && kind !== 'scold') return;
  const at = pointOnPath(battle.stage, enemy.distance);
  const action = { type: 'enemy-action', id, kind, from: at } as const;
  if (kind === 'scold') {
    spawn(battle, 'book', events, Math.max(0, enemy.distance - 52));
    enemy.ability = 8.4;
    events.push(action, { type: 'ink', at, color: ENEMIES.scold.color });
    return;
  }
  if (kind === 'exam') {
    spawn(battle, enemy.phase === 3 ? 'assignment' : 'book', events, Math.max(0, enemy.distance - 61));
    enemy.ability = [7.8, 6.4, 5.1][enemy.phase - 1];
    if (enemy.phase === 1) {
      events.push(action);
      return;
    }
  } else {
    enemy.ability = 3.1;
  }

  const { positions } = mapOfStage(battle.stage);
  let closest: Student | undefined;
  let minDistance = (enemy.kind === 'exam' ? 174 : 88) ** 2;
  for (const student of battle.students) {
    if (student.hp <= 0) continue;
    const position = positions[student.slot];
    const distance = (at.x - position.x) ** 2 + (at.y - position.y) ** 2;
    if (distance < minDistance) {
      minDistance = distance;
      closest = student;
    }
  }
  if (!closest) {
    if (kind === 'exam') events.push(action);
    return;
  }
  closest.hp -= enemy.kind === 'exam' ? 9 + enemy.phase * 2 : 7;
  if (enemy.kind === 'exam') closest.stunned = enemy.phase === 2 ? 1.25 : 1.75;
  const to = positions[closest.slot];
  events.push({ ...action, to }, { type: 'ink', at: to, color: 0xb34335 });
}

function damageEnemy(battle: Battle, enemy: Enemy, damage: number, events: BattleEvent[]) {
  const armor = enemy.kind === 'armored' ? ENEMIES.armored.armor : 0;
  enemy.hp = Math.max(0, enemy.hp - Math.max(1, damage - armor));
  if (enemy.hp === 0) {
    battle.defeated++;
    battle.coins += ENEMIES[enemy.kind].reward;
    events.push({ type: 'ink', at: pointOnPath(battle.stage, enemy.distance), color: ENEMIES[enemy.kind].color });
  } else if (enemy.kind === 'exam') {
    const ratio = enemy.hp / enemy.maxHp;
    const next = ratio <= 0.3 ? 3 : ratio <= 0.7 ? 2 : 1;
    // Emit crossed phases in order even when a single shot crosses two thresholds.
    while (enemy.phase < next) {
      enemy.phase = (enemy.phase + 1) as Enemy['phase'];
      enemy.ability = Math.min(enemy.ability, 1.1);
      events.push({ type: 'boss', phase: enemy.phase });
    }
  }
}

function attack(battle: Battle, student: Student, events: BattleEvent[]) {
  const stats = studentStats(student);
  const from = mapOfStage(battle.stage).positions[student.slot];
  let target: Enemy | undefined;
  let to: Point | undefined;
  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0 || enemy.distance < 23 || (target && enemy.distance <= target.distance)) continue;
    const at = pointOnPath(battle.stage, enemy.distance);
    if (within(from, at, stats.range)) {
      target = enemy;
      to = at;
    }
  }
  if (!target || !to) return;
  student.cooldown = stats.interval;
  events.push({ type: 'shot', slot: student.slot, kind: student.kind, from, to });

  let damage = stats.damage;
  if (student.kind === 'honor' && (target.kind === 'book' || target.kind === 'exam')) damage = Math.round(damage * 1.34);
  if (student.kind === 'athletics' && target.kind === 'exam') damage = Math.round(damage * 1.26);
  damageEnemy(battle, target, damage, events);

  if (student.kind === 'art') {
    for (const other of battle.enemies) {
      if (other !== target && other.hp > 0 && within(to, pointOnPath(battle.stage, other.distance), 63)) {
        damageEnemy(battle, other, Math.round(damage * 0.76), events);
      }
    }
  } else if (target.hp > 0 && target.kind !== 'exam') {
    if (student.kind === 'athletics') target.distance = Math.max(22, target.distance - 26);
    if (student.kind === 'sleeper') target.slow = 1.35;
  }
}

export function startWave(battle: Battle): BattleEvent[] {
  if (battle.mode !== 'ready') return [];
  battle.preparation = 0;
  battle.mode = 'wave';
  battle.spawnTime = 0.38;
  return [{ type: 'class-start' }];
}

export function stepBattle(battle: Battle, seconds: number): BattleEvent[] {
  if (battle.mode === 'ready') {
    const previous = Math.ceil(battle.preparation);
    battle.preparation = Math.max(0, battle.preparation - seconds);
    if (battle.preparation > 0) {
      return Math.ceil(battle.preparation) !== previous ? [{ type: 'countdown' }] : [];
    }
    return startWave(battle);
  }
  if (battle.mode !== 'wave') return [];
  const events: BattleEvent[] = [];
  const plan = currentPlan(battle);
  if (battle.spawnIndex < plan.length) battle.spawnTime -= seconds;
  while (battle.spawnTime <= 0 && battle.spawnIndex < plan.length) {
    const entry = plan[battle.spawnIndex++];
    spawn(battle, entry.kind, events);
    battle.spawnTime += entry.delay;
  }

  const length = pathLength(battle.stage);
  const suppression: Point[] = [];
  const moving = battle.enemies.length;
  for (let index = 0; index < moving; index++) {
    const enemy = battle.enemies[index];
    enemy.age += seconds;
    enemy.distance += speed(enemy) * seconds;
    enemy.slow = Math.max(0, enemy.slow - seconds);
    if (enemy.distance >= length) {
      battle.hp = Math.max(0, battle.hp - ENEMIES[enemy.kind].damage);
      battle.leaks++;
      events.push({ type: 'leak', kind: enemy.kind });
      if (battle.hp === 0 || enemy.kind === 'exam') {
        battle.loss = enemy.kind === 'exam' ? 'boss' : 'morale';
        battle.mode = 'defeat';
        events.push({ type: 'finish', victory: false });
        return events;
      }
    } else if (enemy.kind === 'exam' || enemy.kind === 'teacher' || enemy.kind === 'scold') {
      enemy.ability -= seconds;
      enemyAbility(battle, enemy, events);
      if (enemy.kind === 'scold') suppression.push(pointOnPath(battle.stage, enemy.distance));
    }
  }

  battle.enemies = battle.enemies.filter((enemy) => enemy.distance < length);
  battle.students = battle.students.filter((student) => student.hp > 0);
  const { positions } = mapOfStage(battle.stage);
  for (const student of battle.students) {
    student.stunned = Math.max(0, student.stunned - seconds);
    const suppressed = suppression.some((at) => within(at, positions[student.slot], ENEMIES.scold.radius));
    student.cooldown = Math.max(0, student.cooldown - seconds * (suppressed ? ENEMIES.scold.attackRate : 1));
    if (student.stunned === 0 && student.cooldown === 0) attack(battle, student, events);
  }
  battle.enemies = battle.enemies.filter((enemy) => enemy.hp > 0);

  if (battle.spawnIndex === plan.length && battle.enemies.length === 0) {
    const stage = STAGES[battle.stage];
    if (battle.wave === stage.waves.length - 1) {
      battle.mode = 'victory';
      events.push({ type: 'finish', victory: true });
    } else {
      const bonus = stage.waves[battle.wave].bonus;
      battle.coins += bonus;
      battle.hp = Math.min(MAX_MORALE, battle.hp + 5);
      for (const student of battle.students) {
        student.hp = Math.min(studentStats(student).hp, student.hp + 20);
        student.stunned = 0;
      }
      battle.wave += 1;
      battle.spawnIndex = 0;
      battle.spawnTime = 0;
      battle.mode = 'ready';
      battle.preparation = preparationSeconds(battle.wave);
      events.push({ type: 'clear' });
    }
  }
  return events;
}
