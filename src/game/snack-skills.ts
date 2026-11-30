export const SNACK_SUPPLY = { starting: 2, capacity: 12, stage: 1, lunch: 2, vendor: 1 } as const;

export const SNACK_SKILLS = {
  extendedBreak: { name: '쉬는 시간 연장', effect: '모든 적이 3초 동안 멈춥니다.', cost: 4, cooldown: 40, duration: 3 },
  focus: { name: '집중 모드', effect: '8초 동안 학생 공격속도 +35%.', cost: 3, cooldown: 28, duration: 8, rate: 1.35 },
  notes: { name: '필기 공유', effect: '선택한 학생 주변의 공격력 +30% · 8초.', cost: 3, cooldown: 26, duration: 8, range: 145, power: 1.3 },
  snackTime: { name: '간식 타임', effect: '정신력과 빵 전사의 체력을 회복합니다.', cost: 2, cooldown: 28, heal: 18 },
  deadline: { name: '제출 기한 연장', effect: '등장한 수행평가의 가속을 초기화합니다.', cost: 2, cooldown: 24 },
  study: { name: '자습 시간', effect: '10초 동안 2초마다 전투 코인 +8.', cost: 3, cooldown: 32, duration: 10, interval: 2, coins: 8 },
  broadcast: { name: '종례 방송', effect: '6초 동안 일반 적의 이동속도 −65%.', cost: 4, cooldown: 36, duration: 6, speed: 0.35 },
} as const;

export type SnackSkillId = keyof typeof SNACK_SKILLS;
type TimedSnackSkill = { [K in SnackSkillId]: 'duration' extends keyof (typeof SNACK_SKILLS)[K] ? K : never }[SnackSkillId];
export const SNACK_SKILL_IDS = Object.keys(SNACK_SKILLS) as SnackSkillId[];
export const TIMED_SNACK_SKILLS = SNACK_SKILL_IDS.filter((id): id is TimedSnackSkill => 'duration' in SNACK_SKILLS[id]);

export interface SnackSkills {
  count: number;
  cooldowns: Partial<Record<SnackSkillId, number>>;
  active: Partial<Record<TimedSnackSkill, number>>;
  notesSlot?: number;
}

export function newSnackSkills(): SnackSkills {
  return { count: SNACK_SUPPLY.starting, cooldowns: {}, active: {} };
}
