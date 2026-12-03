import type { BattleMap, CampaignMission, Chapter, EnemyId, Point, SpawnGroup } from '../data';
import type { SchoolEventId } from './school-events';

type Pair = readonly [number, number];

export type EnemySwap = readonly [from: EnemyId, to: EnemyId, count: number];

export function campusMap(name: string, path: readonly Pair[], positions: readonly Pair[], layout: {
  size?: Pair;
  laneNames?: BattleMap['laneNames'];
  detail?: BattleMap['detail'];
  entries?: readonly { join: number; points: readonly Pair[] }[];
} = {}): BattleMap {
  const points = (pairs: readonly Pair[]): Point[] => pairs.map(([x, y]) => ({ x, y }));
  const mainPath = points(path);
  return {
    name, path: mainPath, positions: points(positions), width: layout.size?.[0], height: layout.size?.[1],
    laneNames: layout.laneNames, detail: layout.detail,
    alternatePaths: layout.entries?.map((entry) => [...points(entry.points), ...mainPath.slice(entry.join)]),
  };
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
    [529, 157], [600, 306], [615, 431], [754, 283], [782, 438], [859, 286], [924, 438], [106, 471],
  ], { entries: [{ join: 2, points: [[48, 562], [48, 384]] }] }),
  lab: campusMap('과학실', [
    [-22, 255], [216, 255], [216, 114], [442, 114], [442, 401], [746, 401], [746, 218], [1024, 218],
  ], [
    [90, 177], [102, 334], [294, 194], [343, 55], [360, 284], [363, 372], [521, 181],
    [518, 309], [519, 477], [668, 322], [671, 476], [828, 310], [831, 142], [933, 299],
  ]),
  examHall: campusMap('시험장', [
    [-22, 145], [190, 145], [190, 405], [478, 405], [478, 133], [778, 133], [778, 353], [988, 353], [988, 497], [1204, 497],
  ], [
    [101, 220], [112, 331], [263, 215], [264, 334], [348, 478], [401, 219], [402, 332],
    [554, 206], [553, 332], [647, 213], [706, 288], [851, 200], [854, 282], [928, 427],
    [111, 521], [568, 70], [711, 65], [1058, 313], [1068, 427], [1083, 566], [1140, 440],
  ], { size: [1180, 620], entries: [
    { join: 2, points: [[-22, 505], [125, 505], [125, 405]] },
    { join: 5, points: [[639, -22], [639, 133]] },
  ] }),
  computerLab: campusMap('컴퓨터실', [
    [-22, 205], [148, 205], [148, 105], [402, 105], [402, 310], [679, 310], [679, 136], [846, 136], [846, 358], [1024, 358],
  ], [
    [74, 276], [226, 177], [299, 55], [324, 229], [332, 371], [474, 176], [480, 379],
    [562, 236], [608, 385], [607, 151], [760, 208], [764, 331], [918, 232], [935, 425],
  ]),
  faculty: campusMap('교무실', [
    [126, 562], [126, 362], [310, 362], [310, 163], [580, 163], [580, 380], [815, 380], [815, 201], [1024, 201],
  ], [
    [52, 428], [201, 430], [174, 290], [240, 225], [383, 302], [383, 93], [453, 238],
    [511, 330], [516, 442], [650, 238], [666, 308], [742, 454], [741, 230], [901, 305],
  ]),
  field: campusMap('운동장', [
    [137, -22], [137, 157], [352, 157], [352, 392], [660, 392], [660, 155], [854, 155], [854, 291], [1030, 291], [1030, 487], [1224, 487],
  ], [
    [65, 73], [210, 79], [220, 228], [277, 314], [426, 213], [425, 322], [429, 463],
    [545, 318], [582, 458], [591, 224], [731, 225], [741, 325], [792, 83], [931, 224],
    [180, 551], [393, 474], [541, 508], [962, 389], [1090, 365], [1096, 555], [1144, 421],
  ], { size: [1200, 620], entries: [{ join: 4, points: [[225, 642], [225, 525], [470, 525], [470, 392]] }] }),
  school: campusMap('학교 전체 배치도', [
    [-22, 250], [140, 250], [140, 96], [354, 96], [354, 330], [538, 330], [538, 451],
    [743, 451], [743, 188], [898, 188], [898, 333], [1024, 333],
  ], [
    [71, 175], [75, 320], [215, 167], [217, 291], [281, 239], [283, 385], [428, 168], [432, 259],
    [463, 405], [610, 259], [610, 372], [660, 508], [673, 174], [820, 268], [826, 401], [963, 260],
  ]),
  broadcastRoom: campusMap('방송실', [
    [-22, 338], [168, 338], [168, 154], [402, 154], [402, 344], [659, 344],
    [659, 205], [826, 205], [826, 404], [1024, 404],
  ], [
    [78, 264], [87, 417], [248, 247], [232, 390], [300, 89], [334, 243], [474, 217], [480, 416],
    [581, 263], [582, 416], [730, 290], [739, 127], [905, 276], [906, 477], [547, 63], [332, 414],
  ], { entries: [{ join: 3, points: [[475, -22], [475, 67], [402, 67]] }] }),
  auditorium: campusMap('강당', [
    [-22, 175], [194, 175], [194, 399], [408, 399], [475, 399], [475, 241], [535, 241],
    [711, 241], [711, 430], [952, 430], [952, 182], [1144, 182],
  ], [
    [89, 101], [105, 256], [272, 242], [272, 333], [132, 451], [267, 476], [344, 330], [462, 474],
    [413, 310], [539, 329], [595, 183], [633, 324], [646, 477], [788, 345], [803, 493], [875, 245],
    [880, 359], [1026, 346], [1036, 106], [1083, 252], [443, 155],
  ], { size: [1120, 620], entries: [
    { join: 3, points: [[350, 642], [350, 515], [408, 515]] },
    { join: 6, points: [[598, -22], [598, 109], [535, 109]] },
  ] }),
  makerRoom: campusMap('발명실', [
    [-22, 169], [218, 169], [218, 384], [456, 384], [456, 183], [712, 183],
    [712, 434], [968, 434], [968, 274], [1184, 274],
  ], [
    [86, 94], [92, 247], [144, 306], [292, 250], [249, 99], [319, 315],
    [356, 435], [218, 451], [376, 277], [529, 293], [525, 111], [620, 109],
    [622, 259], [636, 393], [791, 259], [785, 356], [801, 500], [892, 504],
    [898, 354], [1045, 365], [1039, 204], [1107, 341], [343, 571],
  ], { size: [1160, 620], entries: [
    { join: 3, points: [[296, 642], [296, 506], [456, 506]] },
  ] }),
  rooftopGarden: campusMap('옥상 정원', [
    [-22, 171], [186, 171], [186, 430], [424, 430], [424, 227], [622, 227],
    [685, 227], [685, 455], [955, 455], [955, 237], [1244, 237],
  ], [
    [83, 96], [89, 247], [111, 347], [258, 241], [265, 351], [335, 360],
    [348, 486], [198, 519], [326, 597], [350, 225], [454, 155], [500, 302],
    [520, 70], [648, 70], [608, 303], [607, 426], [763, 288], [763, 386],
    [767, 523], [864, 385], [871, 524], [1032, 392], [1037, 169], [1090, 310], [1157, 167],
  ], { size: [1220, 640], entries: [
    { join: 3, points: [[268, 662], [268, 549], [424, 549]] },
    { join: 5, points: [[571, -22], [571, 112], [622, 112]] },
  ] }),
};

