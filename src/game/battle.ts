import {
  BASE_STUDENT_IDS, chairBraced, chapterOf, damageTypeOf, ENEMIES, enemyDefense, isExam, isFinaleBoss, isTextbook, mapOfChapter, mapPaths, MAX_MORALE, MAX_UNIT_LEVEL, promotionFor, CHAPTERS, STUDENTS, studentUnlocked, tapeMotion, pitchTimerMotion,
  type ChapterId, type DamageType, type EnemyId, type Point, type StudentId,
} from '../data';
import { BRANCH_IDS } from './branches';
import { tripLegAt } from './event-chapters';
import { EARLY_WAVE_GROUPS, type FormationGroup } from './campaign';
import { SCHOOL_EVENTS } from './school-events';
import { cardAmount, NO_CARDS, type CardLevels } from './research-cards';
import { newSnackSkills, SNACK_SKILLS, SNACK_SKILL_IDS, SNACK_SUPPLY, TIMED_SNACK_SKILLS, type SnackSkillId, type SnackSkills } from './snack-skills';

export const TARGET_PRIORITY_LABELS = { front: '선두', highHp: '체력 높음', lowHp: '체력 낮음' } as const;
export type TargetPriority = keyof typeof TARGET_PRIORITY_LABELS;

export function isTargetPriority(value: unknown): value is TargetPriority {
  return typeof value === 'string' && Object.hasOwn(TARGET_PRIORITY_LABELS, value);
}

export interface Student {
  slot: number;
  kind: StudentId;
  specialization?: StudentId;
  guardRespawn?: number;
  level: number;
  cooldown: number;
  stunned: number;
  paid: number;
  targetPriority: TargetPriority;
}

export interface BreadGuard {
  slot: number;
  post: number;
  hp: number;
  cooldown: number;
  enemyId?: number;
}

export interface Enemy {
  id: number;
  kind: EnemyId;
  distance: number;
  lane?: number;
  hp: number;
  maxHp: number;
  age: number;
  slow: number;
  ability: number;
  phase: 1 | 2 | 3 | 4;
  mark?: { slot: number; remaining: number };
  armorDown?: number;
  stopped?: number;
  shield?: number;
  supportTarget?: number;
  latches?: number;
  lastDamageType?: DamageType;
  rewound?: true;
}

export function remainingLatches(enemy: Pick<Enemy, 'latches'>): number {
  return enemy.latches ?? ENEMIES.pencilCase.latches;
}

export interface Trap {
  slot: number;
  distance: number;
  lane?: number;
  damage: number;
  remaining: number;
}

export const BATTLE_LAYOUT_VERSION = 1;
export const WAVE_FORMATION_VERSION = 1;

export interface Battle {
  chapter: ChapterId;
  layoutVersion: typeof BATTLE_LAYOUT_VERSION;
  wave: number;
  mode: 'ready' | 'wave' | 'victory' | 'defeat';
  hp: number;
  coins: number;
  spawnIndex: number;
  spawnTime: number;
  formationVersion?: typeof WAVE_FORMATION_VERSION;
  preparation: number;
  tutorialSkipped?: true;
  lunch?: { menu?: LunchMenuId };
  vacation?: VacationPlanId;
  cards: CardLevels;
  emergencyUsed: boolean;
  snacks: SnackSkills;
  nextEnemy: number;
  students: Student[];
  enemies: Enemy[];
  guards: BreadGuard[];
  traps: Trap[];
  defeated: number;
  leaks: number;
  loss: 'morale' | 'boss' | null;
}

export type BattleEvent =
  | { type: 'spawn'; kind: EnemyId }
  | { type: 'shot'; slot: number; kind: StudentId; from: Point; to: Point }
  | { type: 'enemy-action'; id: number; kind: 'teacher' | 'scold' | 'exam' | 'finalExam'; from: Point; to?: Point }
  | { type: 'ink'; at: Point; color: number; paper?: true }
  | { type: 'splash'; at: Point; color: number; radius: number }
  | { type: 'leak'; kind: EnemyId; lane: number; moraleLost: number }
  | { type: 'boss'; phase: Enemy['phase'] }
  | { type: 'boss-warning' }
  | { type: 'schedule-warning' }
  | { type: 'enemy-status' }
  | { type: 'countdown' }
  | { type: 'snack-update' }
  | { type: 'emergency-heal'; amount: number }
  | { type: 'class-start' }
  | { type: 'clear' }
  | { type: 'trip-leg' }
  | { type: 'finish'; victory: boolean };

export const MIDTERM_PHASES = [
  { name: '시험 시작', summons: ['book', 'assignment'], interval: 10, stun: 0 },
  { name: '시간 부족', summons: ['book'], interval: 6.4, stun: 1.25 },
  { name: '종료 5분 전', summons: ['assignment', 'book', 'book'], interval: 5.1, stun: 2.15 },
] as const;
export const MIDTERM_AURA = { radius: 140, speedMultiplier: 1.15 } as const;
export const FINAL_EXAM_PHASES = [
  { name: '전 과목 시험 개시', warning: '전 과목 소환·보호막 예고', interval: 8.2, speed: 1, summons: ['book', 'bookMath', 'bookEnglish', 'bookScience', 'bookSocial'] },
  { name: '수행평가 총공세', warning: '과제 소환·출현 교란 예고', interval: 6.8, speed: 1.18, summons: ['assignment', 'assignment', 'assignment'] },
  { name: '학기말 기록', warning: '지원 적 소환·공격 봉인 예고', interval: 6.4, speed: 1.38, summons: ['record', 'scold'] },
  { name: '최후의 종례', warning: '최후의 연속 소환 예고', interval: 4.3, speed: 1.75, summons: ['bookEnglish', 'assignment', 'bookSocial'] },
] as const;
export const FINAL_EXAM_SHIELD = 325;
export const FINAL_EXAM_WARNING = 1.25;
export const FINAL_EXAM_TRANSITION = 1.4;
export const LUNCH_WAVE = 4;
export const LUNCH_BONUS = { coins: 35, seconds: 16 } as const;
export const LUNCH_MENUS = {
  chicken: { name: '치킨', attack: 1.12 },
  porkCutlet: { name: '돈가스', coins: 55 },
  curry: { name: '카레', rate: 1.12 },
  iceCream: { name: '아이스크림', morale: 14 },
  milk: { name: '우유', stun: 0.65 },
} as const;
export type LunchMenuId = keyof typeof LUNCH_MENUS;
export const LUNCH_MENU_IDS = Object.keys(LUNCH_MENUS) as LunchMenuId[];
export const VACATION_SECONDS = 24;
export const VACATION_PLANS = {
  homework: { name: '방학 숙제', effect: '전투 코인 +90', coins: 90 },
  picnic: { name: '간식 나들이', effect: '간식 +3', snacks: 3 },
  rest: { name: '푹 쉬기', effect: '1스테이지 HP 손실 절반', moraleDamage: 0.5 },
} as const;
export type VacationPlanId = keyof typeof VACATION_PLANS;
export const VACATION_PLAN_IDS = Object.keys(VACATION_PLANS) as VacationPlanId[];
export const ASSIGNMENT_URGENT_AGE = 10;
const SCHEDULE_PATTERN = { first: 3.4, interval: 6.2, warning: 1.2, nextDelay: 0.15 } as const;
export const PROMOTION_EFFECTS = {
  markTime: 3, markMultiplier: 1.2, armorTime: 3.5, armorReduction: 6, armorPierce: 0.6,
  sleepStop: 0.95, trapLifetime: 8, trapTrigger: 14, trapRadius: 62,
} as const;

const chapterIds: readonly ChapterId[] = [...CHAPTERS.map((_, index) => index), ...BRANCH_IDS];
const maps = new Set(chapterIds.flatMap((chapter) =>
  chapterOf(chapter).waves.map((_, wave) => mapOfChapter(chapter, wave))));
