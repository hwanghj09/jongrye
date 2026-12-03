import type { Chapter } from '../data';
import { campusMap } from './campaign';
import { TRIP_RULE } from './event-chapters';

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

type BranchChapter = Chapter & {
  requiredClear: number;
  requiredBranch?: 'museum-trip';
  side: 'left' | 'right';
  artChapter: number | string;
  event?: string;
  hint: string;
};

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
  'relay-festival': {
    title: '계주 대혼전', event: '체육대회', map: 'relayTrack', requiredClear: 2, side: 'left', artChapter: 'relay-festival',
    hint: '두 레인 교대 · 뒤쪽 합류',
    story: '윗 레인과 아랫 레인에서 계주 주자가 번갈아 출발합니다. 응원단 북이 가까운 주자를 더 빠르게 몰아붙입니다. 두 레인이 만나는 곳을 지켜 보세요.',
    startingCoins: 730, reward: 145,
    waves: [
      { enemyHealth: 1, bonus: 74, groups: [['relayRunner', 8, .83], ['intern', 4, .88]] },
      { enemyHealth: 1.03, bonus: 83, groups: [['cheerDrum', 2, 1.55], ['relayRunner', 9, .64], ['bookEnglish', 3, .89]] },
      { enemyHealth: 1.07, bonus: 92, groups: [['relayRunner', 6, .68], ['cheerDrum', 2, 1.37], ['bookEnglish', 8, .61]] },
      { enemyHealth: 1.10, bonus: 100, groups: [['bookEnglish', 7, .64], ['cheerDrum', 2, 1.47], ['relayRunner', 11, .61]] },
      { enemyHealth: 1.15, bonus: 0, groups: [['cheerDrum', 2, 1.18], ['relayRunner', 15, .53], ['teacher', 4, .83]] },
    ],
  },
  'presentation-contest': {
    title: '발표 5분 전', event: '교내 대회', map: 'presentationHall', requiredClear: 5, side: 'left', artChapter: 'presentation-contest',
    hint: '발표대·전시대 · 주 진입 예고',
    story: '발표대와 전시대 사이에서 교내 대회가 열립니다. 매 스테이지 시작 전에 더 많은 적이 들어오는 쪽을 확인하세요. 발표 타이머는 분침이 튀기 직전에 속도를 냅니다.',
    startingCoins: 890, reward: 195,
    waves: [
      { enemyHealth: 1, bonus: 84, groups: [['pitchTimer', 7, .91, 0], ['book', 4, .77, 1]] },
      { enemyHealth: 1.04, bonus: 92, groups: [['judge', 2, 1.84, 1], ['pitchTimer', 8, .78, 1], ['intern', 4, .79, 0]] },
      { enemyHealth: 1.08, bonus: 100, groups: [['intern', 5, .75, 1], ['pitchTimer', 10, .65, 0], ['judge', 2, 1.75, 0]] },
      { enemyHealth: 1.12, bonus: 110, groups: [['judge', 3, 1.54, 1], ['pitchTimer', 11, .57, 1], ['bookMath', 5, .8, 0]] },
      { enemyHealth: 1.16, bonus: 0, groups: [['pitchTimer', 9, .57, 0], ['judge', 4, 1.28, 0], ['pitchTimer', 7, .61, 1]] },
    ],
  },
  'museum-trip': {
    title: '박물관 집결 작전', event: '현장체험학습', map: 'museumAtrium', requiredClear: 8, side: 'right', artChapter: 'museum-trip',
    hint: '세 입구 · 중앙 집결지',
    story: '기획 전시관, 체험관, 중앙 계단의 관람조가 흩어졌습니다. 각 입구에 감속을 두거나, 중앙 집결지에서 단단한 전시 카트까지 함께 막아 보세요.',
    startingCoins: 1040, reward: 245,
    waves: [
      { enemyHealth: 1, bonus: 95, groups: [['scatteredGroup', 12, .66], ['exhibitCart', 2, 1.53]] },
      { enemyHealth: 1.04, bonus: 103, groups: [['scatteredGroup', 9, .57], ['exhibitCart', 4, 1.42], ['pencilCase', 3, .82]] },
      { enemyHealth: 1.08, bonus: 111, groups: [['scatteredGroup', 14, .53], ['exhibitCart', 4, 1.37], ['intern', 5, .68]] },
      { enemyHealth: 1.12, bonus: 119, groups: [['exhibitCart', 3, 1.18], ['scatteredGroup', 13, .51], ['filmFolder', 3, 1.09]] },
      { enemyHealth: 1.18, bonus: 0, groups: [['scatteredGroup', 15, .49], ['exhibitCart', 6, 1.18], ['bookEnglish', 7, .60]] },
    ],
  },
  'school-trip': {
    title: '마지막 버스를 지켜라', event: '수학여행', map: 'tripRestStop', requiredClear: 8, requiredBranch: 'museum-trip', side: 'right', artChapter: 'school-trip',
    hint: '휴게소·숙소·버스 집결지 · 2스테이지씩',
    story: `휴게소, 숙소, 버스 집결지를 두 스테이지씩 방어합니다. ${TRIP_RULE} 다음 장소의 학생 배치에 쓸 코인을 남겨 두세요.`,
    startingCoins: 1150, reward: 300,
    waves: [
      { enemyHealth: 1.01, bonus: 95, groups: [['luggageCart', 2, 1.55], ['book', 8, .86], ['intern', 3, .93]] },
      { enemyHealth: 1.06, bonus: 520, groups: [['luggageCart', 3, 1.44], ['bookEnglish', 7, .76], ['intern', 4, .82]] },
      { enemyHealth: 1.05, bonus: 105, groups: [['luggageCart', 2, 1.58], ['pencilCase', 4, .97], ['bookEnglish', 5, .82]] },
      { enemyHealth: 1.10, bonus: 590, groups: [['luggageCart', 4, 1.55], ['scatteredGroup', 10, .69]] },
      { enemyHealth: 1.09, bonus: 117, groups: [['luggageCart', 3, 1.53], ['bookEnglish', 7, .77], ['scatteredGroup', 6, .71]] },
      { enemyHealth: 1.12, bonus: 0, groups: [['luggageCart', 3, 1.41], ['lastBusCountdown', 12, .74], ['scatteredGroup', 5, .78]] },
    ],
  },
} as const satisfies Record<string, BranchChapter>;

export type BranchId = keyof typeof BRANCH_CHAPTERS;
export const BRANCH_IDS = Object.keys(BRANCH_CHAPTERS) as BranchId[];

export function isBranchId(value: unknown): value is BranchId {
  return typeof value === 'string' && Object.hasOwn(BRANCH_CHAPTERS, value);
}

export function branchParent(id: BranchId): number | BranchId {
  const chapter: BranchChapter = BRANCH_CHAPTERS[id];
  return chapter.requiredBranch ?? chapter.requiredClear - 1;
}

export function branchAvailable(id: BranchId, progress: {
  cleared: number;
  branches: Partial<Record<BranchId, { record: unknown }>>;
}): boolean {
  const chapter: BranchChapter = BRANCH_CHAPTERS[id];
  return progress.cleared >= chapter.requiredClear
    && (!chapter.requiredBranch || Boolean(progress.branches[chapter.requiredBranch]?.record));
}

export function branchLabel(id: BranchId): string {
  const chapter: BranchChapter = BRANCH_CHAPTERS[id];
  return chapter.event ? `${chapter.event} · ${chapter.title}` : chapter.title;
}
