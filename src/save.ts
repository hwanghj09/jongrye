import {
  BASE_STUDENT_IDS, canRestorePromotion, ENEMIES, ENEMY_IDS, isFinaleBoss, MAP_HEIGHT, MAP_WIDTH, mapOfStage, MAX_MORALE, MAX_UNIT_LEVEL, SHOP_STUDENT_IDS,
  SNACK_IDS, STAGES, STUDENT_IDS, studentUnlocked, UPGRADEABLE_STUDENT_IDS, type EnemyId, type StudentId,
} from './data';
import { currentPlan, finalExamPhase, FINAL_EXAM_SHIELD, FINAL_EXAM_TRANSITION, LUNCH_MENU_IDS, LUNCH_WAVE, pathLength, preparationSeconds, PROMOTION_EFFECTS, snackProfile, studentKind, type Battle, type Enemy, type SnackSoldier, type Student, type Trap } from './game/battle';
import { SCHOOL_EVENTS } from './game/school-events';

const KEY = 'jongrye.save.v1';
const STARTING_COINS = 145;

export const SHORTCUTS = {
  pause: { name: '일시정지', code: 'Escape' },
  speed: { name: '배속 변경', code: 'Space' },
} as const;

export type Shortcut = keyof typeof SHORTCUTS;
export type Volume = 'master' | 'music' | 'effects';
export type Options = Record<Volume, number> & { muted: boolean; keys: Record<Shortcut, string> };

export interface Save {
  version: 1;
  coins: number;
  unlocked: StudentId[];
  seen: EnemyId[];
  cleared: number;
  stars: number[];
  resume: { stage: number; battle: Battle | null } | null;
  options: Options;
}

export const shortcutIds = Object.keys(SHORTCUTS) as Shortcut[];

export function defaultKeys(): Options['keys'] {
  return { pause: SHORTCUTS.pause.code, speed: SHORTCUTS.speed.code };
}

export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return ({
    Escape: 'Esc', Space: 'Space', Enter: 'Enter',
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  } as Record<string, string>)[code] ?? code;
}

export function canBind(code: string): boolean {
  return /^(Key[A-Z]|Digit[0-9]|Space|Enter|Arrow(Left|Right|Up|Down))$/.test(code);
}

function blank(): Save {
  return {
    version: 1, coins: STARTING_COINS, unlocked: BASE_STUDENT_IDS.filter((kind) => studentUnlocked(kind, [])), seen: [],
    cleared: 0, stars: STAGES.map(() => 0), resume: null,
    options: { master: 85, music: 62, effects: 78, muted: false, keys: defaultKeys() },
  };
}

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

function number(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function integer(value: unknown, min: number, max: number): value is number {
  return number(value, min, max) && Number.isInteger(value);
}

function validId<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.includes(value as T);
}

function validStudent(value: unknown, slots: number): value is Student {
  const unit = object(value);
  if (!unit || !validId(unit.kind, UPGRADEABLE_STUDENT_IDS) || !integer(unit.slot, 0, slots - 1)
    || !integer(unit.level, 1, MAX_UNIT_LEVEL) || !number(unit.cooldown, 0, 5) || !number(unit.stunned, 0, 5)) return false;
  const specialization = unit.specialization;
  // Current unlock requirements govern new selections, so previously promoted towers remain valid.
  if (specialization !== undefined && (unit.level !== MAX_UNIT_LEVEL || !validId(specialization, STUDENT_IDS)
    || !canRestorePromotion(unit.kind, specialization))) return false;
  return unit.snackCursor === undefined || (snackProfile(specialization ?? unit.kind) !== undefined
    && integer(unit.snackCursor, 0, SNACK_IDS.length - 1));
}

function validSoldier(value: unknown, students: Student[]): value is SnackSoldier {
  const troop = object(value);
  if (!troop) return false;
  const owner = students.find((unit) => unit.slot === troop.slot);
  const profile = owner && snackProfile(studentKind(owner));
  return !!profile && integer(troop.id, 1, 10_000) && validId(troop.kind, SNACK_IDS)
    && number(troop.x, -30, MAP_WIDTH + 30) && number(troop.y, 0, MAP_HEIGHT)
    && integer(troop.damage, 1, 120) && number(troop.lifetime, Number.MIN_VALUE, profile.lifetime)
    && number(troop.cooldown, 0, 1);
}

