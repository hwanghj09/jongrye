import type { StudentId } from '../data';

export const RESEARCH = {
  preparation: { name: '전투 준비', costs: [1, 2] },
  morale: { name: 'HP 훈련', costs: [1, 2] },
  placement: { name: '배치 효율', costs: [2, 3] },
  supply: { name: '간식 보급', costs: [1, 2] },
  recovery: { name: '응급 간식', costs: [2] },
  training: { name: '강화 실습', costs: [2, 3] },
  cooperation: { name: '협동 실험', costs: [2, 3] },
  resilience: { name: '봉인 대응', costs: [2, 3] },
  yawn: { name: '수면 연구', costs: [2], unlock: 'yawnSpreader' },
  vendor: { name: '매점 연구', costs: [3], unlock: 'snackSupplier' },
} as const;

export type ResearchId = keyof typeof RESEARCH;
export type Research = Partial<Record<ResearchId, number>>;
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];

export function researchUnlock(id: ResearchId): StudentId | undefined {
  const item = RESEARCH[id];
  return 'unlock' in item ? item.unlock : undefined;
}

export function availableCredits(stars: readonly number[], research: Research): number {
  let credits = stars.reduce((sum, rating) => sum + rating, 0);
  for (const id of RESEARCH_IDS) {
    for (const cost of RESEARCH[id].costs.slice(0, research[id] ?? 0)) credits -= cost;
  }
  return Math.max(0, credits);
}

export function defenseStars(morale: number, maximum: number): number {
  return morale <= 0 ? 0 : morale === maximum ? 3 : morale * 5 >= maximum * 3 ? 2 : 1;
}