const routes = new Map([...maps].map((map) => [map, mapPaths(map).map((path) => {
  const segments = path.slice(1).map((end, segmentIndex) => {
    const start = path[segmentIndex];
    return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) };
  });
  return {
    segments, end: path[path.length - 1],
    length: segments.reduce((total, segment) => total + segment.length, 0),
  };
})] as const));

function buildSpawnPlan(groups: readonly FormationGroup[], wave: number, laneCount: number, spacing: number) {
  return groups.flatMap(([kind, count, delay, lane]) =>
    Array.from({ length: count }, () => ({ kind, delay: delay * spacing, lane })),
  ).map(({ kind, delay, lane }, index) => ({ kind, delay, lane: isExam(kind) ? 0 : lane ?? (wave + index) % laneCount }));
}

const spawnPlans = Object.fromEntries(chapterIds.map((chapter) => [chapter, chapterOf(chapter).waves.map((wave, waveIndex) => {
  const laneCount = routes.get(mapOfChapter(chapter, waveIndex))!.length;
  const spacing = wave.schoolEvent === 'nightStudy' ? SCHOOL_EVENTS.nightStudy.spawnDelay : 1;
  const groups = typeof chapter === 'number' ? EARLY_WAVE_GROUPS[chapter + 1]?.[waveIndex + 1] : undefined;
  return {
    original: buildSpawnPlan(wave.groups, waveIndex, laneCount, spacing),
    revised: groups && buildSpawnPlan(groups, waveIndex, laneCount, spacing),
  };
})] as const));

export function pathLength(chapter: ChapterId, lane = 0, wave = 0): number {
  return routes.get(mapOfChapter(chapter, wave))![lane].length;
}

type Route = NonNullable<ReturnType<typeof routes.get>>[number];