function validEnemy(value: unknown, length: number, slots: number, stage: number): value is Enemy {
  const enemy = object(value);
  if (!enemy || !validId(enemy.kind, ENEMY_IDS)) return false;
  const finale = isFinaleBoss(stage, enemy.kind);
  const mark = object(enemy.mark);
  return integer(enemy.id, 1, 10_000)
    && number(enemy.maxHp, 1, 100_000) && number(enemy.hp, 1, enemy.maxHp)
    && number(enemy.distance, 0, length) && number(enemy.age, 0, 1000)
    && number(enemy.slow, 0, 5) && number(enemy.ability, -1000, 30) && integer(enemy.phase, 1, finale ? 4 : 3)
    && (enemy.mark === undefined || (!!mark && integer(mark.slot, 0, slots - 1) && number(mark.remaining, Number.MIN_VALUE, PROMOTION_EFFECTS.markTime)))
    && (enemy.armorDown === undefined || number(enemy.armorDown, 0, PROMOTION_EFFECTS.armorTime))
    && (enemy.stopped === undefined || number(enemy.stopped, 0, PROMOTION_EFFECTS.sleepStop))
    && (enemy.shield === undefined || integer(enemy.shield, 0, finale ? FINAL_EXAM_SHIELD : ENEMIES.record.shield))
    && (enemy.supportTarget === undefined || (enemy.kind === 'record' && integer(enemy.supportTarget, 1, 10_000)));
}

function validTrap(value: unknown, students: Student[], length: number): value is Trap {
  const trap = object(value);
  return !!trap && students.some((unit) => unit.slot === trap.slot && studentKind(unit) === 'prankMaster')
    && number(trap.distance, 0, length) && integer(trap.damage, 1, 200)
    && number(trap.remaining, Number.MIN_VALUE, PROMOTION_EFFECTS.trapLifetime);
}

function parseBattle(value: unknown, stage: number, unlocked: StudentId[]): Battle | null {
  const battle = object(value);
  const slots = mapOfStage(stage).positions.length;
  const length = pathLength(stage);
  const maxSpawnTime = STAGES[stage].schoolEvent === 'nightStudy' ? 4 * SCHOOL_EVENTS.nightStudy.spawnDelay : 4;
  if (!battle || battle.stage !== stage || !integer(battle.wave, 0, STAGES[stage].waves.length - 1)
    || (battle.mode !== 'ready' && battle.mode !== 'wave') || battle.loss !== null
    || !integer(battle.hp, 1, MAX_MORALE) || !integer(battle.coins, 0, 100_000)
    || !integer(battle.spawnIndex, 0, 100) || !number(battle.spawnTime, -1000, maxSpawnTime)
    || !integer(battle.nextEnemy, 1, 10_001) || !integer(battle.defeated, 0, 10_000) || !integer(battle.leaks, 0, 10_000)
    || !Array.isArray(battle.students) || battle.students.length > slots || !battle.students.every((unit): unit is Student => validStudent(unit, slots))
    || !Array.isArray(battle.enemies) || battle.enemies.length > 120 || !battle.enemies.every((enemy): enemy is Enemy => validEnemy(enemy, length, slots, stage))) return null;

  if (new Set(battle.students.map((unit) => unit.slot)).size !== battle.students.length
    || battle.students.some((unit) => !BASE_STUDENT_IDS.includes(unit.kind) && !unlocked.includes(unit.kind))
    || new Set(battle.enemies.map((enemy) => enemy.id)).size !== battle.enemies.length
    || battle.enemies.some((enemy) => enemy.id >= (battle.nextEnemy as number))
    || (battle.mode === 'ready' && (battle.spawnIndex !== 0 || battle.enemies.length !== 0))) return null;

  const savedLunch = battle.wave === LUNCH_WAVE ? object(battle.lunch) : undefined;
  const lunch = savedLunch && (validId(savedLunch.menu, LUNCH_MENU_IDS) ? { menu: savedLunch.menu } : {});
  const limit = preparationSeconds(battle.wave, Boolean(lunch), stage);
  const preparation = battle.mode === 'ready' ? (number(battle.preparation, 0, limit) ? battle.preparation : limit) : 0;
  const students = battle.students.map(({ slot, kind, level, cooldown, stunned, specialization, snackCursor }) => ({
    slot, kind, level, cooldown, stunned, ...(specialization ? { specialization } : {}),
    ...(snackCursor === undefined ? {} : { snackCursor }),
  }));
  const soldiers: SnackSoldier[] = [];
  const seen = new Set<number>();
  if (battle.mode === 'wave' && Array.isArray(battle.soldiers)) {
    for (const troop of battle.soldiers) {
      if (validSoldier(troop, students) && !seen.has(troop.id)
        && soldiers.filter((soldier) => soldier.slot === troop.slot).length < 3) {
        soldiers.push(troop);
        seen.add(troop.id);
      }
    }
  }
  const nextId = Math.max(0, ...seen) + 1;
  const nextSoldier = integer(battle.nextSoldier, nextId, 10_001) ? battle.nextSoldier : nextId;
  const traps: Trap[] = [];
  if (battle.mode === 'wave' && Array.isArray(battle.traps)) {
    for (const trap of battle.traps) {
      if (validTrap(trap, students, length) && !traps.some((entry) => entry.slot === trap.slot)) traps.push(trap);
    }
  }
  const enemies = battle.enemies.map((enemy) => {
    if (!isFinaleBoss(stage, enemy.kind)) return enemy;
    const phase = finalExamPhase(enemy.hp, enemy.maxHp);
    return phase === enemy.phase ? enemy : { ...enemy, phase, ability: FINAL_EXAM_TRANSITION };
  });
  const restored = { ...battle, preparation, lunch, students, soldiers, traps, nextSoldier, enemies } as unknown as Battle;
  return restored.spawnIndex <= currentPlan(restored).length ? restored : null;
}

