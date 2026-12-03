import {
  BASE_STUDENT_IDS, canRestorePromotion, chapterOf, ENEMIES, ENEMY_IDS, isFinaleBoss, LEGACY_CHAPTERS, LEGACY_MISSIONS, mapOfChapter, MAX_UNIT_LEVEL, SHOP_STUDENT_IDS,
  CHAPTERS, STUDENT_IDS, studentUnlocked, UPGRADEABLE_STUDENT_IDS, type ChapterId, type EnemyId, type StudentId,
} from './data';
import { BATTLE_LAYOUT_VERSION, BREAD_GUARDS, breadGuardStats, currentPlan, finalExamPhase, FINAL_EXAM_SHIELD, FINAL_EXAM_TRANSITION, isBreadGuardTower, isTargetPriority, isVacationStage, LUNCH_MENU_IDS, newBattle, pathLength, preparationSeconds, PROMOTION_EFFECTS, recruitBreadGuards, studentKind, VACATION_PLAN_IDS, WAVE_FORMATION_VERSION, type Battle, type BreadGuard, type Enemy, type Student, type Trap } from './game/battle';
import { BRANCH_CHAPTERS, BRANCH_IDS, isBranchId, type BranchId } from './game/branches';
import { maxMorale, RESEARCH, RESEARCH_IDS, researchUnlock, type Research } from './game/research';
import { newSnackSkills, SNACK_SKILL_IDS, SNACK_SKILLS, SNACK_SUPPLY, TIMED_SNACK_SKILLS } from './game/snack-skills';

const KEY = 'jongrye.save.v1';
const STARTING_COINS = 145;

export const SHORTCUTS = {
  pause: { name: '일시정지', code: 'Escape' },
  speed: { name: '배속 변경', code: 'Space' },
} as const;

export type Shortcut = keyof typeof SHORTCUTS;
export type Volume = 'master' | 'music' | 'effects';
export type Options = Record<Volume, number> & { muted: boolean; reduceMotion: boolean; keys: Record<Shortcut, string> };

export interface ChapterRecord {
  morale: number;
  maxMorale: number;
  leaks: number;
}

interface BranchProgress {
  record: ChapterRecord | null;
  battle: Battle | null;
}

