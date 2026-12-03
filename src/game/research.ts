import { MAX_MORALE, type StudentId } from '../data';

export const RESEARCH = {
  preparation: { name: '전투 준비', icon: 'research-preparation', description: '단계마다 시작 전투 코인 +40', costs: [1, 2], coins: 40 },
  morale: { name: 'HP 훈련', icon: 'research-morale', description: '단계마다 시작 HP와 최대 HP가 5 증가', costs: [1, 2], morale: 5 },
  placement: { name: '배치 효율', icon: 'research-placement', description: '단계마다 학생 배치 비용 −5%', costs: [2, 3], discount: 5 },
  supply: { name: '간식 보급', icon: 'research-supply', description: '스테이지 3개를 클리어할 때마다 연구 단계만큼 간식 추가', costs: [1, 2] },
  recovery: { name: '응급 간식', icon: 'research-recovery', description: '간식 타임의 HP 회복량 +6', costs: [2], heal: 6 },
  training: { name: '강화 실습', icon: 'upgrade', description: '단계마다 타워 강화 비용 −6%', costs: [2, 3], requiresChapter: 3, discount: 6 },
  cooperation: { name: '협동 실험', icon: 'range', description: '단계마다 시너지를 연결할 수 있는 두 타워 사이 거리 +12', costs: [2, 3], requiresChapter: 5, range: 12 },
  resilience: { name: '봉인 대응', icon: 'shield', description: '단계마다 공격 봉인 시간 −15%', costs: [2, 3], requiresChapter: 7, reduction: 15 },
  yawn: { name: '수면 연구', icon: 'research-yawn', description: '잠만보의 하품 전염자 전직 해금', costs: [2], unlock: 'yawnSpreader' },
  vendor: { name: '매점 연구', icon: 'research-vendor', description: '매점 단골의 간식 보급왕 전직 해금', costs: [3], unlock: 'snackSupplier' },
} as const;

export type ResearchId = keyof typeof RESEARCH;
export type Research = Partial<Record<ResearchId, number>>;
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];

export function researchUnlock(id: ResearchId): StudentId | undefined {
  const item = RESEARCH[id];
  return 'unlock' in item ? item.unlock : undefined;
}

export function requiredResearchChapter(id: ResearchId, cleared: number): number | undefined {
  const item = RESEARCH[id];
  if ('requiresChapter' in item && cleared < item.requiresChapter) return item.requiresChapter;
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
