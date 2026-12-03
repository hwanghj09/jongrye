import { BASE_STUDENT_IDS, CHAPTERS, ENEMY_IDS, LEGACY_CHAPTERS, LEGACY_MISSIONS, SHOP_STUDENT_IDS, studentUnlocked, type EnemyId, type StudentId } from './data';
import { branchAvailable, BRANCH_IDS, isBranchId, type BranchId } from './game/branches';
import { RESEARCH, RESEARCH_IDS, researchUnlock, type Research } from './game/research';

import { isCardRank, isCardType, newDeck, copyCount, SLOT_COUNT, usedSlots, type ResearchCard, type ResearchDeck } from './game/research-cards';

export const SAVE_KEY = 'jongrye.save.v1';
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

export interface Save {
  version: 3;
  coins: number;
  unlocked: StudentId[];
  seen: EnemyId[];
  cleared: number;
  revealChapter?: number;
  stars: number[];
  chapterRecords: (ChapterRecord | null)[];
  midtermCleared: boolean;
  research: Research;
  deck: ResearchDeck;
  branches: Partial<Record<BranchId, { record: ChapterRecord }>>;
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
    version: 3, coins: STARTING_COINS, unlocked: BASE_STUDENT_IDS.filter((kind) => studentUnlocked(kind, [])), seen: [],
    cleared: 0, stars: CHAPTERS.map(() => 0), chapterRecords: CHAPTERS.map(() => null), midtermCleared: false, research: {},
    branches: {}, deck: newDeck(),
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
  if (!record || !integer(record.maxMorale, 1, Number.MAX_SAFE_INTEGER) || !integer(record.morale, 1, record.maxMorale)
    || !integer(record.leaks, 0, 10_000)) return null;
  return { morale: record.morale, maxMorale: record.maxMorale, leaks: record.leaks };
}

function validId<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.includes(value as T);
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

function parseDeck(value: unknown): ResearchDeck | null {
  const source = object(value);
  const inventory = object(source?.inventory);
  if (!inventory || !Array.isArray(source?.slots) || source.slots.length !== SLOT_COUNT) return null;
  const deck = newDeck();
  for (const [type, value] of Object.entries(inventory)) {
    const ranks = object(value);
    if (!isCardType(type) || !ranks) return null;
    const counts: Record<number, number> = {};
    for (const [key, quantity] of Object.entries(ranks)) {
      const rank = Number(key);
      if (!isCardRank(rank) || String(rank) !== key || !integer(quantity, 1, Number.MAX_SAFE_INTEGER)) return null;
      counts[rank] = quantity;
    }
    deck.inventory[type] = counts;
  }
  for (const [index, entry] of source.slots.entries()) {
    if (entry === null) continue;
    const card = object(entry);
    if (!isCardType(card?.type) || !isCardRank(card.rank)) return null;
    const selection: ResearchCard = { type: card.type, rank: card.rank };
    if (copyCount(deck, selection) <= usedSlots(deck, selection).length) return null;
    deck.slots[index] = selection;
  }
  return deck;
}

function decodeSave(source: Record<string, unknown> | undefined, strictDeck = false): Save | null {
  if (!source || (source.version !== 1 && source.version !== 2 && source.version !== 3)) return null;
  const result = newSave();
  const legacy = source.version === 1;
  if (source.version === 3) {
    const deck = parseDeck(source.deck);
    if (!deck && strictDeck) return null;
    if (deck) result.deck = deck;
  }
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
  const branches = !legacy && object(source.branches);
  if (branches) {
    for (const id of BRANCH_IDS) {
      const progress = object(branches[id]);
      if (!progress || !branchAvailable(id, result)) continue;
      const record = parseChapterRecord(progress.record);
      if (record) result.branches[id] = { record };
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
    const source = object(JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'));
    const save = decodeSave(source);
    if (!source || !save) return newSave();
    const branches = object(source.branches);
    if (Object.hasOwn(source, 'resume') || (branches && Object.values(branches).some((entry) => {
      const progress = object(entry);
      return progress && Object.hasOwn(progress, 'battle');
    }))) writeSave(save);
    return save;
  } catch {
    return newSave();
  }
}

export function parseSaveBackup(text: string): Save | null {
  try {
    const source = object(JSON.parse(text.replace(/^\uFEFF/, '')));
    if (!source || (source.version !== 1 && source.version !== 2 && source.version !== 3)) return null;
    const legacy = source.version === 1;
    const total = legacy ? LEGACY_MISSIONS.length : CHAPTERS.length;
    if (!integer(source.coins, 0, 100_000) || !integer(source.cleared, 0, total) || !object(source.options)
      || !Array.isArray(source.unlocked) || !source.unlocked.every((id) => validId(id, SHOP_STUDENT_IDS))
      || !Array.isArray(source.seen) || !source.seen.every((id) => validId(id, ENEMY_IDS))) return null;
    const save = decodeSave(source, true);
    if (!save) return null;
    const records = source.chapterRecords;
    if (!legacy && records !== undefined && (!Array.isArray(records)
      || records.some((record, chapter) => record !== null && !save.chapterRecords[chapter]))) return null;
    if (!legacy && source.branches !== undefined) {
      const branches = object(source.branches);
      if (!branches || Object.entries(branches).some(([id, value]) => {
        const progress = object(value);
        if (!isBranchId(id) || !progress || !branchAvailable(id, save)) return true;
        return progress.record != null && !save.branches[id]?.record;
      })) return null;
    }
    return save;
  } catch {
    return null;
  }
}

export function writeSave(save: Save): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): boolean {
  try {
    localStorage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}
