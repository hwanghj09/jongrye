import { CAMPUS_MAPS, CAMPAIGN_EXPANSION, CAMPAIGN_STEPS, EXTRA_CHAPTERS, type EnemySwap } from './game/campaign';
import { BRANCH_CHAPTERS, BRANCH_MAPS, type BranchId } from './game/branches';
import { EVENT_MAPS, tripLegAt } from './game/event-chapters';
import type { SchoolEventId } from './game/school-events';

const breadGuardTowerStats = { damage: 36, range: 0, interval: 0 } as const;

export const STUDENTS = {
  standard: { name: '일반 학생', price: 100, unlock: 0, damage: 16, range: 148, interval: 0.74, role: '빠른 공격', trait: '종이비행기를 빠르게 날려 선두를 공격합니다.', color: 0x457eae },
  honor: { name: '모범생', price: 150, unlock: 0, damage: 28, range: 176, interval: 1.1, role: '교과서·보스 특화', trait: '연필로 정밀하게 공격합니다. 교과서와 시험 보스에게 추가 피해를 줍니다.', color: 0x5a62a1 },
  specialist: { name: '특기생', price: 190, unlock: 0, damage: 35, range: 224, interval: 1.38, role: '장거리 정밀 공격', trait: '넓은 사거리에서 적 하나를 정밀하게 공격합니다.', color: 0x41589b },
  athletics: { name: '체육부', price: 200, unlock: 0, damage: 26, range: 128, interval: 1.2, role: '밀어내기', trait: '피구공으로 일반 적을 뒤로 밀어냅니다. 보스에게는 추가 피해를 줍니다.', color: 0x328b91 },
  art: { name: '미술부', price: 225, unlock: 0, damage: 20, range: 155, interval: 1.27, role: '범위 공격', trait: '물감 폭탄으로 가까이 모여 있는 적에게 범위 피해를 줍니다.', color: 0x855da3 },
  sleeper: { name: '잠만보', price: 175, unlock: 95, damage: 10, range: 162, interval: 0.92, role: '이동 감속', trait: '터져 나오는 하품으로 일반 적의 이동 속도를 낮춥니다.', color: 0x4085a3 },
  music: { name: '방송부', price: 0, unlock: 0, damage: 20, range: 157, interval: 1.09, role: '공격 속도 지원', trait: '음파로 범위 피해를 주고 가까운 학생의 공격 속도를 높입니다.', color: 0x4c69a6 },
  leader: { name: '반장', price: 0, unlock: 0, damage: 32, range: 171, interval: 1.05, role: '공격력 지원', trait: '가까운 학생들의 공격 피해를 높입니다.', color: 0x315992 },
  ace: { name: '전교 1등', price: 0, unlock: 0, damage: 47, range: 207, interval: 1.08, role: '보스 대응', trait: '먼 거리에서 한 적을 공격하고 시험 보스에게 추가 피해를 줍니다.', color: 0x445e9d },
  snack: { name: '매점 단골', price: 225, unlock: 205, ...breadGuardTowerStats, role: '빵 전사로 길막', trait: '가까운 길목에 빵 전사를 배치해 적을 한 기씩 막습니다.', color: 0x3878a5 },
  troublemaker: { name: '말썽쟁이', price: 175, unlock: 0, damage: 58, range: 101, interval: 1.52, role: '근거리 강타', trait: '가까운 적 하나에게 구겨진 공책을 던져 큰 피해를 줍니다.', color: 0x3f58a5 },
  archiveExpert: { name: '족보 전문가', price: 0, unlock: 0, damage: 32, range: 178, interval: 1.1, role: '교과서·수행평가 추가 피해', trait: '교과서와 수행평가에 추가 피해를 줍니다.', color: 0x4b659d },
  artsSpecialist: { name: '예체능특기생', price: 0, unlock: 0, damage: 39, range: 224, interval: 1.32, role: '빠른 적 추가 피해·넉백', trait: '젊은 선생님과 수행평가에 추가 피해를 주고 일반 적을 가끔 밀어냅니다.', color: 0x3b6b9b },
  infoSpecialist: { name: '정보특기생', price: 0, unlock: 0, damage: 36, range: 227, interval: 1.38, role: '분석 표식으로 팀 피해 증가', trait: '공격한 적에 분석 표식을 남겨 다른 타워의 피해를 높입니다.', color: 0x4b63ab },
  scienceSpecialist: { name: '과학특기생', price: 0, unlock: 0, damage: 42, range: 220, interval: 1.42, role: '중장갑 방어력 일부 무시', trait: '중장갑 적의 방어력을 일부 무시합니다.', color: 0x4d73a2 },
  sleepKing: { name: '꿀잠왕', price: 0, unlock: 0, damage: 13, range: 166, interval: 1, role: '단일 감속 연장', trait: '한 번 공격한 일반 적을 오래 감속합니다.', color: 0x417fa7 },
  yawnSpreader: { name: '하품 전염자', price: 0, unlock: 95, damage: 11, range: 162, interval: 1.05, role: '여러 적 감속', trait: '대상 주변의 일반 적을 함께 감속합니다.', color: 0x4c73b1 },
  sleepwalker: { name: '몽유병 학생', price: 0, unlock: 0, damage: 20, range: 174, interval: 2.75, role: '선두 일반 적 정지', trait: '일정 간격으로 사거리 안의 선두 일반 적을 잠시 멈춥니다.', color: 0x43689b },
  snackSpender: { name: '매점 큰손', price: 0, unlock: 0, ...breadGuardTowerStats, role: '빵 전사 공격 강화', trait: '빵 전사가 더 큰 피해를 줍니다.', color: 0x497eb0 },
  snackSupplier: { name: '간식 보급왕', price: 0, unlock: 205, ...breadGuardTowerStats, role: '빵 전사 체력 강화', trait: '빵 전사의 최대 체력이 늘어납니다.', color: 0x426ba2 },
  snackCourier: { name: '매점 배달원', price: 0, unlock: 0, ...breadGuardTowerStats, role: '빵 전사 재배치 단축', trait: '쓰러진 빵 전사를 더 빨리 다시 배치합니다.', color: 0x387faf },
  delinquent: { name: '불량학생', price: 0, unlock: 0, damage: 59, range: 104, interval: 1.52, role: '공격 대상 방어력 감소', trait: '공격한 적의 방어력을 잠시 낮춥니다.', color: 0x4859a3 },
  alleyCaptain: { name: '골목대장', price: 0, unlock: 0, damage: 58, range: 108, interval: 1.58, role: '가까운 적 다중 넉백', trait: '사거리 안의 일반 적을 한꺼번에 밀어냅니다.', color: 0x3e5d9f },
  prankMaster: { name: '장난의 달인', price: 0, unlock: 0, damage: 65, range: 118, interval: 2.2, role: '범위 피해 함정', trait: '앞길에 공책 함정을 두어 적이 밟으면 범위 피해를 줍니다.', color: 0x505bb1 },
} as const;

