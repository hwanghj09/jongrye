import type { Chapter } from '../data';
import { campusMap } from './campaign';

const gymStorage = campusMap('체육창고', [
  [-22, 230], [101, 230], [165, 230], [165, 113], [453, 113], [453, 230], [604, 230], [604, 359], [862, 359],
], [
  [60, 161], [58, 303], [224, 162], [230, 279], [322, 63], [328, 399], [389, 187],
  [389, 268], [507, 165], [526, 293], [660, 287], [713, 414], [781, 290],
], { size: [840, 465] });

// The two entrances share the approach, split around the storage racks, then merge again.
gymStorage.alternatePaths = [[
  { x: -22, y: 370 }, { x: 101, y: 370 }, ...gymStorage.path.slice(1, 3),
  { x: 165, y: 338 }, { x: 453, y: 338 }, ...gymStorage.path.slice(5),
]];

export const BRANCH_MAPS = {
  libraryReturn: campusMap('반납 도서실', [
    [-22, 114], [170, 114], [170, 344], [370, 344], [370, 138], [574, 138], [574, 324], [842, 324],
  ], [
    [72, 180], [92, 274], [240, 200], [242, 270], [286, 398], [299, 96], [443, 215],
    [443, 65], [511, 262], [631, 210], [648, 392], [729, 252], [770, 393],
  ], { size: [820, 470] }),
  gymStorage,
  nightStudyRoom: campusMap('자율학습실', [
    [-22, 124], [164, 124], [164, 314], [316, 314], [422, 314], [422, 174], [563, 174], [667, 174], [667, 354], [942, 354],
  ], [
    [75, 192], [85, 276], [230, 199], [235, 379], [365, 232], [361, 454], [484, 233], [493, 101],
    [518, 296], [605, 238], [593, 417], [724, 275], [803, 421], [857, 286], [724, 108],
  ], { size: [920, 495], entries: [
    { join: 3, points: [[91, 517], [91, 398], [316, 398]] },
    { join: 6, points: [[563, -22]] },
  ] }),
};

type BranchChapter = Chapter & { requiredClear: number; side: 'left' | 'right'; artChapter: number; hint: string };

export const BRANCH_CHAPTERS = {
  'library-return': {
    title: '도서관 반납 전쟁', map: 'libraryReturn', requiredClear: 3, side: 'right', artChapter: 3,
    hint: '좁은 책장 길 · 교과서 무리',
    story: '반납함의 뚜껑이 열리자 교과서가 책장 사이로 쏟아진다. 책장 모서리에서 모범생의 연필이나 범위 공격으로 무리를 막아 보세요.',
    startingCoins: 720, reward: 150,
    waves: [
      { enemyHealth: 1.10, bonus: 72, groups: [['book', 11, 0.78], ['intern', 4, 0.95]] },
      { enemyHealth: 1.14, bonus: 82, groups: [['book', 7, 0.60], ['answerStack', 3, 1.10], ['book', 5, 0.67]] },
      { enemyHealth: 1.18, bonus: 92, groups: [['pencilCase', 3, 1.10], ['book', 10, 0.58], ['intern', 5, 0.78]] },
      { enemyHealth: 1.22, bonus: 102, groups: [['book', 14, 0.48], ['teacher', 4, 0.86], ['answerStack', 3, 0.90]] },
      { enemyHealth: 1.28, bonus: 0, groups: [['answerStack', 5, 0.85], ['book', 15, 0.52], ['intern', 6, 0.66]] },
    ],
  },
  'gym-storage': {
    title: '체육창고 대소동', map: 'gymStorage', requiredClear: 6, side: 'left', artChapter: 7,
    hint: '갈라지는 통로 · 빠른 적',
    story: '체육창고의 공 바구니가 넘어지자 과제지가 두 통로로 흩어진다. 감속이나 빵 전사로 시간을 벌거나, 두 길이 다시 만나는 곳에 화력을 모아 보세요.',
    startingCoins: 900, reward: 200,
    waves: [
      { enemyHealth: 1.08, bonus: 84, groups: [['intern', 6, 0.88], ['teacher', 2, 1.25], ['bookEnglish', 5, 0.70]] },
      { enemyHealth: 1.12, bonus: 94, groups: [['bookEnglish', 9, 0.70], ['assignment', 2, 1.65], ['intern', 4, 0.90]] },
      { enemyHealth: 1.17, bonus: 104, groups: [['teacher', 5, 0.86], ['assignment', 3, 1.55], ['intern', 7, 0.71]] },
      { enemyHealth: 1.22, bonus: 114, groups: [['armored', 1, 2.3], ['bookEnglish', 10, 0.63], ['assignment', 3, 1.46]] },
      { enemyHealth: 1.25, bonus: 0, groups: [['teacher', 6, 0.82], ['assignment', 4, 1.45], ['bookEnglish', 11, 0.60]] },
    ],
  },
  'night-study': {
    title: '야간 자율학습', map: 'nightStudyRoom', requiredClear: 9, side: 'right', artChapter: 6,
    hint: '세 입구 · 장거리 방어',
    story: '불 꺼진 복도의 세 입구에서 낙서들이 조용히 다가온다. 먼 입구까지 닿는 학생을 배치하거나, 합류하는 책상 사이를 여러 학생으로 지켜 보세요.',
    startingCoins: 1040, reward: 250,
    waves: [
      { enemyHealth: 1.08, bonus: 98, schoolEvent: 'nightStudy', groups: [['book', 7, 0.86], ['bookScience', 4, 1.02], ['intern', 4, 0.95]] },
      { enemyHealth: 1.13, bonus: 108, groups: [['teacher', 3, 1.22], ['rewindStopwatch', 2, 1.55], ['bookEnglish', 6, 0.86], ['intern', 4, 0.92]] },
      { enemyHealth: 1.17, bonus: 118, schoolEvent: 'nightStudy', groups: [['speakerBox', 1, 2.4], ['bookScience', 8, 0.82], ['assignment', 3, 1.55]] },
      { enemyHealth: 1.19, bonus: 128, groups: [['tapeReel', 5, 1.08], ['bookMath', 4, 0.86], ['record', 1, 1.9], ['book', 8, 0.64]] },
      { enemyHealth: 1.23, bonus: 0, groups: [['speakerBox', 1, 2.3], ['tapeReel', 5, 0.94], ['bookEnglish', 7, 0.78], ['assignment', 3, 1.55]] },
    ],
  },
} as const satisfies Record<string, BranchChapter>;

export type BranchId = keyof typeof BRANCH_CHAPTERS;
export const BRANCH_IDS = Object.keys(BRANCH_CHAPTERS) as BranchId[];

export function isBranchId(value: unknown): value is BranchId {
  return typeof value === 'string' && Object.hasOwn(BRANCH_CHAPTERS, value);
}