const fullDay = [1, 2, 3, 4, 5, 6, 7] as const;
export type FormationGroup = SpawnGroup;
type StageGroups = Readonly<Partial<Record<number, readonly FormationGroup[]>>>;

// Chapter and stage numbers match the HUD. The optional lane is zero-based.
export const EARLY_WAVE_GROUPS: Readonly<Partial<Record<number, StageGroups>>> = {
  2: {
    2: [['book', 6, 0.62], ['teacher', 4, 1.2], ['book', 6, 0.65], ['teacher', 4, 1.16]],
    6: [
      ['teacher', 6, 0.72], ['assignment', 5, 1.24], ['teacher', 4, 0.9], ['assignment', 5, 1.36], ['teacher', 4, 0.92],
    ],
  },
  3: {
    2: [['armored', 1, 1.8], ['book', 7, 0.8], ['armored', 2, 2.3], ['book', 2, 0.78]],
  },
  4: {
    2: [
      ['teacher', 3, 1.1, 1], ['intern', 4, 0.82, 0], ['teacher', 2, 1.2, 0], ['intern', 4, 0.85, 1], ['intern', 1, 0.85, 0],
    ],
    6: [
      ['assignment', 2, 1.36, 1], ['intern', 4, 0.72, 0], ['assignment', 2, 1.38, 0], ['assignment', 1, 1.38, 1], ['intern', 4, 0.76, 1],
    ],
  },
  5: {
    2: [['filmFolder', 2, 2.05], ['book', 4, 0.74], ['armored', 1, 2], ['book', 5, 0.81]],
    4: [['scold', 1, 2.94], ['assignment', 2, 1.48], ['armored', 3, 2.55], ['assignment', 3, 1.55]],
  },
};