export const ENEMIES = {
  book: { name: '교과서', damage: 6, hp: 72, speed: 53, reward: 11, role: '무리형', trait: '국어 교과서에 해당하는 기본형입니다. 책장을 퍼덕이며 여럿이 몰려옵니다.', color: 0xa35b47 },
  bookMath: { name: '수학 교과서', damage: 7, hp: 115, speed: 46, reward: 15, armor: 7, role: '중장갑', trait: '딱딱한 표지로 일반 피해를 타격마다 최대 7 줄입니다.', color: 0x9b4039 },
  bookEnglish: { name: '영어 교과서', damage: 7, hp: 75, speed: 92, reward: 15, role: '돌격형', trait: '책장을 크게 펴고 일반 교과서보다 빠르게 달립니다.', color: 0xaa433c },
  bookScience: { name: '과학 교과서', damage: 8, hp: 115, speed: 53, reward: 17, magicResistance: 0.4, role: '마법 저항', trait: '표지의 과학 낙서가 마법 피해를 40% 줄입니다.', color: 0x8f4151 },
  bookSocial: { name: '사회 교과서', damage: 9, hp: 234, speed: 48, reward: 20, role: '체력형', trait: '두꺼운 책을 겹친 몸이라 다른 교과서보다 체력이 높습니다.', color: 0x894942 },
  intern: { name: '교생', damage: 8, hp: 102, speed: 65, reward: 15, role: '무리형', trait: '교과서 틈에서 따라오는 교생 낙서입니다.', color: 0x74534e },
  teacher: { name: '젊은 선생님', damage: 12, hp: 158, speed: 86, reward: 20, role: '돌격형', trait: '체력이 낮아지면 가속하고, 가까운 학생의 공격을 잠깐 막습니다.', color: 0xb34843 },
  assignment: { name: '수행평가', damage: 16, hp: 276, speed: 53, reward: 30, role: '돌격형', trait: '마감이 다가올수록 빨라집니다. 등장 10초 후 붉게 변합니다.', color: 0xa44739 },
  answerStack: { name: '답안지 뭉치', damage: 12, hp: 176, speed: 44, reward: 16, role: '분리', trait: '쓰러지면 같은 길에 빠른 답안지 조각 두 기가 남습니다. 범위 공격으로 조각까지 막으세요.', color: 0x9c4941 },
  answerScrap: { name: '답안지 조각', damage: 3, hp: 34, speed: 86, reward: 3, role: '분리', trait: '답안지 뭉치가 흩어진 자리에 나타납니다. 빠르게 방어선으로 향합니다.', color: 0xb16050 },
  exam: { name: '중간고사', damage: 38, hp: 2700, speed: 26, reward: 100, role: '보스', trait: '교과서와 수행평가를 소환합니다. 2페이즈는 주변 적을 가속하고 범위 안의 무작위 학생을 봉인합니다. 3페이즈는 소환과 봉인이 강화됩니다.', color: 0x8e2e2f },
  armored: { name: '중장갑 선생님', damage: 16, hp: 427, speed: 44, reward: 32, armor: 11, role: '중장갑', trait: '두꺼운 교과서로 공격을 막아 매 타격의 피해를 최대 11 줄입니다.', color: 0x9d4341 },
  filmFolder: { name: '투명 파일', damage: 14, hp: 285, speed: 48, reward: 29, armor: 14, filmThreshold: 0.5, filmResistance: 0.45, role: '방어 전환', trait: '체력이 절반 이하가 되면 방어력이 사라지고 마법 저항이 생깁니다. 일반 공격과 마법 공격을 섞어 배치하세요.', color: 0x9e5149 },
  chalkEraser: { name: '칠판 지우개', damage: 10, hp: 168, speed: 64, reward: 19, cleanseInterval: 3.6, role: '상태 해제', trait: '3.6초마다 자신에게 걸린 감속, 정지, 표식, 방어력 감소를 지웁니다. 꾸준히 공격하거나 빵 전사로 막으세요.', color: 0x735754 },
  scold: { name: '잔소리 선생님', damage: 22, hp: 730, speed: 41, reward: 52, radius: 136, attackRate: 0.68, magicResistance: 0.2, role: '지원형', trait: '붉은 원 안에서 학생의 공격이 느려집니다. 전진하면서 교과서를 소환합니다.', color: 0x923239 },
  brash: { name: '젊꼰 선생님', damage: 14, hp: 248, speed: 59, reward: 35, radius: 126, speedMultiplier: 1.2, armorBonus: 4, role: '지원형', trait: '주변 일반 적의 이동 속도를 20%, 방어력을 4 높입니다. 효과는 한 번 적용됩니다.', color: 0xa2483d },
  record: { name: '생기부', damage: 18, hp: 363, speed: 47, reward: 46, radius: 145, shield: 52, healing: 0.08, role: '지원형', trait: '주변 일반 적의 체력을 회복시키고 보호막을 씌웁니다. 주기적으로 대상을 바꿉니다.', color: 0x994052 },
  schedule: { name: '시간표', damage: 18, hp: 371, speed: 54, reward: 44, role: '교란형', trait: '다음 적의 출현을 앞당깁니다. 교란 직전에는 교시 표시가 붉게 점멸합니다.', color: 0xa5353f },
  finalExam: { name: '기말고사', damage: 48, hp: 6000, mockHp: 4300, speed: 29, reward: 160, role: '최종 보스', trait: '최종전에서는 보호막, 조기 출현, 공격 봉인, 가속을 차례로 사용합니다.', color: 0x7c272e },
  tapeReel: { name: '빨리감기 테이프', damage: 9, hp: 154, speed: 63, reward: 17, cycle: 5.2, warning: 0.95, dash: 0.9, multiplier: 2, role: '주기적 돌진', trait: '화살표로 예고한 뒤 잠시 두 배 속도로 달립니다. 감속과 정지로 돌진을 끊을 수 있습니다.', color: 0xa75046 },
  speakerBox: { name: '이동식 스피커', damage: 19, hp: 655, speed: 45, reward: 48, radius: 112, firstPulse: 3.8, interval: 5.9, warning: 1, stun: 1.1, role: '범위 공격 봉인', trait: '붉은 원으로 예고한 뒤 반경 112 안의 타워를 1.1초 동안 봉인합니다. 원 밖에서 사거리가 긴 타워로 공격할 수 있습니다.', color: 0x92424d },
  foldingChair: { name: '접이식 의자', damage: 18, hp: 680, speed: 48, reward: 45, cycle: 5.6, brace: 1.55, braceArmor: 22, braceResistance: 0.25, role: '주기적 방어', trait: '주기적으로 멈춰 몸을 접습니다. 방어 중에는 방어력 22와 마법 저항 25%를 얻습니다.', color: 0x87443b },
  festivalBalloon: { name: '축제 풍선', damage: 8, hp: 108, speed: 83, reward: 16, role: '공중형', trait: '빵 전사와 바닥 함정을 넘어갑니다. 직접 공격으로 풍선을 터뜨리세요.', color: 0xb35c4b },
  pencilCase: { name: '잠금 필통', damage: 8, hp: 148, speed: 48, reward: 19, latches: 2, hitCap: 8, role: '초반 타격 방어', trait: '처음 두 번의 공격 피해를 각각 최대 8로 줄입니다. 공격이 빠른 일반 학생으로 빗장을 먼저 풀어 보세요.', color: 0x995344 },
  milkCarton: { name: '새는 우유팩', damage: 7, hp: 104, speed: 58, reward: 16, radius: 78, stun: 0.8, role: '처치 시 공격 봉인', trait: '쓰러지면 우유가 튀어 동그라미 안의 학생 공격을 0.8초 동안 봉인합니다. 원 밖에서 사거리가 긴 학생으로 공격하세요.', color: 0xa45450 },
  gradingStamp: { name: '채점 도장', damage: 10, hp: 175, speed: 57, reward: 23, repeatResistance: 0.35, role: '연속 공격 적응', trait: '직전과 같은 유형의 공격에 맞으면 피해를 35% 덜 받습니다. 일반 피해와 마법 피해를 섞어 공격하세요.', color: 0x923f45 },
  rewindStopwatch: { name: '되감기 초시계', damage: 12, hp: 186, speed: 70, reward: 24, threshold: 0.5, rewind: 76, healing: 0.25, role: '한 번 되감기', trait: '체력이 절반 이하로 떨어진 뒤 살아 있으면 한 번 뒤로 돌아가 최대 체력의 25%를 회복합니다. 큰 피해를 한 번에 주면 회복하기 전에 쓰러뜨릴 수 있습니다.', color: 0x9d4843 },
  relayRunner: { name: '계주 주자', damage: 8, hp: 103, speed: 69, reward: 17, role: '초반 가속', trait: '출발 뒤 1.4초 동안 65% 빨라집니다. 초반 두 레인에 대비하세요.', color: 0xa13c35, cue: '출발 가속', sprint: 1.4, multiplier: 1.65 },
  cheerDrum: { name: '응원단 북', damage: 12, hp: 215, speed: 48, reward: 29, role: '가속 지원', trait: '북소리 원 안에 들어온 다른 일반 적의 속도를 25% 높입니다.', color: 0x9d4038, cue: '주변 가속', radius: 116, multiplier: 1.25 },
  pitchTimer: { name: '발표 타이머', damage: 8, hp: 132, speed: 58, reward: 23, role: '예고 후 질주', trait: '분침 표시로 예고한 뒤 0.8초 동안 85% 빨라집니다. 감속과 정지로 돌진을 끊을 수 있습니다.', color: 0x98423d, cue: '분침 예고 후 질주', cycle: 4.6, warning: 0.8, sprint: 0.8, multiplier: 1.85 },
  judge: { name: '심사위원', damage: 16, hp: 348, speed: 38, reward: 38, role: '고체력 심사', trait: '두꺼운 심사표를 들고 느리게 전진합니다. 긴 경로를 이용해 일찍 공격하세요.', color: 0x813b39, cue: '느린 고체력 적' },
  scatteredGroup: { name: '흩어진 관람조', damage: 7, hp: 99, speed: 62, reward: 16, role: '분산 진입', trait: '여러 입구에 흩어져 들어옵니다. 중앙 집결지에서 서로 다른 입구의 무리가 만납니다.', color: 0xa5454f, cue: '여러 입구로 분산' },
  exhibitCart: { name: '이동식 전시 카트', damage: 16, hp: 320, speed: 36, reward: 35, armor: 10, role: '전시 엄폐', trait: '유리 진열대가 일반 피해를 타격당 최대 10 줄입니다.', color: 0x874047, cue: '전시대 방어력 10' },
  luggageCart: { name: '짐수레', damage: 13, hp: 254, speed: 39, reward: 34, armor: 13, role: '느린 중장갑', trait: '포개진 여행 가방이 일반 피해를 타격당 최대 13 줄입니다.', color: 0x813631, cue: '짐칸 방어력 13' },
  lastBusCountdown: { name: '막차 카운트다운', damage: 11, hp: 105, speed: 100, reward: 25, role: '막판 고속 돌입', trait: '마지막 웨이브에 붉은 종선을 남기며 빠르게 진입합니다. 감속이나 긴 사거리로 대응하세요.', color: 0xad3934, cue: '마지막 고속 돌입' },
} as const;