function pointOnRoute(route: Route, distance: number): Point {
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

export function pointOnPath(chapter: ChapterId, distance: number, lane = 0, wave = 0): Point {
  return pointOnRoute(routes.get(mapOfChapter(chapter, wave))![lane], distance);
}

export function routePoint(chapter: ChapterId, entry: { distance: number; lane?: number }, wave = 0): Point {
  return pointOnPath(chapter, entry.distance, entry.lane, wave);
}

const guardPosts = new Map([...routes].map(([map, paths]) => [map, map.positions.map((position) => {
  let nearest = { lane: 0, distance: 0, gap: Infinity };
  for (const [lane, path] of paths.entries()) {
    let distance = 0;
    for (const { start, end, length } of path.segments) {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const ratio = Math.max(0, Math.min(1, ((position.x - start.x) * dx + (position.y - start.y) * dy) / length ** 2));
      const gap = Math.hypot(position.x - start.x - dx * ratio, position.y - start.y - dy * ratio);
      if (gap < nearest.gap) nearest = { lane, distance: distance + ratio * length, gap };
      distance += length;
    }
  }
  const route = paths[nearest.lane];
  const front = Math.max(35, Math.min(nearest.distance, route.length - 88));
  return Array.from({ length: MAX_UNIT_LEVEL }, (_, post) => pointOnRoute(route, front + post * 27));
})] as const));

export function breadGuardPoint(chapter: ChapterId, guard: Pick<BreadGuard, 'slot' | 'post'>, wave = 0): Point {
  return guardPosts.get(mapOfChapter(chapter, wave))![guard.slot][guard.post];
}

function within(from: Point, to: Point, range: number): boolean {
  return (from.x - to.x) ** 2 + (from.y - to.y) ** 2 <= range ** 2;
}

export function isVacationStage(chapter: ChapterId, wave: number): boolean {
  return wave === 0 && Boolean(chapterOf(chapter).vacation);
}

export function preparationSeconds(chapter: ChapterId, wave: number, lunch = false): number {
  if (wave === 0) return isVacationStage(chapter, wave) ? VACATION_SECONDS : 18;
  if (lunch) return LUNCH_BONUS.seconds;
  if (chapter === 0) return 12;
  return chapterOf(chapter).waves[wave].schoolEvent === 'examSeason' ? SCHOOL_EVENTS.examSeason.breakSeconds : 8;
}

export function chooseLunch(battle: Battle, menu: LunchMenuId): boolean {
  if (battle.mode !== 'ready' || !battle.lunch || battle.lunch.menu
    || !LUNCH_MENU_IDS.includes(menu)) return false;
  battle.lunch.menu = menu;
  if (menu === 'porkCutlet') battle.coins += LUNCH_MENUS.porkCutlet.coins;
  if (menu === 'iceCream') battle.hp = Math.min(maxBattleHp(battle.cards), battle.hp + LUNCH_MENUS.iceCream.morale);
  return true;
}

export function chooseVacation(battle: Battle, plan: VacationPlanId): boolean {
  if (battle.mode !== 'ready' || !isVacationStage(battle.chapter, battle.wave) || battle.vacation
    || !VACATION_PLAN_IDS.includes(plan)) return false;
  battle.vacation = plan;
  if (plan === 'homework') battle.coins += VACATION_PLANS.homework.coins;
  if (plan === 'picnic') battle.snacks.count = Math.min(SNACK_SUPPLY.capacity, battle.snacks.count + VACATION_PLANS.picnic.snacks);
  return true;
}

function applyStun(battle: Battle, student: Student, duration: number) {
  const milkFactor = battle.lunch?.menu === 'milk' ? LUNCH_MENUS.milk.stun : 1;
  student.stunned = Math.max(student.stunned, duration * milkFactor);
}

function stunArea(battle: Battle, at: Point, { radius, stun, color }: { radius: number; stun: number; color: number }, events: BattleEvent[]) {
  const { positions } = mapOfChapter(battle.chapter, battle.wave);
  for (const student of battle.students) {
    if (within(at, positions[student.slot], radius)) applyStun(battle, student, stun);
  }
  events.push({ type: 'splash', at, color, radius });
}

export function maxBattleHp(cards: CardLevels) {
  return MAX_MORALE + cardAmount(cards, 'hp');
}

export function newBattle(chapter: ChapterId = 0, wave = 0, cards: CardLevels = NO_CARDS): Battle {
  const lunch = wave === LUNCH_WAVE;
  return {
    chapter, layoutVersion: BATTLE_LAYOUT_VERSION, wave, mode: 'ready', hp: maxBattleHp(cards),
    coins: chapterOf(chapter).startingCoins + 200 * wave + (wave === 0 ? cardAmount(cards, 'openingCoins') : 0) + (lunch ? LUNCH_BONUS.coins : 0),
    lunch: lunch ? {} : undefined, cards: Object.freeze({ ...cards }), emergencyUsed: false, snacks: newSnackSkills(),
    spawnIndex: 0, spawnTime: 0, preparation: preparationSeconds(chapter, wave, lunch), nextEnemy: 1, students: [], enemies: [],
    guards: [], traps: [], defeated: 0, leaks: 0, loss: null,
  };
}

export function currentPlan(battle: Pick<Battle, 'chapter' | 'wave'> & Partial<Pick<Battle, 'mode' | 'formationVersion'>>) {
  const { original, revised } = spawnPlans[battle.chapter][battle.wave];
  // An already-running wave from an older save keeps its original spawn index and schedule.
  const wasStartedBeforeRebalance = battle.mode === 'wave' && battle.formationVersion !== WAVE_FORMATION_VERSION;
  return wasStartedBeforeRebalance ? original : revised ?? original;
}

export function hasRevisedFormation(battle: Pick<Battle, 'chapter' | 'wave'>): boolean {
  return spawnPlans[battle.chapter][battle.wave].revised !== undefined;
}

export function currentWave(battle: Pick<Battle, 'chapter' | 'wave'>) {
  return chapterOf(battle.chapter).waves[battle.wave];
}

export function hasScheduleWarning(battle: Battle): boolean {
  return battle.mode === 'wave' && battle.spawnIndex < currentPlan(battle).length
    && battle.enemies.some((enemy) => enemy.kind === 'schedule' && enemy.hp > 0 && enemy.distance >= 75
      && enemy.ability <= SCHEDULE_PATTERN.warning);
}

export function finalExamPhase(hp: number, maxHp: number): Enemy['phase'] {
  const ratio = hp / maxHp;
  return ratio <= 0.25 ? 4 : ratio <= 0.5 ? 3 : ratio <= 0.75 ? 2 : 1;
}

export function finalExamWarning(battle: Battle): string | undefined {
  if (battle.mode !== 'wave' || !currentWave(battle).finale) return undefined;
  const boss = battle.enemies.find((enemy) => enemy.kind === 'finalExam' && enemy.hp > 0 && enemy.distance >= 75
    && enemy.ability <= FINAL_EXAM_WARNING);
  return boss && FINAL_EXAM_PHASES[boss.phase - 1].warning;
}

export function studentKind(student: Pick<Student, 'kind' | 'specialization'>): StudentId {
  return student.specialization ?? student.kind;
}

export const SYNERGY_LINK_RANGE = 120;
export const SYNERGIES = {
  cheer: { name: '응원단', members: ['athletics', 'music'], color: 0x335bb0, bonus: 15, effect: '공격속도' },
  sugar: { name: '당 충전', members: ['sleeper', 'snack'], color: 0x337d83, bonus: 40, effect: '하품 감속 지속시간' },
  alliance: { name: '학생 연합', members: ['leader', 'ace'], color: 0x6453a3, bonus: 12, range: 145, effect: '공격력' },
} as const;

type SynergyId = keyof typeof SYNERGIES;
const synergyIds = Object.keys(SYNERGIES) as SynergyId[];

export function synergyBonus(id: SynergyId, battle: Battle): number {
  return SYNERGIES[id].bonus * (currentWave(battle).schoolEvent === 'groupProject' ? SCHOOL_EVENTS.groupProject.synergy : 1);
}

function synergyMultiplier(id: SynergyId, battle: Battle) {
  return 1 + synergyBonus(id, battle) / 100;
}

interface SynergyLink {
  id: SynergyId;
  from: number;
  to: number;
}

export function synergyLinks(battle: Pick<Battle, 'chapter' | 'wave' | 'students'>): SynergyLink[] {
  const { positions } = mapOfChapter(battle.chapter, battle.wave);
  const units = battle.students.map((student) => ({ slot: student.slot, kind: studentKind(student) }));
  const links: SynergyLink[] = [];
  for (const id of synergyIds) {
    const [first, second] = SYNERGIES[id].members;
    const partners = units.filter((unit) => unit.kind === second);
    for (const unit of units) {
      if (unit.kind !== first) continue;
      for (const partner of partners) {
        if (within(positions[unit.slot], positions[partner.slot], SYNERGY_LINK_RANGE)) {
          links.push({ id, from: unit.slot, to: partner.slot });
        }
      }
    }
  }
  return links;
}

export function synergyApplies(link: SynergyLink, slot: number, positions: readonly Point[]): boolean {
  if (link.from === slot || link.to === slot) return true;
  const range = SYNERGIES.alliance.range;
  return link.id === 'alliance' && (within(positions[link.from], positions[slot], range)
    || within(positions[link.to], positions[slot], range));
}

export function studentStats(student: Pick<Student, 'kind' | 'specialization' | 'level'>, cards: CardLevels = NO_CARDS) {
  const { damage, range, interval } = STUDENTS[studentKind(student)];
  const upgrades = student.level - 1;
  return {
    damage: Math.round(damage * (1 + 0.44 * upgrades)) + cardAmount(cards, 'attack'),
    range: (range + 13 * upgrades) * (1 + cardAmount(cards, 'range') / 100),
    interval: interval * (1 - 0.11 * upgrades) / (1 + cardAmount(cards, 'attackSpeed') / 100),
  };
}

export function upgradeCost(student: Pick<Student, 'kind' | 'level'>, cards: CardLevels): number {
  const base = Math.round(STUDENTS[student.kind].price * (student.level === 1 ? 0.65 : 1.05));
  return Math.max(1, Math.round(base * (100 - cardAmount(cards, 'upgradeDiscount')) / 100));
}

export function deploymentPrice(kind: StudentId): number {
  return STUDENTS[kind].price;
}

export function sellValue(student: Pick<Student, 'paid'>): number {
  return Math.floor(student.paid * 55 / 100);
}

function isActive(battle: Battle): boolean {
  return battle.mode === 'ready' || battle.mode === 'wave';
}

export const BREAD_GUARDS = { respawn: 9, courierRespawn: 7, interval: 0.85, reach: 22 } as const;

export function isBreadGuardTower(kind: StudentId): boolean {
  return kind === 'snack' || (promotionFor('snack')?.options.includes(kind) ?? false);
}

export function breadGuardRange(cards: CardLevels) {
  return BREAD_GUARDS.reach * (1 + cardAmount(cards, 'range') / 100);
}

export function breadGuardStats(student: Pick<Student, 'kind' | 'specialization' | 'level'>, cards: CardLevels = NO_CARDS) {
  const kind = studentKind(student);
  if (!isBreadGuardTower(kind)) return undefined;
  const attackMultiplier = kind === 'snackSpender' ? 1.3 : 1;
  return {
    count: student.level,
    hp: [136, 184, 224][student.level - 1] + (kind === 'snackSupplier' ? 24 : 0),
    damage: Math.round(studentStats(student).damage * attackMultiplier) + cardAmount(cards, 'attack'),
    interval: BREAD_GUARDS.interval / (1 + cardAmount(cards, 'attackSpeed') / 100),
    range: breadGuardRange(cards),
    respawn: kind === 'snackCourier' ? BREAD_GUARDS.courierRespawn : BREAD_GUARDS.respawn,
  };
}

export function recruitBreadGuards(battle: Battle, student: Student, seconds = 0) {
  const stats = breadGuardStats(student);
  if (!stats) return;
  if (student.guardRespawn) {
    student.guardRespawn = Math.max(0, student.guardRespawn - seconds);
    if (student.guardRespawn > 0) return;
    delete student.guardRespawn;
  }
  for (let post = 0; post < stats.count; post++) {
    if (!battle.guards.some((guard) => guard.slot === student.slot && guard.post === post)) {
      battle.guards.push({ slot: student.slot, post, hp: stats.hp, cooldown: 0 });
    }
  }
}

function increaseBreadGuardHealth(battle: Battle, student: Student, previousMaxHp: number | undefined) {
  const stats = breadGuardStats(student);
  if (previousMaxHp === undefined || !stats || stats.hp <= previousMaxHp) return;
  for (const guard of battle.guards) {
    if (guard.slot === student.slot && guard.hp > 0) guard.hp += stats.hp - previousMaxHp;
  }
}

function woundedBreadGuard(battle: Battle, guard: BreadGuard) {
  const owner = battle.students.find((student) => student.slot === guard.slot);
  const stats = owner && breadGuardStats(owner);
  return Boolean(stats && guard.hp < stats.hp);
}

export function snackSkillUnavailable(battle: Battle, id: SnackSkillId): string | undefined {
  const cooldown = battle.snacks.cooldowns[id];
  if (cooldown) return `대기 ${Math.ceil(cooldown)}초`;
  if (!isActive(battle) || (id !== 'snackTime' && battle.mode !== 'wave')) return '전투 시작 후 사용';
  if (battle.snacks.count < SNACK_SKILLS[id].cost) return '간식 부족';
  if (id === 'snackTime' && battle.hp === maxBattleHp(battle.cards) && !battle.guards.some((guard) => woundedBreadGuard(battle, guard))) return '회복 대상 없음';
  if (id === 'notes' && !battle.students.length) return '배치한 학생 필요';
  if (id === 'deadline' && !battle.enemies.some((enemy) => enemy.kind === 'assignment' && enemy.hp > 0)) return '수행평가 등장 후 사용';
}

export function useSnackSkill(battle: Battle, id: SnackSkillId, slot?: number): boolean {
  if (!SNACK_SKILL_IDS.includes(id) || snackSkillUnavailable(battle, id)) return false;
  if (id === 'notes' && !battle.students.some((unit) => unit.slot === slot)) return false;
  const { snacks } = battle;
  if (id === 'snackTime') {
    const heal = SNACK_SKILLS.snackTime.heal;
    battle.hp = Math.min(maxBattleHp(battle.cards), battle.hp + heal);
    for (const guard of battle.guards) {
      const owner = battle.students.find((student) => student.slot === guard.slot);
      const stats = owner && breadGuardStats(owner);
      if (stats) guard.hp = Math.min(stats.hp, guard.hp + heal);
    }
  } else if (id === 'deadline') {
    for (const enemy of battle.enemies) if (enemy.kind === 'assignment') enemy.age = 0;
  } else {
    snacks.active[id] = SNACK_SKILLS[id].duration;
    if (id === 'notes') snacks.notesSlot = slot;
  }
  snacks.count -= SNACK_SKILLS[id].cost;
  snacks.cooldowns[id] = SNACK_SKILLS[id].cooldown;
  return true;
}

function tickSnackSkills(battle: Battle, seconds: number, events: BattleEvent[]) {
  const { snacks } = battle;
  let changed = false;
  for (const id of SNACK_SKILL_IDS) {
    const before = snacks.cooldowns[id];
    if (!before) continue;
    const time = Math.max(0, before - seconds);
    snacks.cooldowns[id] = time || undefined;
    if (Math.ceil(before) !== Math.ceil(time)) changed = true;
  }
  for (const id of TIMED_SNACK_SKILLS) {
    const before = snacks.active[id];
    if (!before) continue;
    const time = Math.max(0, before - seconds);
    snacks.active[id] = time || undefined;
    if (Math.ceil(before) !== Math.ceil(time)) changed = true;
    if (id === 'study') {
      const { interval, coins } = SNACK_SKILLS.study;
      battle.coins += (Math.ceil(before / interval) - Math.ceil(time / interval)) * coins;
    }
  }
  if (!snacks.active.notes) delete snacks.notesSlot;
  if (changed) events.push({ type: 'snack-update' });
}

export function deploy(battle: Battle, kind: StudentId, slot: number): boolean {
  if (!isActive(battle) || !BASE_STUDENT_IDS.includes(kind) || !deploymentSlotAllowed(battle, slot)
    || battle.students.some((student) => student.slot === slot)) return false;
  const price = deploymentPrice(kind);
  if (battle.coins < price) return false;
  battle.coins -= price;
  const student: Student = { slot, kind, level: 1, cooldown: 0, stunned: 0, targetPriority: 'front', paid: price };
  battle.students.push(student);
  recruitBreadGuards(battle, student);
  return true;
}

export function deploymentSlotAllowed(battle: Battle, slot: number): boolean {
  return Boolean(mapOfChapter(battle.chapter, battle.wave).positions[slot]) && (currentWave(battle).schoolEvent !== 'seatSwap'
    || !SCHOOL_EVENTS.seatSwap.blockedSlots.some((blocked) => blocked === slot));
}

export function setTargetPriority(battle: Battle, slot: number, priority: unknown): boolean {
  if (!isActive(battle) || !isTargetPriority(priority)) return false;
  const student = battle.students.find((entry) => entry.slot === slot);
  if (!student || student.targetPriority === priority || isBreadGuardTower(studentKind(student))) return false;
  student.targetPriority = priority;
  return true;
}

export function upgrade(battle: Battle, slot: number): boolean {
  const student = battle.students.find((entry) => entry.slot === slot);
  if (!isActive(battle) || !student || student.level >= MAX_UNIT_LEVEL) return false;
  const cost = upgradeCost(student, battle.cards);
  if (battle.coins < cost) return false;
  const previousGuardHp = breadGuardStats(student)?.hp;
  battle.coins -= cost;
  student.paid += cost;
  student.level += 1;
  increaseBreadGuardHealth(battle, student, previousGuardHp);
  recruitBreadGuards(battle, student);
  return true;
}

export interface PromotionProgress {
  midtermCleared: boolean;
  unlocked: readonly StudentId[];
}

export const BROADCAST_RADIUS = 145;
const midtermChapter = CHAPTERS.findIndex((chapter) => chapter.waves.some((wave) => wave.groups.some(([enemy]) => enemy === 'exam')));
const midtermWave = CHAPTERS[midtermChapter].waves.findIndex((wave) => wave.groups.some(([enemy]) => enemy === 'exam'));

export function passedMidterm(battle: Battle): boolean {
  return battle.chapter === midtermChapter && (battle.wave > midtermWave || battle.mode === 'victory');
}

export function promotionUnlockRequirement(kind: StudentId, progress: PromotionProgress): string | undefined {
  if (!studentUnlocked(kind, progress.unlocked)) return '캐릭터 상점 또는 연구실에서 해금';
  if (kind === 'leader' && !progress.midtermCleared) return '중간고사 스테이지 클리어';
}

export function promotionRequirement(battle: Battle, slot: number, kind: StudentId, progress: PromotionProgress): string | undefined {
  const unlock = promotionUnlockRequirement(kind, progress);
  if (unlock) return unlock;
  if (kind === 'music') {
    const { positions } = mapOfChapter(battle.chapter, battle.wave);
    if (!battle.students.some((unit) => unit.slot !== slot && within(positions[slot], positions[unit.slot], BROADCAST_RADIUS))) {
      return '지원 범위 안에 다른 타워 배치';
    }
  }
  return undefined;
}

export function promote(battle: Battle, slot: number, kind: StudentId, progress: PromotionProgress): boolean {
  const student = battle.students.find((unit) => unit.slot === slot);
  if (!isActive(battle) || !student || student.level !== MAX_UNIT_LEVEL || student.specialization) return false;
  const promotion = promotionFor(student.kind);
  if (!promotion || !promotion.options.includes(kind) || battle.coins < promotion.cost
    || promotionRequirement(battle, slot, kind, progress)) return false;
  const previousGuardHp = breadGuardStats(student)?.hp;
  battle.coins -= promotion.cost;
  student.paid += promotion.cost;
  student.specialization = kind;
  increaseBreadGuardHealth(battle, student, previousGuardHp);
  return true;
}

export function sell(battle: Battle, slot: number): boolean {
  const index = battle.students.findIndex((entry) => entry.slot === slot);
  if (!isActive(battle) || index === -1) return false;
  battle.coins += sellValue(battle.students[index]);
  battle.students.splice(index, 1);
  battle.guards = battle.guards.filter((guard) => guard.slot !== slot);
  battle.traps = battle.traps.filter((trap) => trap.slot !== slot);
  return true;
}

function spawn(battle: Battle, kind: EnemyId, events: BattleEvent[], distance = 0, lane = 0) {
  const hp = kind === 'finalExam' && !isFinaleBoss(battle.chapter, battle.wave, kind) ? ENEMIES.finalExam.mockHp
    : isExam(kind) ? ENEMIES[kind].hp : Math.round(ENEMIES[kind].hp * currentWave(battle).enemyHealth);
  const ability = kind === 'speakerBox' ? ENEMIES.speakerBox.firstPulse
    : kind === 'chalkEraser' ? ENEMIES.chalkEraser.cleanseInterval
    : isExam(kind) ? 6.5 : kind === 'scold' ? 7.2 : kind === 'schedule' ? SCHEDULE_PATTERN.first : 1.9;
  battle.enemies.push({
    id: battle.nextEnemy++, kind, hp, maxHp: hp, distance, lane, age: 0,
    slow: 0, ability, phase: 1,
  });
  events.push({ type: 'spawn', kind });
}

function speed(enemy: Enemy, battle: Battle): number {
  const base = ENEMIES[enemy.kind].speed;
  if (isFinaleBoss(battle.chapter, battle.wave, enemy.kind)) return base * FINAL_EXAM_PHASES[enemy.phase - 1].speed;
  if (isExam(enemy.kind)) return base * [1, 1.22, 1.5][enemy.phase - 1];
  const slow = battle.snacks.active.broadcast ? SNACK_SKILLS.broadcast.speed : enemy.slow > 0 ? 0.56 : 1;
  if (enemy.kind === 'assignment') return (base + Math.min(enemy.age * 3, 62)) * slow;
  if (enemy.kind === 'teacher' && enemy.hp <= enemy.maxHp * 0.45) return base * 1.3 * slow;
  if (enemy.kind === 'foldingChair' && chairBraced(enemy.age)) return 0;
  if (enemy.kind === 'tapeReel' && slow === 1 && tapeMotion(enemy.age) === 'dash') return base * ENEMIES.tapeReel.multiplier;
  if (enemy.kind === 'relayRunner' && enemy.age < ENEMIES.relayRunner.sprint) return base * ENEMIES.relayRunner.multiplier * slow;
  if (enemy.kind === 'pitchTimer' && slow === 1 && pitchTimerMotion(enemy.age) === 'dash') return base * ENEMIES.pitchTimer.multiplier;
  return base * slow;
}

function advanceNextSpawn(battle: Battle) {
  if (battle.spawnIndex < currentPlan(battle).length) battle.spawnTime = Math.min(battle.spawnTime, SCHEDULE_PATTERN.nextDelay);
}

function finaleAbility(battle: Battle, enemy: Enemy, events: BattleEvent[]) {
  const pattern = FINAL_EXAM_PHASES[enemy.phase - 1];
  const at = routePoint(battle.chapter, enemy, battle.wave);
  pattern.summons.forEach((kind, index) => spawn(battle, kind, events, Math.max(0, enemy.distance - 56 - index * 22), enemy.lane));
  enemy.ability = pattern.interval;
  if (enemy.phase === 1) enemy.shield = FINAL_EXAM_SHIELD;
  if (enemy.phase === 2) advanceNextSpawn(battle);
  if (enemy.phase === 3) {
    const { positions } = mapOfChapter(battle.chapter, battle.wave);
    const nearby = battle.students.map((student) => {
      const point = positions[student.slot];
      return { student, point, distance: (point.x - at.x) ** 2 + (point.y - at.y) ** 2 };
    }).filter((target) => target.distance <= 174 ** 2).sort((a, b) => a.distance - b.distance);
    for (const { student, point } of nearby.slice(0, 2)) {
      applyStun(battle, student, 2.1);
      events.push({ type: 'ink', at: point, color: ENEMIES.finalExam.color });
    }
  }
  events.push({ type: 'ink', at, color: ENEMIES.finalExam.color });
}

function enemyAbility(battle: Battle, enemy: Enemy, events: BattleEvent[]) {
  if (enemy.ability > 0) return;
  const { kind, id } = enemy;
  if (kind === 'chalkEraser') {
    enemy.ability = ENEMIES.chalkEraser.cleanseInterval;
    if (enemy.slow > 0 || enemy.stopped || enemy.mark || enemy.armorDown) {
      enemy.slow = 0;
      delete enemy.stopped;
      delete enemy.mark;
      delete enemy.armorDown;
      events.push({ type: 'splash', at: routePoint(battle.chapter, enemy, battle.wave), color: 0x6b777c, radius: 30 });
    }
    return;
  }
  if (enemy.distance < 75) return;
  if (isFinaleBoss(battle.chapter, battle.wave, kind)) {
    finaleAbility(battle, enemy, events);
    return;
  }
  if (kind === 'schedule') {
    enemy.ability = SCHEDULE_PATTERN.interval;
    advanceNextSpawn(battle);
    return;
  }
  if (kind === 'speakerBox') {
    enemy.ability = ENEMIES.speakerBox.interval;
    stunArea(battle, routePoint(battle.chapter, enemy, battle.wave), ENEMIES.speakerBox, events);
    return;
  }
  if (kind === 'record') {
    const { radius, shield, healing } = ENEMIES.record;
    const at = routePoint(battle.chapter, enemy, battle.wave);
    const nearby = battle.enemies.filter((ally) => ally !== enemy && ally.hp > 0 && ally.distance < pathLength(battle.chapter, ally.lane, battle.wave) && !isExam(ally.kind)
      && within(at, routePoint(battle.chapter, ally, battle.wave), radius));
    const target = nearby.find((ally) => ally.id > (enemy.supportTarget ?? 0)) ?? nearby[0];
    enemy.ability = target ? 4.6 : 0.8;
    if (target) {
      enemy.supportTarget = target.id;
      target.hp = Math.min(target.maxHp, target.hp + Math.round(target.maxHp * healing));
      target.shield = Math.max(target.shield ?? 0, shield);
      events.push({ type: 'ink', at: routePoint(battle.chapter, target, battle.wave), color: ENEMIES.record.color });
    }
    return;
  }
  const boss = isExam(kind);
  const midterm = kind === 'exam' ? MIDTERM_PHASES[enemy.phase - 1] : undefined;
  if (!boss && kind !== 'teacher' && kind !== 'scold') return;
  const at = routePoint(battle.chapter, enemy, battle.wave);
  const action = { type: 'enemy-action', id, kind, from: at } as const;
  if (kind === 'scold') {
    spawn(battle, 'book', events, Math.max(0, enemy.distance - 52), enemy.lane);
    enemy.ability = 8.4;
    events.push(action, { type: 'ink', at, color: ENEMIES.scold.color });
    return;
  }
  if (boss) {
    const summonDistance = Math.max(0, enemy.distance - 61);
    if (midterm) {
      midterm.summons.forEach((summon, index) => {
        spawn(battle, summon, events, Math.max(0, summonDistance - index * 18), enemy.lane);
      });
    } else {
      spawn(battle, enemy.phase === 3 ? 'assignment' : 'book', events, summonDistance, enemy.lane);
    }
    enemy.ability = midterm?.interval ?? [7.8, 6.4, 5.1][enemy.phase - 1];
    if (enemy.phase === 1) {
      events.push(action);
      return;
    }
  } else {
    enemy.ability = 3.1;
  }

  const { positions } = mapOfChapter(battle.chapter, battle.wave);
  const range = boss ? 174 : 88;
  let target: Student | undefined;
  if (midterm) {
    const eligible = battle.students.filter((student) => within(at, positions[student.slot], range));
    target = eligible[Math.floor(Math.random() * eligible.length)];
  } else {
    let minDistance = range ** 2;
    for (const student of battle.students) {
      const position = positions[student.slot];
      const distance = (at.x - position.x) ** 2 + (at.y - position.y) ** 2;
      if (distance < minDistance) {
        minDistance = distance;
        target = student;
      }
    }
  }
  if (!target) {
    if (boss) events.push(action);
    return;
  }
  const stun = midterm?.stun ?? (boss ? (enemy.phase === 2 ? 1.25 : 1.75) : 0.42);
  applyStun(battle, target, stun);
  const to = positions[target.slot];
  events.push({ ...action, to }, { type: 'ink', at: to, color: 0xb34335 });
}

export function damageAfterDefense(damage: number, type: DamageType, armor: number, magicResistance: number, multiplier: number) {
  const reduced = type === 'magic' ? damage * (1 - magicResistance) : damage - armor;
  return Math.max(1, Math.round(reduced * multiplier));
}

function classCoins(battle: Battle, amount: number): number {
  return currentWave(battle).schoolEvent === 'nightStudy' ? Math.round(amount * SCHOOL_EVENTS.nightStudy.reward) : amount;
}

function damageEnemy(battle: Battle, enemy: Enemy, damage: number, events: BattleEvent[], slot: number, attacker: StudentId) {
  const { kind } = enemy;
  const defense = enemyDefense(kind, enemy.hp / enemy.maxHp, enemy.age);
  const type = damageTypeOf(attacker);
  const reinforced = type === 'physical' && !isExam(kind) && battle.enemies.some((ally) =>
    ally !== enemy && ally.kind === 'brash' && ally.hp > 0 && within(routePoint(battle.chapter, ally, battle.wave),
      routePoint(battle.chapter, enemy, battle.wave), ENEMIES.brash.radius));
  const armorPierce = attacker === 'scienceSpecialist' ? PROMOTION_EFFECTS.armorPierce : 0;
  const baseArmor = defense.armor + (reinforced ? ENEMIES.brash.armorBonus : 0);
  const armor = Math.round(Math.max(0, baseArmor - (enemy.armorDown ? PROMOTION_EFFECTS.armorReduction : 0)) * (1 - armorPierce));
  const multiplier = enemy.mark && enemy.mark.slot !== slot ? PROMOTION_EFFECTS.markMultiplier : 1;
  const adapted = kind === 'gradingStamp' && enemy.lastDamageType === type ? 1 - ENEMIES.gradingStamp.repeatResistance : 1;
  let received = damageAfterDefense(damage, type, armor, defense.magicResistance, multiplier * adapted);
  if (isExam(kind)) received *= 1 + cardAmount(battle.cards, 'bossDamage') / 100;
  if (kind === 'gradingStamp') enemy.lastDamageType = type;
  if (kind === 'pencilCase') {
    const latches = remainingLatches(enemy);
    if (latches > 0) {
      enemy.latches = latches - 1;
      received = Math.min(received, ENEMIES.pencilCase.hitCap);
      events.push({ type: 'ink', at: routePoint(battle.chapter, enemy, battle.wave), color: ENEMIES.pencilCase.color });
    }
  }
  const absorbed = Math.min(received, enemy.shield ?? 0);
  if (enemy.shield) enemy.shield -= absorbed;
  enemy.hp = Math.max(0, enemy.hp - (received - absorbed));
  if (enemy.hp === 0) {
    const at = routePoint(battle.chapter, enemy, battle.wave);
    battle.defeated++;
    battle.coins += classCoins(battle, ENEMIES[kind].reward);
    if (kind === 'milkCarton') stunArea(battle, at, ENEMIES.milkCarton, events);
    events.push({ type: 'ink', at, color: ENEMIES[kind].color, paper: true });
  } else if (kind === 'rewindStopwatch' && !enemy.rewound && enemy.hp <= enemy.maxHp * ENEMIES.rewindStopwatch.threshold) {
    const { rewind, healing, color } = ENEMIES.rewindStopwatch;
    const at = routePoint(battle.chapter, enemy, battle.wave);
    enemy.distance = Math.max(0, enemy.distance - rewind);
    enemy.hp += Math.round(enemy.maxHp * healing);
    enemy.rewound = true;
    events.push({ type: 'splash', at, radius: 34, color }, { type: 'ink', at: routePoint(battle.chapter, enemy, battle.wave), color });
  } else if (isExam(kind)) {
    const ratio = enemy.hp / enemy.maxHp;
    const finale = isFinaleBoss(battle.chapter, battle.wave, kind);
    const next = finale ? finalExamPhase(enemy.hp, enemy.maxHp) : ratio <= 0.3 ? 3 : ratio <= 0.7 ? 2 : 1;
    // Emit crossed phases in order even when a single shot crosses two thresholds.
    while (enemy.phase < next) {
      enemy.phase = (enemy.phase + 1) as Enemy['phase'];
      enemy.ability = finale ? FINAL_EXAM_TRANSITION : Math.min(enemy.ability, 1.1);
      events.push({ type: 'boss', phase: enemy.phase });
    }
  }
}

function prefersTarget({ chapter, wave }: Battle, enemy: Enemy, current: Enemy, priority: TargetPriority): boolean {
  if (enemy.hp !== current.hp) {
    if (priority === 'highHp') return enemy.hp > current.hp;
    if (priority === 'lowHp') return enemy.hp < current.hp;
  }
  return pathLength(chapter, enemy.lane, wave) - enemy.distance < pathLength(chapter, current.lane, wave) - current.distance;
}

function attack(battle: Battle, student: Student, power: number, sugar: boolean, events: BattleEvent[]) {
  const kind = studentKind(student);
  const stats = studentStats(student, battle.cards);
  const from = mapOfChapter(battle.chapter, battle.wave).positions[student.slot];
  let target: Enemy | undefined;
  let to: Point | undefined;
  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0 || enemy.distance < 23 || (target && !prefersTarget(battle, enemy, target, student.targetPriority))) continue;
    if (kind === 'sleepwalker' && isExam(enemy.kind)) continue;
    if (kind === 'prankMaster' && enemy.kind === 'festivalBalloon') continue;
    const at = routePoint(battle.chapter, enemy, battle.wave);
    if (within(from, at, stats.range)) {
      target = enemy;
      to = at;
    }
  }
  if (!target || !to) return;
  student.cooldown = stats.interval;
  const lunchPower = battle.lunch?.menu === 'chicken' ? LUNCH_MENUS.chicken.attack : 1;
  let damage = Math.round(stats.damage * power * lunchPower);
  if (kind === 'prankMaster') {
    if (!battle.traps.some((trap) => trap.slot === student.slot)) {
      const lane = target.lane;
      const distance = Math.min(pathLength(battle.chapter, lane, battle.wave) - 1, target.distance + 50);
      battle.traps.push({ slot: student.slot, distance, lane, damage, remaining: PROMOTION_EFFECTS.trapLifetime });
      events.push({ type: 'shot', slot: student.slot, kind, from, to: pointOnPath(battle.chapter, distance, lane, battle.wave) });
    }
    return;
  }

  events.push({ type: 'shot', slot: student.slot, kind, from, to });
  const boss = isExam(target.kind);
  if (kind === 'honor' && (isTextbook(target.kind) || boss)) damage = Math.round(damage * 1.34);
  if (kind === 'athletics' && boss) damage = Math.round(damage * 1.26);
  if (kind === 'ace' && boss) damage = Math.round(damage * 1.45);
  if (kind === 'archiveExpert' && (isTextbook(target.kind) || target.kind === 'assignment')) damage = Math.round(damage * 1.4);
  if (kind === 'artsSpecialist' && (target.kind === 'teacher' || target.kind === 'assignment'
    || target.kind === 'bookEnglish' || target.kind === 'tapeReel' || target.kind === 'festivalBalloon')) damage = Math.round(damage * 1.35);
  damageEnemy(battle, target, damage, events, student.slot, kind);

  if (kind === 'art' || kind === 'music') {
    const radius = kind === 'art' ? 63 : 53;
    events.push({ type: 'splash', at: to, radius, color: STUDENTS[kind].color });
    const splash = Math.round(damage * (kind === 'art' ? 0.76 : 0.54));
    for (const other of battle.enemies) {
      if (other !== target && other.hp > 0 && within(to, routePoint(battle.chapter, other, battle.wave), radius)) {
        damageEnemy(battle, other, splash, events, student.slot, kind);
      }
    }
  }
  applyPromotionEffects(battle, student.slot, kind, target, from, to, stats.range, sugar);
}