// Keep the source mission and period numbers stable for version 1 saves.
export const CAMPAIGN_STEPS = [
  {
    title: '첫 방어 연습', map: 'classroom',
    story: '첫 종이 울리자 교과서가 몰려온다. 교실에서 학생 배치와 강화를 익히고 세 스테이지를 방어하세요.',
    rounds: [[1, [1, 2, 3]]],
    startingCoins: 400,
  },
  {
    title: '중간고사 전쟁', map: 'corridor',
    story: '교실에서 빠져나간 종이 행렬이 복도에서 거대한 중간고사 시험지로 뭉쳤다. 도서관으로 가는 길을 열어야 한다.',
    rounds: [[3, fullDay], [4, fullDay]],
    startingCoins: 800, spawnSpacing: { 1: 1.29, 2: 1.2, 3: 1.15, 4: 1.29 },
    enemySwaps: { 3: ['assignment', 'intern', 2], 4: ['assignment', 'intern', 2] },
  },
  {
    title: '학교의 역습', map: 'library',
    story: '선생님들이 책더미를 들고 도서관을 막았다. 책장 사이에 자리를 잡아 쏟아지는 과제를 막는다.',
    rounds: [[5, [1, 3, 5, 7]], [6, [2, 4, 7]], [7, [1, 3, 7]], [8, [1, 3, 5, 7]]],
    lateEnemyHealth: 1.16,
    enemySwaps: {
      3: ['book', 'answerStack', 2], 5: ['book', 'pencilCase', 2],
      8: ['book', 'answerStack', 2], 10: ['assignment', 'pencilCase', 3],
    },
  },
  {
    title: '점심시간 소동', map: 'canteen',
    story: '급식실 문이 열리자 과제 더미가 식판 줄에 합류했다. 배식대 사이에 자리를 나누고 줄을 따라 들어오는 적을 막는다.',
    rounds: [[9, [1, 3, 4, 7]], [10, [2, 4, 7]], [11, [1, 3, 7]], [12, [2, 4, 6, 7]]],
    spawnSpacing: { 4: 1.42 },
    lateEnemyHealth: 1.18,
    enemySwaps: {
      3: ['book', 'answerStack', 2], 5: ['book', 'milkCarton', 2],
      9: ['book', 'answerStack', 2], 11: ['teacher', 'milkCarton', 3],
    },
  },
  {
    title: '모의고사 주간', map: 'lab',
    story: '과학실의 실험 보고서에서 모의고사 시험지가 솟아올랐다. 실험대 사이를 지켜 다음 구역으로 가는 단서를 찾는다.',
    rounds: [[13, [1, 2, 4, 7]], [14, [1, 4]], [15, [7]], [16, [1, 7]], [17, [5]], [18, [6]], [19, [5]], [20, [6, 7]]],
    startingCoins: 1_020, spawnSpacing: { 1: 1.47, 4: 1.4 },
    enemySwaps: {
      2: ['armored', 'filmFolder', 2], 5: ['book', 'pencilCase', 3],
      6: ['armored', 'filmFolder', 2], 8: ['intern', 'milkCarton', 2],
    },
  },
  {
    title: '기록되는 모든 순간', map: 'computerLab', vacation: true,
    story: '모의고사가 끝나고 여름방학이 왔다. 새 학기를 준비한 뒤 컴퓨터실에서 다른 학생들과 다시 연락해야 한다.',
    rounds: [[21, [1, 2, 3, 7]], [22, [4, 6]], [23, [2, 7]], [24, [1, 7]], [25, [1, 2, 6]], [26, [6]]],
    lateEnemyHealth: 1.18,
    enemySwaps: {
      5: ['intern', 'chalkEraser', 2], 6: ['assignment', 'gradingStamp', 2],
      7: ['armored', 'filmFolder', 2], 10: ['assignment', 'gradingStamp', 3], 12: ['intern', 'chalkEraser', 2],
    },
  },
  {
    title: '무너진 시간표', map: 'field',
    story: '떨어진 시간표를 따라 여러 적이 운동장으로 몰려왔다. 트랙을 건너는 동안 시험장으로 향하는 길을 지킨다.',
    rounds: [[27, [1, 3]], [28, [1, 7]], [29, [3]], [30, [1, 4, 7]], [31, [6]], [32, [6, 7]], [33, [3]], [34, [5, 7]]],
    startingCoins: 1_370, spawnSpacing: { 1: 1.38, 2: 1.18, 4: 1.71 }, lateEnemyHealth: 1.18,
    enemySwaps: {
      2: ['book', 'answerStack', 2], 4: ['assignment', 'intern', 3], 5: ['intern', 'chalkEraser', 2],
      6: ['teacher', 'rewindStopwatch', 2], 9: ['armored', 'filmFolder', 2],
      10: ['assignment', 'rewindStopwatch', 3], 12: ['intern', 'chalkEraser', 2],
    },
  },
  {
    title: '최후의 종례', map: 'examHall',
    story: '공책에 그려 놓은 모든 방어선이 시험장으로 이어졌다. 마지막 시험지를 막으면 한 학기를 끝내는 종이 울린다.',
    rounds: [[35, [2, 6]], [36, [4, 7]], [37, [5]], [38, [3, 7]], [39, [4, 7]], [40, [1, 3, 5, 6, 7]]],
    startingCoins: 1_410, spawnSpacing: { 2: 1.3, 14: 1.18 }, lateEnemyHealth: 1.16,
    enemySwaps: {
      3: ['book', 'answerStack', 3], 6: ['teacher', 'rewindStopwatch', 3], 7: ['armored', 'filmFolder', 3],
      8: ['intern', 'chalkEraser', 2], 10: ['intern', 'pencilCase', 3], 11: ['assignment', 'milkCarton', 2],
      12: ['intern', 'chalkEraser', 3], 13: ['armored', 'filmFolder', 2],
    },
  },
] as const;