export function loadSave(): Save {
  const result = blank();
  try {
    const source = object(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
    if (!source || source.version !== 1) return result;
    if (integer(source.coins, 0, 100_000)) result.coins = source.coins;
    if (integer(source.cleared, 0, STAGES.length)) result.cleared = source.cleared;
    const stars = Array.isArray(source.stars) ? source.stars : [];
    for (let stage = 0; stage < result.cleared; stage++) {
      result.stars[stage] = integer(stars[stage], 1, 3) ? stars[stage] : 1;
    }
    if (Array.isArray(source.unlocked)) {
      const unlocked = new Set([...result.unlocked, ...source.unlocked.filter((id) => validId(id, SHOP_STUDENT_IDS))]);
      if (unlocked.has('sleeper')) unlocked.add('yawnSpreader');
      if (unlocked.has('snack')) unlocked.add('snackSupplier');
      result.unlocked = [...unlocked];
    }
    if (Array.isArray(source.seen)) result.seen = [...new Set(source.seen.filter((id) => validId(id, ENEMY_IDS)))];
    const resume = object(source.resume);
    if (resume && integer(resume.stage, 0, STAGES.length - 1)) {
      result.resume = { stage: resume.stage, battle: parseBattle(resume.battle, resume.stage, result.unlocked) };
    } else if (source.resume === null && result.cleared > 0 && result.cleared < STAGES.length) {
      // Older releases saved a null resume after the final stage.
      result.resume = { stage: result.cleared, battle: null };
    }

    const options = object(source.options);
    if (!options) return result;
    for (const kind of ['master', 'music', 'effects'] as const) {
      if (integer(options[kind], 0, 100)) result.options[kind] = options[kind];
    }
    if (typeof options.muted === 'boolean') result.options.muted = options.muted;
    const keys = object(options.keys);
    if (keys) {
      const candidate = defaultKeys();
      for (const id of shortcutIds) {
        const code = keys[id];
        if (typeof code === 'string' && (canBind(code) || (id === 'pause' && code === 'Escape'))) candidate[id] = code;
      }
      if (new Set(Object.values(candidate)).size === shortcutIds.length) result.options.keys = candidate;
    }
  } catch {
    // A missing or corrupt save leaves the menu accessible.
  }
  return result;
}

export function writeSave(save: Save): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