function applyPromotionEffects(battle: Battle, slot: number, kind: StudentId, target: Enemy, from: Point, to: Point, range: number, sugar: boolean) {
  const longerSlow = 1 + cardAmount(battle.cards, 'slowDuration') / 100;
  if (target.hp > 0) {
    if (kind === 'infoSpecialist') target.mark = { slot, remaining: PROMOTION_EFFECTS.markTime };
    if (kind === 'delinquent') target.armorDown = PROMOTION_EFFECTS.armorTime;
    if (!isExam(target.kind)) {
      if (kind === 'athletics' || (kind === 'artsSpecialist' && Math.random() < 0.25)) {
        target.distance = Math.max(22, target.distance - 26);
      }
      if (kind === 'sleeper' || kind === 'sleepKing') {
        const duration = kind === 'sleepKing' ? 2.8 : 1.35;
        target.slow = Math.max(target.slow, duration * (sugar ? synergyMultiplier('sugar', battle) : 1) * longerSlow);
      }
      if (kind === 'sleepwalker') target.stopped = PROMOTION_EFFECTS.sleepStop;
    }
  }
  if (kind !== 'yawnSpreader' && kind !== 'alleyCaptain') return;
  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0 || enemy.distance < 23 || isExam(enemy.kind)) continue;
    const point = routePoint(battle.chapter, enemy, battle.wave);
    if (kind === 'yawnSpreader' && within(to, point, 66)) enemy.slow = Math.max(enemy.slow, 1.35 * longerSlow);
    if (kind === 'alleyCaptain' && within(from, point, range)) enemy.distance = Math.max(22, enemy.distance - 32);
  }
}

