import type { BattleMap, Point, SpawnGroup, Stage } from '../data';

type Pair = readonly [number, number];

function campusMap(name: string, path: readonly Pair[], positions: readonly Pair[]): BattleMap {
  const points = (pairs: readonly Pair[]): Point[] => pairs.map(([x, y]) => ({ x, y }));
  return { name, path: points(path), positions: points(positions) };
}

export const CAMPUS_MAPS = {
  library: campusMap('도서관', [
    [-22, 353], [205, 353], [205, 139], [485, 139], [485, 366], [760, 366], [760, 174], [1024, 174],
  ], [
    [105, 281], [112, 429], [282, 280], [285, 204], [351, 66], [409, 252], [558, 206],
    [556, 289], [554, 437], [680, 294], [685, 440], [832, 269], [835, 99], [915, 251],
  ]),
  canteen: campusMap('급식실', [
    [-22, 150], [168, 150], [168, 384], [450, 384], [450, 231], [684, 231], [684, 362], [1024, 362],
  ], [
    [89, 226], [90, 335], [254, 311], [237, 197], [353, 318], [372, 455], [524, 309],
    [529, 157], [600, 306], [615, 431], [754, 283], [782, 438], [859, 286], [924, 438],
  ]),
  lab: campusMap('과학실', [
    [-22, 255], [216, 255], [216, 114], [442, 114], [442, 401], [746, 401], [746, 218], [1024, 218],
  ], [
    [90, 177], [102, 334], [294, 194], [343, 55], [360, 284], [363, 372], [521, 181],
    [518, 309], [519, 477], [668, 322], [671, 476], [828, 310], [831, 142], [933, 299],
  ]),
  examHall: campusMap('시험장', [
    [-22, 145], [190, 145], [190, 405], [478, 405], [478, 133], [778, 133], [778, 353], [1024, 353],
  ], [
    [101, 220], [112, 331], [263, 215], [264, 334], [348, 478], [401, 219], [402, 332],
    [554, 206], [553, 332], [647, 213], [671, 288], [851, 200], [854, 282], [928, 427],
  ]),
};

const formations = {
  reading: [['book', 12, 0.72], ['intern', 5, 0.9]],
  lecture: [['intern', 9, 0.75], ['teacher', 5, 0.98]],
  sprint: [['teacher', 7, 0.75], ['book', 9, 0.62]],
  deadline: [['assignment', 5, 1.12], ['intern', 8, 0.66]],
  armor: [['armored', 3, 1.9], ['book', 9, 0.65]],
  escort: [['armored', 3, 1.65], ['teacher', 7, 0.88]],
  hush: [['scold', 1, 1.7], ['intern', 8, 0.68], ['book', 7, 0.64]],
  paired: [['scold', 1, 2.1], ['armored', 3, 1.72], ['assignment', 5, 1.02]],
  rush: [['teacher', 9, 0.68], ['assignment', 6, 0.9]],
  siege: [['armored', 4, 1.5], ['scold', 2, 3.7], ['assignment', 7, 0.94]],
  mock: [['exam', 1, 0.8], ['assignment', 7, 1.05], ['teacher', 7, 0.64]],
  final: [['finalExam', 1, 1.2], ['assignment', 7, 1.0], ['armored', 3, 1.72]],
} satisfies Record<string, readonly SpawnGroup[]>;

type Formation = keyof typeof formations;
type Plan = readonly [Formation, Formation, Formation, Formation, Formation, Formation, Formation];
type Mission = readonly [title: string, map: keyof typeof CAMPUS_MAPS, coins: number, health: number, plan: Plan];

const missions: readonly Mission[] = [
  ['도서관 입구', 'library', 850, 1.13, ['reading', 'lecture', 'armor', 'deadline', 'sprint', 'hush', 'paired']],
  ['대출 반납일', 'library', 875, 1.16, ['lecture', 'reading', 'deadline', 'armor', 'hush', 'rush', 'escort']],
  ['열람실 소동', 'library', 900, 1.19, ['reading', 'sprint', 'hush', 'escort', 'deadline', 'paired', 'rush']],
  ['도서관 봉쇄', 'library', 925, 1.21, ['lecture', 'armor', 'sprint', 'hush', 'paired', 'rush', 'siege']],

  ['급식 줄', 'canteen', 890, 1.16, ['reading', 'deadline', 'lecture', 'sprint', 'armor', 'rush', 'paired']],
  ['식판 행진', 'canteen', 925, 1.20, ['lecture', 'reading', 'escort', 'deadline', 'hush', 'paired', 'rush']],
  ['점심시간 소동', 'canteen', 960, 1.23, ['sprint', 'lecture', 'hush', 'armor', 'rush', 'escort', 'siege']],
  ['급식실 총공세', 'canteen', 995, 1.25, ['reading', 'rush', 'escort', 'paired', 'hush', 'siege', 'paired']],

  ['과학실 개방', 'lab', 940, 1.20, ['lecture', 'armor', 'deadline', 'sprint', 'escort', 'hush', 'paired']],
  ['실험 보고서', 'lab', 975, 1.24, ['reading', 'deadline', 'rush', 'paired', 'escort', 'hush', 'siege']],
  ['실험대 방어전', 'lab', 1_010, 1.27, ['sprint', 'armor', 'lecture', 'hush', 'paired', 'rush', 'siege']],
  ['모의고사', 'lab', 1_045, 1.29, ['lecture', 'escort', 'hush', 'rush', 'paired', 'siege', 'mock']],

  ['시험장 입구', 'examHall', 1_010, 1.24, ['reading', 'sprint', 'escort', 'deadline', 'hush', 'rush', 'paired']],
  ['마지막 자습', 'examHall', 1_045, 1.27, ['lecture', 'deadline', 'armor', 'hush', 'escort', 'paired', 'mock']],
  ['시험 전날', 'examHall', 1_080, 1.30, ['sprint', 'hush', 'escort', 'rush', 'paired', 'siege', 'mock']],
  ['최후의 종례', 'examHall', 1_140, 1.32, ['lecture', 'escort', 'deadline', 'hush', 'paired', 'siege', 'final']],
];

export const CAMPAIGN_EXPANSION: readonly Stage[] = missions.map(([title, map, startingCoins, enemyHealth, plan], stage) => ({
  title, map, startingCoins, enemyHealth,
  reward: 280 + 15 * stage,
  waves: plan.map((formation, wave) => ({
    groups: formations[formation],
    bonus: wave === plan.length - 1 ? 0 : 90 + 10 * wave + 2 * stage,
  })),
}));