export type StudentId = keyof typeof STUDENTS;
export type EnemyId = keyof typeof ENEMIES;
export const DAMAGE_LABELS = { physical: '일반 피해', magic: '마법 피해' } as const;
export type DamageType = keyof typeof DAMAGE_LABELS;

const magicAttackers = new Set<StudentId>(['art', 'music', 'sleeper', 'sleepKing', 'yawnSpreader', 'sleepwalker', 'prankMaster']);

export function damageTypeOf(kind: StudentId): DamageType {
  return magicAttackers.has(kind) ? 'magic' : 'physical';
}

export function tapeMotion(age: number): 'roll' | 'warning' | 'dash' {
  const { cycle, warning, dash } = ENEMIES.tapeReel;
  const elapsed = age % cycle;
  if (elapsed >= cycle - dash) return 'dash';
  return elapsed >= cycle - dash - warning ? 'warning' : 'roll';
}

export function pitchTimerMotion(age: number): 'roll' | 'warning' | 'dash' {
  const { cycle, warning, sprint } = ENEMIES.pitchTimer;
  const elapsed = age % cycle;
  if (elapsed >= cycle - sprint) return 'dash';
  return elapsed >= cycle - sprint - warning ? 'warning' : 'roll';
}

export function chairBraced(age: number): boolean {
  const { cycle, brace } = ENEMIES.foldingChair;
  return age % cycle >= cycle - brace;
}