function blockWithBreadGuard(battle: Battle, enemy: Enemy, nextDistance: number, enemySeconds: number, events: BattleEvent[]): boolean {
  if (!battle.guards.length || enemy.distance < 23 || enemy.kind === 'festivalBalloon') return false;
  const point = pointOnPath(battle.chapter, nextDistance, enemy.lane, battle.wave);
  const near = battle.guards.filter((guard) => guard.hp > 0
    && within(point, breadGuardPoint(battle.chapter, guard, battle.wave), breadGuardRange(battle.cards)));
  const guard = battle.guards.find((entry) => entry.hp > 0 && entry.enemyId === enemy.id)
    ?? near.find((entry) => entry.enemyId === undefined);
  if (!guard) return near.length > 0;
  guard.enemyId = enemy.id;
  if (guard.cooldown > 0) return true;
  const owner = battle.students.find((student) => student.slot === guard.slot)!;
  const stats = breadGuardStats(owner, battle.cards)!;
  damageEnemy(battle, enemy, stats.damage, events, guard.slot, 'snack');
  if (enemySeconds > 0) guard.hp = Math.max(0, guard.hp - Math.max(8, ENEMIES[enemy.kind].damage * 3));
  guard.cooldown = stats.interval;
  if (guard.hp === 0) owner.guardRespawn = stats.respawn;
  events.push({ type: 'ink', at: breadGuardPoint(battle.chapter, guard, battle.wave), color: STUDENTS.snack.color });
  return true;
}