export const EXTRA_CHAPTERS: readonly Chapter[] = [
  {
    title: '꺼지지 않는 방송', map: 'broadcastRoom', startingCoins: 1_420, reward: 880,
    story: '마지막 종이 울린 뒤에도 방송실에서 잡음이 새어 나온다. 테이프와 스피커가 밀려드는 두 입구를 지키고 방송을 끝내자.',
    waves: [
      { enemyHealth: 1.45, bonus: 124, groups: [['tapeReel', 4, 1.45], ['book', 14, 0.58], ['intern', 5, 0.75]] },
      { enemyHealth: 1.50, bonus: 128, groups: [['tapeReel', 8, 1.19], ['teacher', 9, 1.15], ['bookEnglish', 8, 0.68]] },
      { enemyHealth: 1.54, bonus: 135, groups: [['speakerBox', 2, 3.02], ['tapeReel', 7, 1.33], ['assignment', 6, 1.43], ['intern', 8, 0.82]] },
      { enemyHealth: 1.60, bonus: 142, groups: [['speakerBox', 3, 3.33], ['armored', 6, 1.96], ['tapeReel', 12, 1.14], ['teacher', 8, 1.13]] },
      { enemyHealth: 1.52, bonus: 140, groups: [['bookScience', 9, 0.67], ['answerStack', 7, 0.94], ['tapeReel', 6, 0.91]] },
      { enemyHealth: 1.68, bonus: 154, groups: [['speakerBox', 3, 1.58], ['bookScience', 11, 0.58], ['filmFolder', 6, 1.11], ['teacher', 10, 0.67]] },
      { enemyHealth: 1.74, bonus: 162, groups: [['schedule', 2, 2.1], ['tapeReel', 14, 0.54], ['speakerBox', 4, 1.37], ['assignment', 8, 0.86]] },
      { enemyHealth: 1.64, bonus: 155, groups: [['bookSocial', 7, 0.64], ['pencilCase', 3, 0.64], ['chalkEraser', 8, 0.9], ['tapeReel', 8, 0.7]] },
      { enemyHealth: 1.81, bonus: 170, groups: [['speakerBox', 4, 1.6], ['armored', 9, 0.87], ['bookEnglish', 14, 0.42], ['scold', 3, 2.06]] },
      { enemyHealth: 1.88, bonus: 180, groups: [['record', 4, 1.62], ['tapeReel', 15, 0.55], ['filmFolder', 6, 0.76], ['gradingStamp', 3, 0.76], ['speakerBox', 4, 1.28]] },
      { enemyHealth: 1.95, bonus: 190, groups: [['speakerBox', 5, 1.4], ['brash', 4, 1.17], ['assignment', 10, 0.62], ['milkCarton', 3, 0.62], ['bookEnglish', 15, 0.42]] },
      { enemyHealth: 2.02, bonus: 202, groups: [['schedule', 3, 1.7], ['tapeReel', 22, 0.46], ['armored', 7, 0.82], ['speakerBox', 5, 1.3]] },
      { enemyHealth: 1.90, bonus: 196, groups: [['bookMath', 12, 0.55], ['rewindStopwatch', 4, 0.55], ['chalkEraser', 10, 0.71], ['answerStack', 10, 0.7]] },
      { enemyHealth: 2.16, bonus: 0, groups: [['speakerBox', 6, 1.29], ['record', 4, 1.3], ['tapeReel', 24, 0.4], ['armored', 10, 0.71], ['scold', 4, 1.58]] },
    ],
  },
  {
    title: '축제 전날', map: 'auditorium', startingCoins: 1_540, reward: 980,
    story: '방송을 마치고 강당으로 가 보니 축제 장식이 살아 움직인다. 세 입구에서 몰려오는 풍선과 의자를 막아 무대를 지키자.',
    waves: [
      { enemyHealth: 1.54, bonus: 134, groups: [['festivalBalloon', 7, 0.99], ['book', 12, 0.62], ['intern', 7, 0.78]] },
      { enemyHealth: 1.58, bonus: 140, groups: [['festivalBalloon', 13, 0.7], ['teacher', 9, 0.73], ['answerStack', 5, 1.14]] },
      { enemyHealth: 1.64, bonus: 145, groups: [['foldingChair', 3, 2.25], ['festivalBalloon', 10, 0.76], ['bookScience', 10, 0.61]] },
      { enemyHealth: 1.70, bonus: 154, groups: [['foldingChair', 5, 1.58], ['festivalBalloon', 14, 0.53], ['assignment', 8, 0.8]] },
      { enemyHealth: 1.60, bonus: 145, groups: [['bookMath', 12, 0.72], ['festivalBalloon', 12, 0.71], ['filmFolder', 5, 1.15]] },
      { enemyHealth: 1.76, bonus: 164, groups: [['tapeReel', 11, 0.71], ['foldingChair', 6, 1.41], ['festivalBalloon', 14, 0.54], ['speakerBox', 2, 1.84]] },
      { enemyHealth: 1.82, bonus: 172, groups: [['brash', 4, 1.31], ['festivalBalloon', 19, 0.49], ['foldingChair', 7, 1.25], ['bookEnglish', 9, 0.51]] },
      { enemyHealth: 1.72, bonus: 164, groups: [['bookSocial', 9, 0.61], ['milkCarton', 3, 0.61], ['answerStack', 8, 0.77], ['festivalBalloon', 10, 0.67]] },
      { enemyHealth: 1.89, bonus: 183, groups: [['foldingChair', 8, 1.14], ['speakerBox', 3, 1.42], ['festivalBalloon', 21, 0.45], ['assignment', 7, 0.88]] },
      { enemyHealth: 1.95, bonus: 195, groups: [['record', 4, 1.49], ['foldingChair', 8, 1.07], ['chalkEraser', 12, 0.63], ['festivalBalloon', 19, 0.48]] },
      { enemyHealth: 2.03, bonus: 203, groups: [['schedule', 3, 1.68], ['festivalBalloon', 23, 0.43], ['foldingChair', 8, 1.04], ['armored', 5, 0.82], ['pencilCase', 3, 0.82]] },
      { enemyHealth: 2.10, bonus: 215, groups: [['speakerBox', 5, 1.33], ['foldingChair', 9, 1.01], ['tapeReel', 12, 0.45], ['rewindStopwatch', 3, 0.45], ['festivalBalloon', 21, 0.41]] },
      { enemyHealth: 1.97, bonus: 197, groups: [['bookScience', 13, 0.51], ['gradingStamp', 4, 0.51], ['filmFolder', 10, 0.77], ['festivalBalloon', 17, 0.52]] },
      { enemyHealth: 2.25, bonus: 0, groups: [['foldingChair', 12, 0.88], ['speakerBox', 6, 1.07], ['festivalBalloon', 28, 0.38], ['record', 5, 1.28], ['tapeReel', 13, 0.48]] },
    ],
  },
  {
    title: '방과 후 발명실', map: 'makerRoom', startingCoins: 1_640, reward: 1_080,
    story: '강당에서 발견한 설계도를 따라 발명실로 갔다. 뒤로 돌아가는 초시계와 공격에 적응하는 도장이 두 입구에서 몰려온다. 작업대 사이를 지켜 옥상 계단을 열자.',
    waves: [
      { enemyHealth: 1.64, bonus: 142, groups: [['pencilCase', 6, 1.28], ['bookMath', 13, 0.66], ['milkCarton', 6, 0.86]] },
      { enemyHealth: 1.66, bonus: 148, groups: [['gradingStamp', 6, 1.12], ['bookEnglish', 12, 0.69], ['pencilCase', 5, 1.03]] },
      { enemyHealth: 1.72, bonus: 154, groups: [['rewindStopwatch', 5, 1.37], ['teacher', 8, 0.87], ['milkCarton', 8, 0.75]] },
      { enemyHealth: 1.77, bonus: 162, groups: [['speakerBox', 2, 2.83], ['pencilCase', 8, 0.96], ['assignment', 8, 0.9], ['gradingStamp', 5, 1.22]] },
      { enemyHealth: 1.72, bonus: 150, schoolEvent: 'groupProject', groups: [['pencilCase', 7, 0.93], ['gradingStamp', 9, 1.08], ['book', 12, 0.57]] },
      { enemyHealth: 1.85, bonus: 168, groups: [['foldingChair', 5, 1.49], ['bookScience', 13, 0.59], ['rewindStopwatch', 6, 1.03]] },
      { enemyHealth: 1.89, bonus: 174, groups: [['record', 3, 1.81], ['gradingStamp', 8, 0.84], ['milkCarton', 11, 0.64], ['brash', 3, 1.42]] },
      { enemyHealth: 1.82, bonus: 170, groups: [['milkCarton', 10, 0.73], ['answerStack', 11, 0.88], ['bookEnglish', 12, 0.56]] },
      { enemyHealth: 1.99, bonus: 189, schoolEvent: 'popQuiz', groups: [['speakerBox', 4, 1.65], ['filmFolder', 9, 0.88], ['pencilCase', 12, 0.62], ['tapeReel', 10, 0.59]] },
      { enemyHealth: 2.03, bonus: 199, groups: [['record', 4, 1.49], ['foldingChair', 7, 1.13], ['rewindStopwatch', 10, 0.76], ['gradingStamp', 12, 0.66]] },
      { enemyHealth: 2.09, bonus: 208, groups: [['scold', 3, 1.83], ['pencilCase', 12, 0.59], ['bookEnglish', 14, 0.51], ['assignment', 10, 0.77]] },
      { enemyHealth: 2.15, bonus: 218, schoolEvent: 'groupProject', groups: [['gradingStamp', 12, 0.64], ['speakerBox', 5, 1.48], ['pencilCase', 12, 0.55], ['rewindStopwatch', 12, 0.76]] },
      { enemyHealth: 2.05, bonus: 207, groups: [['chalkEraser', 14, 0.66], ['bookScience', 20, 0.51], ['answerStack', 11, 0.72]] },
      { enemyHealth: 2.30, bonus: 0, groups: [['speakerBox', 6, 1.34], ['gradingStamp', 12, 0.61], ['foldingChair', 11, 0.91], ['rewindStopwatch', 14, 0.69], ['record', 5, 1.27]] },
    ],
  },
  {
    title: '옥상에 울리는 종', map: 'rooftopGarden', startingCoins: 1_780, reward: 1_200,
    story: '발명실을 지나 옥상 정원에 올랐다. 세 입구로 몰려오는 종이 행렬 뒤에서 기말고사가 다시 움직인다. 마지막 종이 울릴 때까지 방어선을 지키자.',
    waves: [
      { enemyHealth: 1.71, bonus: 151, groups: [['bookEnglish', 10, 0.79], ['festivalBalloon', 12, 0.88], ['chalkEraser', 7, 0.89]] },
      { enemyHealth: 1.75, bonus: 155, groups: [['rewindStopwatch', 6, 1.28], ['bookSocial', 12, 0.85], ['teacher', 7, 0.78]] },
      { enemyHealth: 1.78, bonus: 164, groups: [['pencilCase', 9, 0.94], ['foldingChair', 4, 1.67], ['festivalBalloon', 12, 0.63]] },
      { enemyHealth: 1.83, bonus: 175, groups: [['scold', 2, 2.26], ['assignment', 10, 0.93], ['gradingStamp', 8, 0.93], ['festivalBalloon', 8, 0.66]] },
      { enemyHealth: 1.78, bonus: 168, schoolEvent: 'groupProject', groups: [['milkCarton', 10, 0.78], ['bookMath', 14, 0.58], ['tapeReel', 9, 0.74]] },
      { enemyHealth: 1.94, bonus: 184, groups: [['speakerBox', 4, 1.73], ['record', 3, 1.62], ['rewindStopwatch', 7, 0.87], ['bookMath', 14, 0.52]] },
      { enemyHealth: 2, bonus: 192, schoolEvent: 'sportsDay', groups: [['schedule', 2, 1.92], ['tapeReel', 15, 0.55], ['festivalBalloon', 15, 0.54], ['teacher', 9, 0.62]] },
      { enemyHealth: 1.92, bonus: 185, groups: [['bookSocial', 14, 0.61], ['answerStack', 11, 0.76], ['milkCarton', 12, 0.7]] },
      { enemyHealth: 2.09, bonus: 207, groups: [['gradingStamp', 13, 0.67], ['foldingChair', 8, 1.09], ['speakerBox', 5, 1.39], ['festivalBalloon', 14, 0.51]] },
      { enemyHealth: 2.15, bonus: 216, schoolEvent: 'examSeason', groups: [['record', 5, 1.44], ['filmFolder', 10, 0.73], ['answerStack', 15, 0.69], ['assignment', 9, 0.79]] },
      { enemyHealth: 2.22, bonus: 224, groups: [['brash', 5, 1.32], ['pencilCase', 16, 0.58], ['milkCarton', 12, 0.55], ['teacher', 14, 0.53]] },
      { enemyHealth: 2.27, bonus: 233, groups: [['schedule', 3, 1.6], ['tapeReel', 20, 0.47], ['rewindStopwatch', 11, 0.71], ['foldingChair', 8, 0.94]] },
      { enemyHealth: 2.18, bonus: 223, groups: [['pencilCase', 12, 0.61], ['chalkEraser', 13, 0.62], ['answerStack', 10, 0.75], ['armored', 7, 0.94]] },
      { enemyHealth: 2.36, bonus: 0, finale: true, groups: [['finalExam', 1, 1.42], ['gradingStamp', 6, 1.04], ['speakerBox', 4, 1.65], ['rewindStopwatch', 9, 0.82], ['festivalBalloon', 18, 0.57], ['record', 4, 1.36]] },
    ],
  },
];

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
  stacks: [['book', 14, 0.57], ['armored', 4, 1.45]],
  pursuit: [['teacher', 11, 0.57], ['assignment', 8, 0.79]],
  staff: [['scold', 2, 3.1], ['armored', 4, 1.6], ['intern', 8, 0.61]],
  lastBell: [['finalExam', 1, 1.2], ['assignment', 9, 0.92], ['scold', 2, 3.6], ['armored', 4, 1.62]],
  subjects: [['book', 4, 0.72], ['bookMath', 3, 0.72], ['bookEnglish', 2, 0.72], ['bookScience', 2, 0.72], ['bookSocial', 1, 0.72], ['intern', 5, 0.9]],
  mathIntro: [['book', 7, 0.72], ['bookMath', 5, 0.72], ['intern', 5, 0.9]],
  bookRush: [['teacher', 7, 0.75], ['bookEnglish', 5, 0.62], ['book', 4, 0.62]],
  bookDefense: [['bookMath', 5, 0.57], ['bookScience', 5, 0.57], ['bookSocial', 4, 0.57], ['armored', 4, 1.45]],
  briefing: [['brash', 1, 0.75], ['intern', 8, 0.75], ['teacher', 5, 0.98]],
  supportRush: [['record', 1, 0.57], ['teacher', 10, 0.57], ['assignment', 8, 0.79]],
  timetable: [['schedule', 1, 1.12], ['assignment', 4, 1.12], ['intern', 8, 0.66]],
  deadlineCrowd: [['assignment', 8, 0.95], ['intern', 7, 0.66], ['scold', 1, 1.7]],
  deadlineRush: [['assignment', 10, 0.79], ['teacher', 7, 0.57], ['bookEnglish', 2, 0.62]],
  trackStart: [['teacher', 7, 0.75], ['bookEnglish', 9, 0.62]],
  trackHush: [['scold', 1, 1.7], ['teacher', 7, 0.75], ['bookEnglish', 8, 0.62]],
  trackFinal: [['teacher', 7, 0.64], ['bookEnglish', 7, 0.58]],
  visitors: [['teacher', 7, 0.8], ['intern', 7, 0.65], ['armored', 4, 1.45]],
  openLecture: [['scold', 1, 1.7], ['teacher', 8, 0.7], ['intern', 6, 0.66]],
} satisfies Record<string, readonly SpawnGroup[]>;