export function enemyDefense(kind: EnemyId, healthRatio = 1, age = 0) {
  if (kind === 'filmFolder' && healthRatio <= ENEMIES.filmFolder.filmThreshold) {
    return { armor: 0, magicResistance: ENEMIES.filmFolder.filmResistance };
  }
  if (kind === 'foldingChair' && chairBraced(age)) {
    return { armor: ENEMIES.foldingChair.braceArmor, magicResistance: ENEMIES.foldingChair.braceResistance };
  }
  const enemy = ENEMIES[kind];
  return {
    armor: 'armor' in enemy ? enemy.armor : 0,
    magicResistance: 'magicResistance' in enemy ? enemy.magicResistance : 0,
  };
}

export const STUDENT_IDS = Object.keys(STUDENTS) as StudentId[];
export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
export const BASE_STUDENT_IDS: readonly StudentId[] = ['standard', 'honor', 'specialist', 'sleeper', 'snack', 'troublemaker'];
export const UPGRADEABLE_STUDENT_IDS: readonly StudentId[] = [...BASE_STUDENT_IDS, 'athletics', 'art'];
export const SHOP_STUDENT_IDS: readonly StudentId[] = [...UPGRADEABLE_STUDENT_IDS, 'yawnSpreader', 'snackSupplier'];

