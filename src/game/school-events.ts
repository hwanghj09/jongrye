export const SCHOOL_EVENTS = {
  nightStudy: { name: '야간자율학습', rule: '등장 간격 30% 증가 · 처치·교시 코인 20% 감소', spawnDelay: 1.3, reward: 0.8 },
  groupProject: { name: '조별과제', rule: '학생 시너지 보너스 50% 강화', synergy: 1.5 },
  popQuiz: { name: '깜짝 시험', rule: '교시마다 적 1종을 첫 출현까지 비공개' },
  deadline: { name: '수행평가 마감일', rule: '4·6교시에 수행평가 집중 등장' },
  seatSwap: { name: '자리 바꾸기', rule: '× 표시가 있는 자리에는 새 타워 배치 불가', blockedSlots: [1, 5, 10] },
  sportsDay: { name: '체육대회', rule: '빠른 적 중심의 교시 편성' },
  examSeason: { name: '시험 기간', rule: '교시 사이 일반 쉬는 시간 5초', breakSeconds: 5 },
  openClass: { name: '수업 공개일', rule: '2·6교시에 선생님 적 집중 등장' },
} as const;

export type SchoolEventId = keyof typeof SCHOOL_EVENTS;