function triggerTraps(battle: Battle, seconds: number, events: BattleEvent[]) {
  const grounded = battle.enemies.filter((enemy) => enemy.kind !== 'festivalBalloon');
  battle.traps = battle.traps.filter((trap) => {
    trap.remaining -= seconds;
    if (trap.remaining <= 0) return false;
    const at = routePoint(battle.chapter, trap, battle.wave);
    if (!grounded.some((enemy) => enemy.hp > 0 && within(at, routePoint(battle.chapter, enemy, battle.wave), PROMOTION_EFFECTS.trapTrigger))) return true;
    for (const enemy of grounded) {
      if (enemy.hp > 0 && within(at, routePoint(battle.chapter, enemy, battle.wave), PROMOTION_EFFECTS.trapRadius)) {
        damageEnemy(battle, enemy, trap.damage, events, trap.slot, 'prankMaster');
      }
    }
    events.push({ type: 'splash', at, radius: PROMOTION_EFFECTS.trapRadius, color: STUDENTS.prankMaster.color });
    return false;
  });
}

export function waitingForTutorialPlacement(battle: Battle): boolean {
  return battle.chapter === 0 && battle.wave === 0 && battle.students.length === 0
    && battle.coins >= deploymentPrice('standard');
}

export function startWave(battle: Battle): BattleEvent[] {
  if (battle.mode !== 'ready' || waitingForTutorialPlacement(battle)) return [];
  battle.preparation = 0;
  battle.mode = 'wave';
  if (hasRevisedFormation(battle)) battle.formationVersion = WAVE_FORMATION_VERSION;
  battle.spawnTime = 0.38;
  return [{ type: 'class-start' }];
}