interface Promotion {
  cost: number;
  options: readonly StudentId[];
}

const PROMOTIONS: Partial<Record<StudentId, Promotion>> = {
  standard: { cost: 155, options: ['athletics', 'art', 'music'] },
  honor: { cost: 205, options: ['ace', 'leader', 'archiveExpert'] },
  specialist: { cost: 225, options: ['artsSpecialist', 'infoSpecialist', 'scienceSpecialist'] },
  sleeper: { cost: 190, options: ['sleepKing', 'yawnSpreader', 'sleepwalker'] },
  snack: { cost: 235, options: ['snackSpender', 'snackSupplier', 'snackCourier'] },
  troublemaker: { cost: 205, options: ['delinquent', 'alleyCaptain', 'prankMaster'] },
};

export function promotionFor(kind: StudentId): Promotion | undefined {
  return PROMOTIONS[kind];
}

export function canRestorePromotion(base: StudentId, kind: StudentId): boolean {
  return (base === 'standard' && kind === 'sleeper')
    || (base === 'honor' && kind === 'snack')
    || Boolean(promotionFor(base)?.options.includes(kind));
}

export function studentUnlocked(kind: StudentId, unlocked: readonly StudentId[]): boolean {
  return STUDENTS[kind].unlock === 0 || unlocked.includes(kind);
}

