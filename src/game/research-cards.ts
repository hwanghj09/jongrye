import type { Icon } from '../ui';

export const DRAW_PRICE = 80;
export const SLOT_COUNT = 3;

export const RARITIES = [
  { name: '일반', rank: 1, weight: 85 },
  { name: '희귀', rank: 2, weight: 13 },
  { name: '특급', rank: 3, weight: 2 },
] as const;

export const CARD_TYPES = {
  attack: { name: '공격력', icon: 'damage', weight: 17, base: 1, unit: '', effect: '타워 공격력' },
  attackSpeed: { name: '공격 속도', icon: 'interval', weight: 15, base: 1, unit: '%', effect: '초당 타워 공격 횟수' },
  hp: { name: '플레이어 HP', icon: 'heart', weight: 15, base: 1, unit: ' HP', effect: '시작·최대 HP' },
  range: { name: '사거리', icon: 'range', weight: 12, base: 1, unit: '%', effect: '타워 사거리' },
  openingCoins: { name: '시작 코인', icon: 'coin', weight: 11, base: 10, unit: ' 코인', effect: '한 판의 시작 전투 코인' },
  upgradeDiscount: { name: '강화 할인', icon: 'upgrade', weight: 9, base: 2, unit: '%', effect: '2·3단계 코인 강화 할인' },
  bossDamage: { name: '보스 피해', icon: 'target', weight: 8, base: 3, unit: '%', effect: '보스에게 주는 타워 피해' },
  slowDuration: { name: '둔화 지속', icon: 'clock', weight: 8, base: 5, unit: '%', effect: '타워가 거는 둔화 지속 시간' },
  emergencyHeal: { name: '비상 회복', icon: 'research-recovery', weight: 5, base: 2, unit: ' HP', effect: '웨이브 종료 시 한 판 한 번, 살아 있고 HP가 절반 이하일 때 회복' },
} as const satisfies Record<string, { name: string; icon: Icon; weight: number; base: number; unit: string; effect: string }>;

export type CardType = keyof typeof CARD_TYPES;
export const CARD_IDS = Object.keys(CARD_TYPES) as CardType[];
export const NO_CARDS: CardLevels = Object.freeze({});

export type ResearchCard = Readonly<{ type: CardType; rank: number }>;
export type CardLevels = Readonly<Partial<Record<CardType, number>>>;
type CardCounts = Partial<Record<CardType, Record<number, number>>>;
export interface ResearchDeck {
  inventory: CardCounts;
  slots: [ResearchCard | null, ResearchCard | null, ResearchCard | null];
}

export function newDeck(): ResearchDeck {
  return { inventory: {}, slots: [null, null, null] };
}

export function isCardType(value: unknown): value is CardType {
  return typeof value === 'string' && Object.hasOwn(CARD_TYPES, value);
}

export function isCardRank(value: unknown): value is number {
  // Keep the sum and the largest per-stage effect exact across all slots.
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= Number.MAX_SAFE_INTEGER / (SLOT_COUNT * 10);
}

export function copyCount(deck: ResearchDeck, { type, rank }: ResearchCard): number {
  return deck.inventory[type]?.[rank] ?? 0;
}

export function usedSlots(deck: ResearchDeck, { type, rank }: ResearchCard): number[] {
  return deck.slots.flatMap((card, index) => card?.type === type && card.rank === rank ? [index] : []);
}

export function equippedLevels(deck: ResearchDeck): CardLevels {
  const ranks: Partial<Record<CardType, number>> = {};
  for (const card of deck.slots) {
    if (card) ranks[card.type] = (ranks[card.type] ?? 0) + card.rank;
  }
  return ranks;
}

export function cardAmount(levels: CardLevels, type: CardType): number {
  return (levels[type] ?? 0) * CARD_TYPES[type].base;
}

export function cardName({ type, rank }: ResearchCard): string {
  return `${CARD_TYPES[type].name} +${rank}`;
}

export function cardEffect({ type, rank }: ResearchCard): string {
  const { base, unit, effect } = CARD_TYPES[type];
  return `${effect} +${base * rank}${unit}`;
}

function weighted<T extends { weight: number }>(values: readonly T[], random: number): T {
  const target = random * values.reduce((total, { weight }) => total + weight, 0);
  let end = 0;
  for (const value of values) {
    end += value.weight;
    if (target < end) return value;
  }
  return values[values.length - 1];
}

const weightedTypes = CARD_IDS.map((type) => ({ type, weight: CARD_TYPES[type].weight }));

export function rollCard(random = Math.random): ResearchCard {
  const { rank } = weighted(RARITIES, random());
  const { type } = weighted(weightedTypes, random());
  return { type, rank };
}

export function combinedProbability(type: CardType, rarity: (typeof RARITIES)[number]): string {
  return (CARD_TYPES[type].weight * rarity.weight / 100).toFixed(2) + '%';
}

function withCount(deck: ResearchDeck, card: ResearchCard, count: number): ResearchDeck {
  const ranks = { ...deck.inventory[card.type] };
  if (count > 0) ranks[card.rank] = count;
  else delete ranks[card.rank];
  const inventory = { ...deck.inventory };
  if (Object.keys(ranks).length) inventory[card.type] = ranks;
  else delete inventory[card.type];
  return { ...deck, inventory };
}

export function addCard(deck: ResearchDeck, card: ResearchCard): ResearchDeck | null {
  const count = copyCount(deck, card);
  if (count >= Number.MAX_SAFE_INTEGER) return null;
  return withCount(deck, card, count + 1);
}

export function setCardSlot(deck: ResearchDeck, index: number, card: ResearchCard | null): ResearchDeck | null {
  if (!Number.isInteger(index) || index < 0 || index >= SLOT_COUNT) return null;
  if (card && usedSlots(deck, card).filter((slot) => slot !== index).length >= copyCount(deck, card)) return null;
  const slots = [...deck.slots] as ResearchDeck['slots'];
  slots[index] = card;
  return { ...deck, slots };
}

export function affectedSlots(deck: ResearchDeck, card: ResearchCard): number[] {
  const equipped = usedSlots(deck, card);
  const unequipped = copyCount(deck, card) - equipped.length;
  return equipped.slice(0, Math.max(0, 2 - unequipped));
}

export function mergeCards(deck: ResearchDeck, card: ResearchCard): ResearchDeck | null {
  const count = copyCount(deck, card);
  const result = { type: card.type, rank: card.rank + 1 };
  if (count < 2 || !isCardRank(result.rank)) return null;
  const affected = affectedSlots(deck, card);
  const next = addCard(withCount(deck, card, count - 2), result);
  if (!next || affected.length === 0) return next;
  const slots = [...deck.slots] as ResearchDeck['slots'];
  affected.forEach((slot, index) => { slots[slot] = index === 0 ? result : null; });
  return { ...next, slots };
}