export interface Save {
  version: 2;
  coins: number;
  unlocked: StudentId[];
  seen: EnemyId[];
  cleared: number;
  revealChapter?: number;
  stars: number[];
  chapterRecords: (ChapterRecord | null)[];
  midtermCleared: boolean;
  research: Research;
  resume: { chapter: number; battle: Battle | null } | null;
  branches: Partial<Record<BranchId, BranchProgress>>;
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

export function newSave(): Save {
  return {
    version: 2, coins: STARTING_COINS, unlocked: BASE_STUDENT_IDS.filter((kind) => studentUnlocked(kind, [])), seen: [],
    cleared: 0, stars: CHAPTERS.map(() => 0), chapterRecords: CHAPTERS.map(() => null), midtermCleared: false, research: {}, resume: null,
    branches: {},
    options: { master: 85, music: 62, effects: 78, muted: false, reduceMotion: false, keys: defaultKeys() },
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

function parseChapterRecord(value: unknown): ChapterRecord | null {
  const record = object(value);
  if (!record || !integer(record.maxMorale, 1, 10_000) || !integer(record.morale, 1, record.maxMorale)
    || !integer(record.leaks, 0, 10_000)) return null;
  return { morale: record.morale, maxMorale: record.maxMorale, leaks: record.leaks };
}

function validId<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.includes(value as T);
}

type SavedStudent = Omit<Student, 'targetPriority' | 'guardRespawn'> & { targetPriority?: unknown; guardRespawn?: unknown };

function validStudent(value: unknown, slots: number): value is SavedStudent {
  const unit = object(value);
  if (!unit || !validId(unit.kind, UPGRADEABLE_STUDENT_IDS) || !integer(unit.slot, 0, slots - 1)
    || !integer(unit.level, 1, MAX_UNIT_LEVEL) || !number(unit.cooldown, 0, 5) || !number(unit.stunned, 0, 5)) return false;
  const specialization = unit.specialization;
  // Current unlock requirements govern new selections, so previously promoted towers remain valid.
  return specialization === undefined || (unit.level === MAX_UNIT_LEVEL && validId(specialization, STUDENT_IDS)
    && canRestorePromotion(unit.kind, specialization));
}

function parseGuards(value: unknown, students: Student[], enemies: Enemy[]): BreadGuard[] {
  const guards: BreadGuard[] = [];
  const engaged = new Set<number>();
  if (!Array.isArray(value)) return guards;
  for (const candidate of value) {
    const guard = object(candidate);
    if (!guard || !integer(guard.slot, 0, 100)) continue;
    const owner = students.find((student) => student.slot === guard.slot);
    const stats = owner && breadGuardStats(owner);
    if (!stats || !integer(guard.post, 0, stats.count - 1) || !integer(guard.hp, 1, stats.hp)
      || !number(guard.cooldown, 0, BREAD_GUARDS.interval) || guards.some((entry) => entry.slot === guard.slot && entry.post === guard.post)) continue;
    const enemyId = integer(guard.enemyId, 1, 10_000) && !engaged.has(guard.enemyId)
      && enemies.some(({ id }) => id === guard.enemyId) ? guard.enemyId : undefined;
    if (enemyId !== undefined) engaged.add(enemyId);
    guards.push({ slot: guard.slot, post: guard.post, hp: guard.hp, cooldown: guard.cooldown, enemyId });
  }
  return guards;
}

function validEnemy(value: unknown, slots: number, chapter: ChapterId, wave: number): value is Enemy {
  const enemy = object(value);
  if (!enemy || !validId(enemy.kind, ENEMY_IDS)) return false;
  const finale = isFinaleBoss(chapter, wave, enemy.kind);
  const mark = object(enemy.mark);
  const lane = enemy.lane === undefined ? 0 : enemy.lane;
  return integer(enemy.id, 1, 10_000)
    && number(enemy.maxHp, 1, 100_000) && number(enemy.hp, 1, enemy.maxHp)
    && integer(lane, 0, mapOfChapter(chapter).alternatePaths?.length ?? 0)
    && number(enemy.distance, 0, pathLength(chapter, lane)) && number(enemy.age, 0, 1000)
    && number(enemy.slow, 0, 5) && number(enemy.ability, -1000, 30) && integer(enemy.phase, 1, finale ? 4 : 3)
    && (enemy.mark === undefined || (!!mark && integer(mark.slot, 0, slots - 1) && number(mark.remaining, Number.MIN_VALUE, PROMOTION_EFFECTS.markTime)))
    && (enemy.armorDown === undefined || number(enemy.armorDown, 0, PROMOTION_EFFECTS.armorTime))
    && (enemy.stopped === undefined || number(enemy.stopped, 0, PROMOTION_EFFECTS.sleepStop))
    && (enemy.shield === undefined || integer(enemy.shield, 0, finale ? FINAL_EXAM_SHIELD : ENEMIES.record.shield))
    && (enemy.supportTarget === undefined || (enemy.kind === 'record' && integer(enemy.supportTarget, 1, 10_000)))
    && (enemy.latches === undefined || (enemy.kind === 'pencilCase' && integer(enemy.latches, 0, ENEMIES.pencilCase.latches)))
    && (enemy.lastDamageType === undefined || (enemy.kind === 'gradingStamp' && (enemy.lastDamageType === 'physical' || enemy.lastDamageType === 'magic')))
    && (enemy.rewound === undefined || (enemy.kind === 'rewindStopwatch' && enemy.rewound === true));
}

function validTrap(value: unknown, students: Student[], chapter: ChapterId): value is Trap {
  const trap = object(value);
  const lane = trap?.lane === undefined ? 0 : trap.lane;
  return !!trap && students.some((unit) => unit.slot === trap.slot && studentKind(unit) === 'prankMaster')
    && integer(lane, 0, mapOfChapter(chapter).alternatePaths?.length ?? 0)
    && number(trap.distance, 0, pathLength(chapter, lane)) && integer(trap.damage, 1, 200)
    && number(trap.remaining, Number.MIN_VALUE, PROMOTION_EFFECTS.trapLifetime);
}

function parseSnacks(value: unknown, slots: number) {
  const source = object(value);
  const state = newSnackSkills();
  if (!source) return state;
  if (integer(source.count, 0, SNACK_SUPPLY.capacity)) state.count = source.count;
  const cooldowns = object(source.cooldowns);
  for (const id of SNACK_SKILL_IDS) {
    const timer = cooldowns?.[id];
    if (number(timer, Number.MIN_VALUE, SNACK_SKILLS[id].cooldown)) state.cooldowns[id] = timer;
  }
  const active = object(source.active);
  for (const id of TIMED_SNACK_SKILLS) {
    const timer = active?.[id];
    if (number(timer, Number.MIN_VALUE, SNACK_SKILLS[id].duration)) state.active[id] = timer;
  }
  if (state.active.notes && integer(source.notesSlot, 0, slots - 1)) state.notesSlot = source.notesSlot;
  else delete state.active.notes;
  return state;
}

function parseResearch(value: unknown): Research {
  const source = object(value);
  const research: Research = {};
  if (source) {
    for (const id of RESEARCH_IDS) {
      const rank = source[id];
      if (integer(rank, 1, RESEARCH[id].costs.length)) research[id] = rank;
    }
  }
  return research;
}

function restartWave(battle: Record<string, unknown>, wave: number): Record<string, unknown> {
  return {
    ...battle, wave, mode: 'ready', preparation: undefined, spawnIndex: 0, spawnTime: 0,
    enemies: [], traps: [],
  };
}

function parseBattle(value: unknown, chapter: ChapterId, unlocked: StudentId[]): Battle | null {
  let battle = object(value);
  const lastWave = chapterOf(chapter).waves.length - 1;
  if (chapter === 0 && battle?.chapter === chapter && (battle.mode === 'ready' || battle.mode === 'wave')
    && integer(battle.wave, lastWave + 1, 13)) {
    battle = restartWave({ ...battle, lunch: undefined }, lastWave);
  }
  if (!battle || battle.chapter !== chapter || !integer(battle.wave, 0, lastWave)) return null;
  const wave = battle.wave;
  const map = mapOfChapter(chapter);
  if (battle.layoutVersion !== undefined && battle.layoutVersion !== BATTLE_LAYOUT_VERSION) return null;
  if (map.alternatePaths && battle.layoutVersion === undefined) battle = restartWave(battle, wave);
  const mode = battle.mode;
  if (mode !== 'ready' && mode !== 'wave') return null;
  const formationVersion = mode === 'wave' && battle.formationVersion === WAVE_FORMATION_VERSION ? WAVE_FORMATION_VERSION : undefined;
  const slots = map.positions.length;
  const plan = currentPlan({ chapter, wave, mode, formationVersion });
  const maxSpawnTime = Math.max(4, ...plan.map(({ delay }) => delay));
  const research = parseResearch(battle.research);
  if (battle.loss !== null
    || !integer(battle.hp, 1, maxMorale(research)) || !integer(battle.coins, 0, 100_000)
    || !integer(battle.spawnIndex, 0, 100) || !number(battle.spawnTime, -1000, maxSpawnTime)
    || !integer(battle.nextEnemy, 1, 10_001) || !integer(battle.defeated, 0, 10_000) || !integer(battle.leaks, 0, 10_000)
    || !Array.isArray(battle.students) || battle.students.length > slots || !battle.students.every((unit): unit is SavedStudent => validStudent(unit, slots))
    || !Array.isArray(battle.enemies) || battle.enemies.length > 120 || !battle.enemies.every((enemy): enemy is Enemy => validEnemy(enemy, slots, chapter, wave))) return null;

  if (new Set(battle.students.map((unit) => unit.slot)).size !== battle.students.length
    || battle.students.some((unit) => !BASE_STUDENT_IDS.includes(unit.kind) && !unlocked.includes(unit.kind))
    || new Set(battle.enemies.map((enemy) => enemy.id)).size !== battle.enemies.length
    || battle.enemies.some((enemy) => enemy.id >= (battle.nextEnemy as number))
    || (mode === 'ready' && (battle.spawnIndex !== 0 || battle.enemies.length !== 0))) return null;

  const savedLunch = object(battle.lunch);
  const lunch = savedLunch && (validId(savedLunch.menu, LUNCH_MENU_IDS) ? { menu: savedLunch.menu } : {});
  const vacation = isVacationStage(chapter, wave) && validId(battle.vacation, VACATION_PLAN_IDS) ? battle.vacation : undefined;
  const limit = preparationSeconds(chapter, wave, Boolean(lunch));
  const preparation = mode === 'ready' ? (number(battle.preparation, 0, limit) ? battle.preparation : limit) : 0;
  const students: Student[] = battle.students.map(({ slot, kind, level, cooldown, stunned, specialization, targetPriority, guardRespawn }) => ({
    slot, kind, level, cooldown, stunned, targetPriority: isTargetPriority(targetPriority) ? targetPriority : 'front',
    ...(specialization ? { specialization } : {}),
    ...(isBreadGuardTower(specialization ?? kind) && number(guardRespawn, Number.MIN_VALUE, BREAD_GUARDS.respawn) ? { guardRespawn } : {}),
  }));
  const traps: Trap[] = [];
  if (mode === 'wave' && Array.isArray(battle.traps)) {
    for (const trap of battle.traps) {
      if (validTrap(trap, students, chapter) && !traps.some((entry) => entry.slot === trap.slot)) traps.push(trap);
    }
  }
  const enemies = battle.enemies.map((enemy) => {
    if (!isFinaleBoss(chapter, wave, enemy.kind)) return enemy;
    const phase = finalExamPhase(enemy.hp, enemy.maxHp);
    return phase === enemy.phase ? enemy : { ...enemy, phase, ability: FINAL_EXAM_TRANSITION };
  });
  const restored: Battle = {
    chapter, layoutVersion: BATTLE_LAYOUT_VERSION, wave, preparation, lunch, vacation, research, snacks: parseSnacks(battle.snacks, slots),
    students, guards: parseGuards(battle.guards, students, enemies), traps, enemies, loss: null,
    mode, hp: battle.hp, coins: battle.coins, spawnIndex: battle.spawnIndex, spawnTime: battle.spawnTime,
    nextEnemy: battle.nextEnemy, defeated: battle.defeated, leaks: battle.leaks,
    ...(formationVersion === undefined ? {} : { formationVersion }),
    ...(chapter === 0 && battle.tutorialSkipped === true ? { tutorialSkipped: true } : {}),
  };
  if (!Array.isArray(battle.guards)) for (const student of students) recruitBreadGuards(restored, student);
  return restored.spawnIndex <= plan.length ? restored : null;
}

function migrateResume(resume: Record<string, unknown> | undefined, cleared: number, unlocked: StudentId[]): Save['resume'] {
  if (!resume && cleared === 0) return null;
  const oldMission = integer(resume?.stage, 0, Math.min(cleared, LEGACY_MISSIONS.length - 1)) ? resume.stage : cleared;
  const mission = LEGACY_MISSIONS[oldMission];
  const snapshot = object(resume?.battle);
  const oldWave = mission && snapshot?.stage === oldMission && integer(snapshot.wave, 0, mission.waves.length - 1)
    ? snapshot.wave : 0;
  for (const [chapter, entry] of LEGACY_CHAPTERS.entries()) {
    const wave = entry.waves.findIndex((round) => round.legacyMission > oldMission
      || (round.legacyMission === oldMission && round.legacyWave >= oldWave));
    if (wave < 0) continue;
    const round = entry.waves[wave];
    const compatible = round.legacyMission === oldMission && round.legacyWave === oldWave
      && snapshot?.stage === oldMission && entry.map === mission?.map;
    const battle = compatible ? parseBattle({ ...snapshot, chapter, wave }, chapter, unlocked) : null;
    return { chapter, battle: battle ?? (wave > 0 ? newBattle(chapter, wave) : null) };
  }
  return null;
}

function decodeSave(source: Record<string, unknown> | undefined): Save | null {
  if (!source || (source.version !== 1 && source.version !== 2)) return null;
  const result = newSave();
  const legacy = source.version === 1;
  if (integer(source.coins, 0, 100_000)) result.coins = source.coins;
  const recordedClears = integer(source.cleared, 0, legacy ? LEGACY_MISSIONS.length : CHAPTERS.length) ? source.cleared : 0;
  result.cleared = legacy ? LEGACY_CHAPTERS.filter((chapter) => chapter.waves.at(-1)!.legacyMission < recordedClears).length : recordedClears;
  if (source.revealChapter === result.cleared && integer(source.revealChapter, 1, CHAPTERS.length - 1)) {
    result.revealChapter = source.revealChapter;
  }
  result.midtermCleared = legacy ? recordedClears >= 3 : source.midtermCleared === true;
  const stars = Array.isArray(source.stars) ? source.stars : [];
  const records = !legacy && Array.isArray(source.chapterRecords) ? source.chapterRecords : [];
  for (let chapter = 0; chapter < result.cleared; chapter++) {
    const rating = stars[legacy ? LEGACY_CHAPTERS[chapter].waves.at(-1)!.legacyMission : chapter];
    result.stars[chapter] = integer(rating, 1, 3) ? rating : 1;
    result.chapterRecords[chapter] = parseChapterRecord(records[chapter]);
  }
  if (Array.isArray(source.unlocked)) {
    const unlocked = new Set([...result.unlocked, ...source.unlocked.filter((id) => validId(id, SHOP_STUDENT_IDS))]);
    if (unlocked.has('sleeper')) unlocked.add('yawnSpreader');
    if (unlocked.has('snack')) unlocked.add('snackSupplier');
    result.unlocked = [...unlocked];
  }
  result.research = parseResearch(source.research);
  for (const id of RESEARCH_IDS) {
    const student = result.research[id] ? researchUnlock(id) : undefined;
    if (student && !result.unlocked.includes(student)) result.unlocked.push(student);
  }
  if (Array.isArray(source.seen)) result.seen = [...new Set(source.seen.filter((id) => validId(id, ENEMY_IDS)))];
  const resume = object(source.resume);
  if (legacy) {
    result.resume = migrateResume(resume, recordedClears, result.unlocked);
  } else if (resume && integer(resume.chapter, 0, Math.min(result.cleared, CHAPTERS.length - 1))) {
    result.resume = { chapter: resume.chapter, battle: parseBattle(resume.battle, resume.chapter, result.unlocked) };
  }
  const branches = !legacy && object(source.branches);
  if (branches) {
    for (const id of BRANCH_IDS) {
      const progress = object(branches[id]);
      if (!progress || result.cleared < BRANCH_CHAPTERS[id].requiredClear) continue;
      const record = parseChapterRecord(progress.record);
      const battle = parseBattle(progress.battle, id, result.unlocked);
      if (record || battle) result.branches[id] = { record, battle };
    }
  }

  const options = object(source.options);
  if (!options) return result;
  for (const kind of ['master', 'music', 'effects'] as const) {
    if (integer(options[kind], 0, 100)) result.options[kind] = options[kind];
  }
  if (typeof options.muted === 'boolean') result.options.muted = options.muted;
  result.options.reduceMotion = options.reduceMotion === true;
  const keys = object(options.keys);
  if (keys) {
    const candidate = defaultKeys();
    for (const id of shortcutIds) {
      const code = keys[id];
      if (typeof code === 'string' && (canBind(code) || (id === 'pause' && code === 'Escape'))) candidate[id] = code;
    }
    if (new Set(Object.values(candidate)).size === shortcutIds.length) result.options.keys = candidate;
  }
  return result;
}

export function loadSave(): Save {
  try {
    return decodeSave(object(JSON.parse(localStorage.getItem(KEY) ?? 'null'))) ?? newSave();
  } catch {
    return newSave();
  }
}

export function parseSaveBackup(text: string): Save | null {
  try {
    const source = object(JSON.parse(text.replace(/^\uFEFF/, '')));
    if (!source || (source.version !== 1 && source.version !== 2)) return null;
    const legacy = source.version === 1;
    const total = legacy ? LEGACY_MISSIONS.length : CHAPTERS.length;
    if (!integer(source.coins, 0, 100_000) || !integer(source.cleared, 0, total) || !object(source.options)
      || !Array.isArray(source.unlocked) || !source.unlocked.every((id) => validId(id, SHOP_STUDENT_IDS))
      || !Array.isArray(source.seen) || !source.seen.every((id) => validId(id, ENEMY_IDS))) return null;
    const resume = object(source.resume);
    if (source.resume !== null) {
      const position = legacy ? resume?.stage : resume?.chapter;
      if (!resume || !integer(position, 0, Math.min(source.cleared, total - 1))) return null;
      if (resume.battle !== null) {
        const battle = object(resume.battle);
        if (!battle || (legacy && (battle.stage !== position || !integer(battle.wave, 0, LEGACY_MISSIONS[position].waves.length - 1)
          || (battle.mode !== 'ready' && battle.mode !== 'wave')))) return null;
      }
    }
    const save = decodeSave(source);
    if (!save) return null;
    if (!legacy && resume && resume.battle !== null && !save.resume?.battle) return null;
    const records = source.chapterRecords;
    if (!legacy && records !== undefined && (!Array.isArray(records)
      || records.some((record, chapter) => record !== null && !save.chapterRecords[chapter]))) return null;
    if (!legacy && source.branches !== undefined) {
      const branches = object(source.branches);
      if (!branches || Object.entries(branches).some(([id, value]) => {
        const progress = object(value);
        if (!isBranchId(id) || !progress || save.cleared < BRANCH_CHAPTERS[id].requiredClear) return true;
        return (progress.record !== null && !save.branches[id]?.record) || (progress.battle !== null && !save.branches[id]?.battle);
      })) return null;
    }
    return save;
  } catch {
    return null;
  }
}

export function writeSave(save: Save): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): boolean {
  try {
    localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