export function isExam(kind: EnemyId): kind is 'exam' | 'finalExam' {
  return kind === 'exam' || kind === 'finalExam';
}

export function isTextbook(kind: EnemyId): boolean {
  return kind === 'book' || kind === 'bookMath' || kind === 'bookEnglish' || kind === 'bookScience' || kind === 'bookSocial';
}

export function studentTexture(kind: StudentId, level: number): string {
  return level > 1 && UPGRADEABLE_STUDENT_IDS.includes(kind) ? `${kind}-${level}` : kind;
}

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 540;
export const MAX_MORALE = 100;
export const MAX_UNIT_LEVEL = 3;
export interface Point { x: number; y: number }

export interface BattleMap {
  name: string;
  path: readonly Point[];
  positions: readonly Point[];
  width?: number;
  height?: number;
  alternatePaths?: readonly (readonly Point[])[];
  laneNames?: readonly string[];
  detail?: 'relay' | 'presentation' | 'museum' | 'rest-stop' | 'lodging' | 'bus-bay';
}

const MAPS = {
  ...CAMPUS_MAPS,
  ...BRANCH_MAPS,
  ...EVENT_MAPS,
  classroom: {
    name: '교실',
    path: [
      { x: -22, y: 129 }, { x: 228, y: 129 }, { x: 228, y: 371 },
      { x: 506, y: 371 }, { x: 506, y: 147 }, { x: 762, y: 147 },
      { x: 762, y: 418 }, { x: 1024, y: 418 },
    ],
    positions: [
      { x: 112, y: 204 }, { x: 316, y: 201 }, { x: 149, y: 302 },
      { x: 315, y: 304 }, { x: 410, y: 442 }, { x: 422, y: 258 },
      { x: 585, y: 316 }, { x: 585, y: 217 }, { x: 658, y: 73 },
      { x: 674, y: 235 }, { x: 843, y: 220 }, { x: 844, y: 343 }, { x: 898, y: 477 },
    ],
  },
  corridor: {
    name: '학교 복도',
    path: [
      { x: -22, y: 262 }, { x: 177, y: 262 }, { x: 177, y: 112 },
      { x: 394, y: 112 }, { x: 394, y: 374 }, { x: 691, y: 374 },
      { x: 691, y: 170 }, { x: 1024, y: 170 },
    ],
    positions: [
      { x: 86, y: 188 }, { x: 95, y: 337 }, { x: 255, y: 190 },
      { x: 296, y: 56 }, { x: 313, y: 289 }, { x: 472, y: 178 },
      { x: 472, y: 302 }, { x: 503, y: 447 }, { x: 599, y: 295 },
      { x: 623, y: 450 }, { x: 765, y: 246 }, { x: 773, y: 97 },
      { x: 898, y: 99 }, { x: 901, y: 244 },
    ],
  },
} satisfies Record<string, BattleMap>;

export type SpawnGroup = readonly [enemy: EnemyId, count: number, delay: number, lane?: number];
type Wave = { groups: readonly SpawnGroup[]; bonus: number };

export interface CampaignMission {
  title: string;
  map: keyof typeof MAPS;
  startingCoins: number;
  reward: number;
  enemyHealth: number;
  finale?: boolean;
  schoolEvent?: SchoolEventId;
  waves: readonly Wave[];
}

