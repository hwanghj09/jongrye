export const STUDENTS = {
  standard: { name: '일반 학생', price: 100, unlock: 0, damage: 16, hp: 68, range: 148, interval: 0.74, role: '기본 공격', trait: '종이비행기를 빠르게 날려 선두를 공격합니다.', color: 0x457eae },
  honor: { name: '모범생', price: 150, unlock: 0, damage: 28, hp: 55, range: 176, interval: 1.1, role: '단일 공격', trait: '연필로 정밀하게 공격합니다. 교과서와 중간고사에 추가 피해를 줍니다.', color: 0x5a62a1 },
  athletics: { name: '체육부', price: 200, unlock: 135, damage: 26, hp: 100, range: 128, interval: 1.2, role: '밀어내기', trait: '피구공으로 일반 적을 뒤로 밀어냅니다. 보스에게는 추가 피해를 줍니다.', color: 0x328b91 },
  art: { name: '미술부', price: 225, unlock: 180, damage: 20, hp: 62, range: 155, interval: 1.27, role: '범위 공격', trait: '물감 폭탄으로 가까이 모여 있는 적에게 범위 피해를 줍니다.', color: 0x855da3 },
  sleeper: { name: '잠만보', price: 175, unlock: 95, damage: 10, hp: 78, range: 162, interval: 0.92, role: '이동 방해', trait: '터져 나오는 하품으로 일반 적의 이동 속도를 낮춥니다.', color: 0x4085a3 },
} as const;

export const ENEMIES = {
  book: { name: '교과서', damage: 6, hp: 72, speed: 53, reward: 11, role: '일반', trait: '가벼운 책장을 퍼덕이며 여럿이 몰려옵니다.', color: 0xa35b47 },
  intern: { name: '교생', damage: 8, hp: 102, speed: 65, reward: 15, role: '일반', trait: '교과서 틈에서 따라오는 교생 낙서입니다.', color: 0x74534e },
  teacher: { name: '젊은 선생님', damage: 12, hp: 158, speed: 86, reward: 20, role: '돌격', trait: '체력이 낮아지면 가속하고, 가까운 학생의 HP를 깎습니다.', color: 0xb34843 },
  assignment: { name: '수행평가', damage: 16, hp: 276, speed: 53, reward: 30, role: '가속', trait: '마감이 다가올수록 빨라집니다. 놓치면 정신력 피해가 큽니다.', color: 0xa44739 },
  exam: { name: '중간고사', damage: 38, hp: 2700, speed: 26, reward: 100, role: '보스', trait: '시험지를 소환합니다. 체력 70%, 30%에서 가속하고 주변 학생을 방해합니다.', color: 0x8e2e2f },
} as const;

export type StudentId = keyof typeof STUDENTS;
export type EnemyId = keyof typeof ENEMIES;
export const STUDENT_IDS = Object.keys(STUDENTS) as StudentId[];
export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
export const STARTING_STUDENTS: StudentId[] = ['standard', 'honor'];

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 540;
export const MAX_MORALE = 100;
export const MAX_UNIT_LEVEL = 3;
export const PATH = [
  { x: -22, y: 129 }, { x: 228, y: 129 }, { x: 228, y: 371 },
  { x: 506, y: 371 }, { x: 506, y: 147 }, { x: 762, y: 147 },
  { x: 762, y: 418 }, { x: 1024, y: 418 },
];

export const POSITIONS = [
  { x: 112, y: 204 }, { x: 316, y: 201 }, { x: 149, y: 302 },
  { x: 315, y: 304 }, { x: 410, y: 442 }, { x: 422, y: 258 },
  { x: 585, y: 316 }, { x: 585, y: 217 }, { x: 658, y: 73 },
  { x: 674, y: 235 }, { x: 843, y: 220 }, { x: 844, y: 343 }, { x: 898, y: 477 },
];

type SpawnGroup = readonly [enemy: EnemyId, count: number, delay: number];
type Wave = { groups: readonly SpawnGroup[]; bonus: number };

export interface Stage {
  title: string;
  startingCoins: number;
  reward: number;
  enemyHealth: number;
  waves: readonly Wave[];
}

export const STAGES: readonly Stage[] = [
  {
    title: '교실 방어전', startingCoins: 350, reward: 110, enemyHealth: 1,
    waves: [
      { groups: [['book', 7, 1]], bonus: 55 },
      { groups: [['book', 6, 0.84], ['intern', 4, 1]], bonus: 60 },
      { groups: [['intern', 8, 0.94], ['book', 5, 0.65]], bonus: 70 },
      { groups: [['book', 10, 0.47], ['intern', 6, 0.75]], bonus: 80 },
      { groups: [['teacher', 4, 1.18], ['book', 8, 0.56]], bonus: 85 },
      { groups: [['intern', 8, 0.54], ['teacher', 6, 0.82]], bonus: 95 },
      { groups: [['teacher', 8, 0.76], ['intern', 9, 0.5]], bonus: 0 },
    ],
  },
  {
    title: '마감 임박', startingCoins: 535, reward: 150, enemyHealth: 1.12,
    waves: [
      { groups: [['book', 10, 0.65], ['intern', 4, 0.8]], bonus: 60 },
      { groups: [['intern', 9, 0.65], ['teacher', 4, 0.95]], bonus: 72 },
      { groups: [['assignment', 3, 1.42], ['book', 12, 0.48]], bonus: 78 },
      { groups: [['teacher', 9, 0.61], ['assignment', 5, 0.96]], bonus: 88 },
      { groups: [['intern', 12, 0.48], ['assignment', 7, 0.85]], bonus: 95 },
      { groups: [['teacher', 12, 0.46], ['assignment', 8, 0.76]], bonus: 105 },
      { groups: [['assignment', 10, 0.7], ['teacher', 10, 0.48]], bonus: 0 },
    ],
  },
  {
    title: '중간고사 전쟁', startingCoins: 675, reward: 210, enemyHealth: 1.27,
    waves: [
      { groups: [['intern', 11, 0.66], ['book', 8, 0.58]], bonus: 65 },
      { groups: [['teacher', 8, 0.78], ['book', 12, 0.46]], bonus: 76 },
      { groups: [['assignment', 5, 1.04], ['intern', 10, 0.54]], bonus: 85 },
      { groups: [['teacher', 11, 0.54], ['assignment', 6, 0.82]], bonus: 90 },
      { groups: [['assignment', 9, 0.69], ['intern', 12, 0.4]], bonus: 105 },
      { groups: [['teacher', 14, 0.43], ['assignment', 10, 0.64]], bonus: 116 },
      { groups: [['exam', 1, 0], ['assignment', 8, 0.85], ['teacher', 10, 0.56]], bonus: 0 },
    ],
  },
];

export const art = (id: string) => `${import.meta.env.BASE_URL}art/${id}.webp`;
