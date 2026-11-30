import { MAX_MORALE, type StudentId } from '../data';

export const RESEARCH = {
  preparation: { name: '전투 준비', description: '연구 1단계마다 시작 전투 코인 +40', costs: [1, 2], coins: 40 },
  morale: { name: '정신력 훈련', description: '연구 1단계마다 시작·최대 정신력 +5', costs: [1, 2], morale: 5 },
  placement: { name: '배치 효율', description: '연구 1단계마다 학생 배치 비용 −5%', costs: [2, 3], discount: 5 },
  supply: { name: '간식 보급', description: '스테이지 3개를 클리어할 때마다 연구 단계만큼 간식 추가', costs: [1, 2] },
  recovery: { name: '응급 간식', description: '간식 타임의 정신력 회복량 +6', costs: [2], heal: 6 },
  yawn: { name: '수면 연구', description: '잠만보의 하품 전염자 전직 해금', costs: [2], unlock: 'yawnSpreader' },
  vendor: { name: '매점 연구', description: '매점 단골의 간식 보급왕 전직 해금', costs: [3], unlock: 'snackSupplier' },
} as const;

export type ResearchId = keyof typeof RESEARCH;
export type Research = Partial<Record<ResearchId, number>>;
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];

export function researchUnlock(id: ResearchId): StudentId | undefined {
  const item = RESEARCH[id];
  return 'unlock' in item ? item.unlock : undefined;
}

export function nextResearchCost(id: ResearchId, research: Research, unlocked: readonly StudentId[]): number | undefined {
  const student = researchUnlock(id);
  return student && unlocked.includes(student) ? undefined : RESEARCH[id].costs[research[id] ?? 0];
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

export function maxMorale(research: Research): number {
  return MAX_MORALE + (research.morale ?? 0) * RESEARCH.morale.morale;
}