export const LEGACY_MISSIONS: readonly CampaignMission[] = [
  {
    title: '교실 방어전', map: 'classroom', startingCoins: 350, reward: 110, enemyHealth: 1,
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
    title: '마감 임박', map: 'classroom', startingCoins: 535, reward: 150, enemyHealth: 1.12,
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
    title: '중간고사 전쟁', map: 'classroom', startingCoins: 675, reward: 210, enemyHealth: 1.27,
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
  {
    title: '학교의 역습', map: 'corridor', startingCoins: 840, reward: 260, enemyHealth: 1.16,
    waves: [
      { groups: [['book', 10, 0.8], ['teacher', 4, 1.18]], bonus: 75 },
      { groups: [['armored', 2, 2.2], ['intern', 8, 0.85]], bonus: 85 },
      { groups: [['armored', 3, 2.1], ['teacher', 6, 0.95]], bonus: 95 },
      { groups: [['scold', 1, 1.65], ['book', 12, 0.63], ['armored', 3, 1.55]], bonus: 105 },
      { groups: [['armored', 4, 1.55], ['assignment', 6, 0.96], ['scold', 1, 1.2]], bonus: 115 },
      { groups: [['scold', 2, 3.8], ['teacher', 10, 0.65], ['armored', 5, 1.16]], bonus: 125 },
      { groups: [['armored', 4, 1.5], ['scold', 2, 3.7], ['assignment', 8, 0.88]], bonus: 0 },
    ],
  },
  ...CAMPAIGN_EXPANSION,
];

interface ChapterWave extends Wave {
  enemyHealth: number;
  finale?: boolean;
  schoolEvent?: SchoolEventId;
}

export interface Chapter {
  title: string;
  story: string;
  map: keyof typeof MAPS;
  vacation?: boolean;
  startingCoins: number;
  reward: number;
  waves: readonly ChapterWave[];
}

export const LEGACY_CHAPTERS = CAMPAIGN_STEPS.map((step) => {
  const spacing: Readonly<Partial<Record<number, number>>> = 'spawnSpacing' in step ? step.spawnSpacing : {};
  const swaps: Readonly<Partial<Record<number, EnemySwap>>> = 'enemySwaps' in step ? step.enemySwaps : {};
  const waves = step.rounds.flatMap(([missionNumber, periods]) => {
    const mission = LEGACY_MISSIONS[missionNumber - 1];
    return periods.map((period) => ({
      ...mission.waves[period - 1], enemyHealth: mission.enemyHealth, schoolEvent: mission.schoolEvent,
      finale: mission.finale && period === mission.waves.length,
      legacyMission: missionNumber - 1, legacyWave: period - 1,
    }));
  }).map((wave, index) => {
    const factor = spacing[index + 1] ?? 1;
    const health = index >= 8 && 'lateEnemyHealth' in step ? step.lateEnemyHealth : 1;
    const swap = swaps[index + 1];
    let remaining = swap?.[2] ?? 0;
    const groups: SpawnGroup[] = [];
    for (const [kind, count, delay] of wave.groups) {
      const interval = delay * factor;
      const replaced = swap && kind === swap[0] ? Math.min(remaining, count) : 0;
      if (swap && replaced > 0) groups.push([swap[1], replaced, interval]);
      if (count > replaced) groups.push([kind, count - replaced, interval]);
      remaining -= replaced;
    }
    return { ...wave, groups, enemyHealth: wave.enemyHealth * health };
  });
  return {
    title: step.title, story: step.story, map: step.map, waves,
    vacation: 'vacation' in step && step.vacation,
    startingCoins: 'startingCoins' in step ? step.startingCoins : LEGACY_MISSIONS[waves[0].legacyMission].startingCoins,
    reward: LEGACY_MISSIONS[waves[waves.length - 1].legacyMission].reward,
  };
});

export const CHAPTERS: readonly Chapter[] = [...LEGACY_CHAPTERS, ...EXTRA_CHAPTERS];

export type ChapterId = number | BranchId;

export function chapterOf(chapter: ChapterId): Chapter {
  return typeof chapter === 'number' ? CHAPTERS[chapter] : BRANCH_CHAPTERS[chapter];
}

export function mapOfChapter(chapter: ChapterId, wave = 0): BattleMap {
  return MAPS[tripLegAt(chapter, wave)?.map ?? chapterOf(chapter).map];
}

export function mapPaths(map: BattleMap): readonly (readonly Point[])[] {
  return [map.path, ...(map.alternatePaths ?? [])];
}

export function isFinaleBoss(chapter: ChapterId, wave: number, kind: EnemyId): boolean {
  return kind === 'finalExam' && chapterOf(chapter).waves[wave].finale === true;
}

export const art = (id: string) => `${import.meta.env.BASE_URL}art/${id}.webp`;