type Formation = keyof typeof formations;
type Plan = readonly [Formation, Formation, Formation, Formation, Formation, Formation, Formation];
type Mission = readonly [title: string, map: keyof typeof CAMPUS_MAPS, coins: number, health: number, plan: Plan, schoolEvent?: SchoolEventId];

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
  ['모의 기말고사', 'examHall', 1_140, 1.32, ['lecture', 'escort', 'deadline', 'hush', 'paired', 'siege', 'final']],

  ['컴퓨터실 접속', 'computerLab', 1_170, 1.30, ['mathIntro', 'bookRush', 'bookDefense', 'deadline', 'hush', 'escort', 'paired']],
  ['파일 제출 마감', 'computerLab', 1_190, 1.32, ['lecture', 'deadline', 'rush', 'deadlineCrowd', 'bookDefense', 'deadlineRush', 'escort'], 'deadline'],
  ['서버실 경보', 'computerLab', 1_210, 1.34, ['sprint', 'stacks', 'deadline', 'hush', 'pursuit', 'staff', 'paired'], 'groupProject'],
  ['백업 완료', 'computerLab', 1_230, 1.35, ['reading', 'escort', 'rush', 'paired', 'stacks', 'staff', 'siege'], 'popQuiz'],
  ['교무실 뒷문', 'faculty', 1_220, 1.34, ['briefing', 'visitors', 'deadline', 'hush', 'escort', 'openLecture', 'staff'], 'openClass'],
  ['흩어진 출석부', 'faculty', 1_240, 1.36, ['subjects', 'hush', 'escort', 'stacks', 'paired', 'supportRush', 'siege']],
  ['떨어진 시간표', 'faculty', 1_260, 1.37, ['timetable', 'rush', 'hush', 'bookDefense', 'staff', 'supportRush', 'paired']],
  ['교무실 비상 통로', 'faculty', 1_280, 1.39, ['briefing', 'escort', 'supportRush', 'paired', 'stacks', 'staff', 'siege'], 'seatSwap'],

  ['운동장 북문', 'field', 1_260, 1.37, ['reading', 'sprint', 'deadline', 'rush', 'escort', 'pursuit', 'paired']],
  ['운동장 이어달리기', 'field', 1_280, 1.39, ['trackStart', 'deadline', 'pursuit', 'trackHush', 'rush', 'escort', 'trackFinal'], 'sportsDay'],
  ['트랙 안쪽 방어선', 'field', 1_300, 1.40, ['lecture', 'stacks', 'rush', 'pursuit', 'paired', 'staff', 'siege']],
  ['운동장 마지막 바퀴', 'field', 1_325, 1.42, ['sprint', 'rush', 'escort', 'pursuit', 'staff', 'siege', 'mock']],
  ['본관으로 가는 길', 'school', 1_320, 1.41, ['briefing', 'bookDefense', 'timetable', 'pursuit', 'hush', 'paired', 'staff']],
  ['교내 연결 통로', 'school', 1_340, 1.42, ['subjects', 'escort', 'rush', 'stacks', 'paired', 'supportRush', 'siege']],
  ['학생 연합 집결', 'school', 1_360, 1.43, ['sprint', 'hush', 'escort', 'pursuit', 'stacks', 'staff', 'paired']],
  ['시험장 진입로', 'school', 1_380, 1.44, ['lecture', 'pursuit', 'paired', 'stacks', 'staff', 'siege', 'mock']],
  ['기말고사 입실', 'examHall', 1_360, 1.43, ['reading', 'deadline', 'stacks', 'hush', 'pursuit', 'staff', 'escort']],
  ['시험지 배부', 'examHall', 1_390, 1.44, ['lecture', 'hush', 'pursuit', 'paired', 'stacks', 'staff', 'siege'], 'nightStudy'],
  ['종례 직전', 'examHall', 1_420, 1.46, ['sprint', 'escort', 'staff', 'deadline', 'pursuit', 'siege', 'mock'], 'examSeason'],
  ['최후의 종례', 'examHall', 1_460, 1.48, ['lecture', 'stacks', 'deadline', 'pursuit', 'staff', 'siege', 'lastBell']],
];

export const CAMPAIGN_EXPANSION: readonly CampaignMission[] = missions.map(([title, map, startingCoins, enemyHealth, plan, schoolEvent], stage) => ({
  title, map, startingCoins, enemyHealth, schoolEvent,
  finale: plan[6] === 'lastBell',
  reward: 280 + 15 * stage,
  waves: plan.map((formation, wave) => ({
    groups: formations[formation],
    bonus: wave === plan.length - 1 ? 0 : 90 + 10 * wave + 2 * stage,
  })),
}));