export function stepBattle(battle: Battle, seconds: number): BattleEvent[] {
  if (!isActive(battle)) return [];
  for (const student of battle.students) recruitBreadGuards(battle, student, seconds);
  for (const guard of battle.guards) {
    guard.cooldown = Math.max(0, guard.cooldown - seconds);
    const target = battle.enemies.find((enemy) => enemy.id === guard.enemyId && enemy.hp > 0);
    if (!target || !within(routePoint(battle.chapter, target, battle.wave), breadGuardPoint(battle.chapter, guard, battle.wave), breadGuardRange(battle.cards) + 8)) delete guard.enemyId;
  }
  if (battle.mode === 'ready') {
    if (waitingForTutorialPlacement(battle)) return [];
    const previous = Math.ceil(battle.preparation);
    battle.preparation = Math.max(0, battle.preparation - seconds);
    if (battle.preparation > 0) {
      return Math.ceil(battle.preparation) !== previous ? [{ type: 'countdown' }] : [];
    }
    return startWave(battle);
  }
  const events: BattleEvent[] = [];
  const enemySeconds = Math.max(0, seconds - (battle.snacks.active.extendedBreak ?? 0));
  const warned = hasScheduleWarning(battle);
  const finaleWarning = finalExamWarning(battle);
  const plan = currentPlan(battle);
  if (battle.spawnIndex < plan.length) battle.spawnTime -= seconds;
  while (battle.spawnTime <= 0 && battle.spawnIndex < plan.length) {
    const entry = plan[battle.spawnIndex++];
    spawn(battle, entry.kind, events, 0, entry.lane);
    battle.spawnTime += entry.delay;
  }

  const midterm = battle.enemies.find((enemy) => enemy.kind === 'exam' && enemy.phase === 2 && enemy.hp > 0);
  const auraCenter = midterm && routePoint(battle.chapter, midterm, battle.wave);
  const escorts = battle.enemies.flatMap((enemy) => {
    if (enemy.hp <= 0) return [];
    const support = enemy.kind === 'brash' ? { radius: ENEMIES.brash.radius, boost: ENEMIES.brash.speedMultiplier }
      : enemy.kind === 'cheerDrum' ? { radius: ENEMIES.cheerDrum.radius, boost: ENEMIES.cheerDrum.multiplier } : null;
    return support ? [{ enemy, at: routePoint(battle.chapter, enemy, battle.wave), ...support }] : [];
  });
  const suppression: Point[] = [];
  const moving = battle.enemies.length;
  for (let index = 0; index < moving; index++) {
    const enemy = battle.enemies[index];
    if (enemy.hp <= 0) continue;
    const previousAge = enemy.age;
    enemy.age += enemySeconds;
    if (enemy.kind === 'foldingChair' && chairBraced(previousAge) !== chairBraced(enemy.age)) events.push({ type: 'enemy-status' });
    const boosted = auraCenter && !isExam(enemy.kind)
      && within(auraCenter, routePoint(battle.chapter, enemy, battle.wave), MIDTERM_AURA.radius);
    let speedBoost: number = boosted ? MIDTERM_AURA.speedMultiplier : 1;
    for (const escort of escorts) {
      if (!isExam(enemy.kind) && escort.enemy !== enemy
        && within(escort.at, routePoint(battle.chapter, enemy, battle.wave), escort.radius)) {
        speedBoost = Math.max(speedBoost, escort.boost);
      }
    }
    const movingTime = Math.max(0, Math.min(enemySeconds, seconds - (enemy.stopped ?? 0)));
    const nextDistance = enemy.distance + speed(enemy, battle) * movingTime * speedBoost;
    if (!blockWithBreadGuard(battle, enemy, nextDistance, enemySeconds, events)) enemy.distance = nextDistance;
    enemy.slow = Math.max(0, enemy.slow - seconds);
    if (enemy.stopped) enemy.stopped = Math.max(0, enemy.stopped - seconds);
    if (enemy.armorDown) enemy.armorDown = Math.max(0, enemy.armorDown - seconds);
    if (enemy.mark) {
      enemy.mark.remaining -= seconds;
      if (enemy.mark.remaining <= 0) delete enemy.mark;
    }
    if (enemy.hp <= 0) continue;
    if (enemy.distance >= pathLength(battle.chapter, enemy.lane, battle.wave)) {
      const boss = isExam(enemy.kind);
      const damage = ENEMIES[enemy.kind].damage;
      const rested = battle.vacation === 'rest' && !boss;
      const previousMorale = battle.hp;
      battle.hp = Math.max(0, battle.hp - (rested ? Math.ceil(damage * VACATION_PLANS.rest.moraleDamage) : damage));
      battle.leaks++;
      events.push({ type: 'leak', kind: enemy.kind, lane: enemy.lane ?? 0, moraleLost: previousMorale - battle.hp });
      if (battle.hp === 0 || boss) {
        battle.loss = boss ? 'boss' : 'morale';
        battle.mode = 'defeat';
        events.push({ type: 'finish', victory: false });
        return events;
      }
    } else if (isExam(enemy.kind) || enemy.kind === 'teacher' || enemy.kind === 'scold'
      || enemy.kind === 'record' || enemy.kind === 'schedule' || enemy.kind === 'chalkEraser' || enemy.kind === 'speakerBox') {
      if (enemySeconds > 0) {
        enemy.ability -= enemySeconds;
        enemyAbility(battle, enemy, events);
      }
      if (enemy.kind === 'scold') suppression.push(routePoint(battle.chapter, enemy, battle.wave));
    }
  }

  battle.guards = battle.guards.filter((guard) => guard.hp > 0);
  battle.enemies = battle.enemies.filter((enemy) => enemy.distance < pathLength(battle.chapter, enemy.lane, battle.wave));
  if (battle.traps.length) triggerTraps(battle, seconds, events);
  const { positions } = mapOfChapter(battle.chapter, battle.wave);
  const links = synergyLinks(battle);
  const lunchRate = battle.lunch?.menu === 'curry' ? LUNCH_MENUS.curry.rate : 1;
  const focusRate = battle.snacks.active.focus ? SNACK_SKILLS.focus.rate : 1;
  const notesSlot = battle.snacks.notesSlot;
  const notesCenter = notesSlot === undefined ? undefined : positions[notesSlot];
  const music: Point[] = [];
  const leaders: Point[] = [];
  for (const student of battle.students) {
    student.stunned = Math.max(0, student.stunned - seconds);
    if (student.stunned > 0) continue;
    const kind = studentKind(student);
    if (kind === 'music') music.push(positions[student.slot]);
    if (kind === 'leader') leaders.push(positions[student.slot]);
  }
  for (const student of battle.students) {
    if (isBreadGuardTower(studentKind(student))) continue;
    const point = positions[student.slot];
    const suppressed = suppression.some((at) => within(at, point, ENEMIES.scold.radius));
    const encouraged = music.some((at) => at !== point && within(at, point, BROADCAST_RADIUS));
    const cheering = links.some((link) => link.id === 'cheer' && synergyApplies(link, student.slot, positions));
    const rate = (suppressed ? ENEMIES.scold.attackRate : 1) * (encouraged ? 1.2 : 1)
      * (cheering ? synergyMultiplier('cheer', battle) : 1) * lunchRate * focusRate;
    student.cooldown = Math.max(0, student.cooldown - seconds * rate);
    if (student.stunned === 0 && student.cooldown === 0) {
      const led = leaders.some((at) => at !== point && within(at, point, 155));
      const allied = links.some((link) => link.id === 'alliance' && synergyApplies(link, student.slot, positions));
      const sugar = links.some((link) => link.id === 'sugar' && link.from === student.slot);
      const notesPower = notesCenter && within(notesCenter, point, SNACK_SKILLS.notes.range) ? SNACK_SKILLS.notes.power : 1;
      attack(battle, student, (led ? 1.2 : 1) * (allied ? synergyMultiplier('alliance', battle) : 1) * notesPower, sugar, events);
    }
  }
  tickSnackSkills(battle, seconds, events);
  const splitStacks = battle.enemies.filter((enemy) => enemy.kind === 'answerStack' && enemy.hp === 0);
  battle.enemies = battle.enemies.filter((enemy) => enemy.hp > 0);
  for (const enemy of splitStacks) {
    spawn(battle, 'answerScrap', events, enemy.distance, enemy.lane);
    spawn(battle, 'answerScrap', events, Math.max(0, enemy.distance - 18), enemy.lane);
  }
  if (warned !== hasScheduleWarning(battle)) events.push({ type: 'schedule-warning' });
  if (finaleWarning !== finalExamWarning(battle)) events.push({ type: 'boss-warning' });

  if (battle.spawnIndex === plan.length && battle.enemies.length === 0) {
    for (const guard of battle.guards) delete guard.enemyId;
    battle.traps = [];
    const maxHp = maxBattleHp(battle.cards);
    const heal = cardAmount(battle.cards, 'emergencyHeal');
    if (heal > 0 && !battle.emergencyUsed && battle.hp > 0 && battle.hp * 2 <= maxHp) {
      const amount = Math.min(heal, maxHp - battle.hp);
      battle.hp += amount;
      battle.emergencyUsed = true;
      events.push({ type: 'emergency-heal', amount });
    }
    const chapter = chapterOf(battle.chapter);
    if (battle.wave === chapter.waves.length - 1) {
      battle.mode = 'victory';
      events.push({ type: 'finish', victory: true });
    } else {
      const bonus = chapter.waves[battle.wave].bonus;
      battle.coins += classCoins(battle, bonus);
      const nextWave = battle.wave + 1;
      const leg = tripLegAt(battle.chapter, nextWave);
      if (leg?.start === nextWave) {
        const fresh = newBattle(battle.chapter, nextWave, battle.cards);
        Object.assign(battle, fresh, {
          coins: battle.coins + (fresh.lunch ? LUNCH_BONUS.coins : 0),
          leaks: battle.leaks, emergencyUsed: battle.emergencyUsed,
        });
        events.push({ type: 'trip-leg' });
        return events;
      }
      for (const student of battle.students) student.stunned = 0;
      battle.wave += 1;
      delete battle.vacation;
      const vendor = battle.students.some((unit) => isBreadGuardTower(studentKind(unit)));
      const snackReward = SNACK_SUPPLY.stage + (vendor ? SNACK_SUPPLY.vendor : 0)
        + (battle.wave === LUNCH_WAVE ? SNACK_SUPPLY.lunch : 0);
      battle.snacks.count = Math.min(SNACK_SUPPLY.capacity, battle.snacks.count + snackReward);
      if (battle.wave === LUNCH_WAVE) {
        battle.lunch = {};
        battle.coins += LUNCH_BONUS.coins;
      } else {
        delete battle.lunch;
      }
      battle.spawnIndex = 0;
      battle.spawnTime = 0;
      delete battle.formationVersion;
      battle.mode = 'ready';
      battle.preparation = preparationSeconds(battle.chapter, battle.wave, Boolean(battle.lunch));
      events.push({ type: 'clear' });
    }
  }
  return events;
}
