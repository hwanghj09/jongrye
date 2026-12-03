import Phaser from 'phaser';
import {
  art, chairBraced, chapterOf, ENEMIES, ENEMY_IDS, enemyDefense, isExam, mapOfChapter, mapPaths, MAP_WIDTH, MAX_UNIT_LEVEL, UPGRADEABLE_STUDENT_IDS,
  STUDENT_IDS, STUDENTS, studentTexture, tapeMotion, pitchTimerMotion, type BattleMap, type ChapterId, type Point,
} from '../data';
import { ASSIGNMENT_URGENT_AGE, breadGuardPoint, breadGuardStats, MIDTERM_AURA, pointOnPath, remainingLatches, routePoint, stepBattle, studentKind, SYNERGIES, synergyLinks, type Battle, type BattleEvent, type Enemy, type Student } from './battle';
import {
  animateEnemy, animateStudent, createAllyToken, createEnemyToken, drawBattleEffect, groundY,
  type ActiveEffect, type EnemyAction, type EnemyToken, type MotionFrame, type StudentShot,
} from './animation';
import { BattleCamera } from './camera';
import { boardLayout, orientPoint, type BoardLayout } from './layout';
import { SNACK_SKILLS } from './snack-skills';

interface BattleView {
  active(): boolean;
  tutorialActive(): boolean;
  speed(): number;
  reducedMotion(): boolean;
  layout(layout: BoardLayout): void;
  ready(): void;
  events(events: BattleEvent[]): void;
  inspectEnemy(id: number | null): boolean;
  selectedEnemy(): number | null;
}

const blue = 0x2d4892;
const graphite = 0x484947;

function edge(path: readonly Point[], side: 1 | -1): Point[] {
  return path.map((point, index) => {
    const a = path[index - 1];
    const b = path[index + 1];
    const offset = (from: Point, to: Point) => ({
      x: 28 * side * Math.sign(from.y - to.y),
      y: 28 * side * Math.sign(to.x - from.x),
    });
    const left = a ? offset(a, point) : { x: 0, y: 0 };
    const right = b ? offset(point, b) : { x: 0, y: 0 };
    if (left.x === right.x && left.y === right.y) return { x: point.x + left.x, y: point.y + left.y };
    return { x: point.x + left.x + right.x, y: point.y + left.y + right.y };
  });
}

function drawRoute(canvas: Phaser.GameObjects.Graphics, path: readonly Point[], chapter: ChapterId, lane: number, startDistance: number, wave: number) {
  const random = new Phaser.Math.RandomDataGenerator([`${chapterOf(chapter).map}-${lane}`]);
  const a = edge(path, 1);
  const b = edge(path, -1);
  canvas.fillStyle(0xe1dfd5, 0.61).fillPoints([...a, ...b.slice().reverse()], true);
  for (const bank of [a, b]) {
    const side = bank === a ? 1 : -1;
    const hand: Point[] = [bank[0]];
    for (let i = 1; i < bank.length; i++) {
      const previous = bank[i - 1];
      const next = bank[i];
      const dx = next.x - previous.x;
      const dy = next.y - previous.y;
      const distance = Math.hypot(dx, dy);
      for (let step = 8; step < distance; step += random.realInRange(7, 12.5)) {
        const x = previous.x + dx / distance * step;
        const y = previous.y + dy / distance * step;
        const shake = random.realInRange(-1.4, 1.4);
        hand.push({ x: x + shake * dy / distance, y: y + shake * dx / distance });
        const length = random.realInRange(3, 9) * side;
        canvas.lineStyle(random.realInRange(0.55, 1.15), graphite, random.realInRange(0.27, 0.55));
        canvas.lineBetween(x, y, x + dy / distance * length + dx / distance * 2, y - dx / distance * length + dy / distance * 2);
      }
      hand.push(next);
    }
    canvas.lineStyle(1.3, graphite, 0.69).strokePoints(hand);
  }

  const length = path.slice(1).reduce((total, point, index) => total + Math.hypot(point.x - path[index].x, point.y - path[index].y), 0);
  for (let distance = 91; distance < length - 32; distance += 218) {
    const p = pointOnPath(chapter, startDistance + distance, lane, wave);
    const next = pointOnPath(chapter, startDistance + distance + 12, lane, wave);
    const x = (next.x - p.x) / 12;
    const y = (next.y - p.y) / 12;
    canvas.lineStyle(1.8, 0x8e3e40, 0.31);
    canvas.strokePoints([
      { x: p.x - 5 * x + 5 * y, y: p.y - 5 * y - 5 * x },
      { x: p.x + 4 * x, y: p.y + 4 * y },
      { x: p.x - 5 * x - 5 * y, y: p.y - 5 * y + 5 * x },
    ]);
  }
}

function drawNotebook(canvas: Phaser.GameObjects.Graphics, chapter: ChapterId, wave: number) {
  const battlefield = mapOfChapter(chapter, wave);
  const drawn = new Map<Point, Set<Point>>();
  for (const [lane, path] of mapPaths(battlefield).entries()) {
    let start = 0;
    let startDistance = 0;
    let distance = 0;
    // Shared stretches are drawn once, even when a lane splits off again further along.
    for (let index = 1; index < path.length; index++) {
      const from = path[index - 1];
      const to = path[index];
      const ends = drawn.get(from) ?? new Set<Point>();
      const shared = ends.has(to);
      if (shared && index - 1 > start) drawRoute(canvas, path.slice(start, index), chapter, lane, startDistance, wave);
      distance += Math.hypot(to.x - from.x, to.y - from.y);
      if (shared) {
        start = index;
        startDistance = distance;
      } else {
        ends.add(to);
        drawn.set(from, ends);
      }
    }
    if (start < path.length - 1) drawRoute(canvas, path.slice(start), chapter, lane, startDistance, wave);
  }
  const map = chapterOf(chapter).map;
  if (battlefield.detail) drawEventLandmarks(canvas, battlefield.detail);
  else switch (map) {
    case 'libraryReturn':
      drawShelves(canvas, 41, 37, 5);
      drawShelves(canvas, 231, 305, 2);
      drawShelves(canvas, 412, 349, 3);
      drawShelves(canvas, 617, 76, 3);
      break;
    case 'gymStorage':
      drawLockers(canvas, 224, 203, 3);
      drawLockers(canvas, 561, 65, 4);
      for (const [x, y] of [[272, 285], [299, 284], [324, 291]]) {
        canvas.lineStyle(1.1, 0xa15a39, .62).strokeCircle(x, y, 9).lineBetween(x - 7, y + 4, x + 7, y - 5);
      }
      break;
    case 'nightStudyRoom':
      drawDesks(canvas, [[111, 56], [279, 57], [376, 97], [703, 45], [802, 61], [808, 163], [750, 212], [462, 416], [220, 455]]);
      break;
    case 'corridor':
      drawLockers(canvas, 490, 27, 9);
      drawLockers(canvas, 43, 453, 7);
      break;
    case 'library':
      drawShelves(canvas, 505, 35, 7);
      drawShelves(canvas, 58, 474, 8);
      break;
    case 'canteen':
      drawDesks(canvas, [[350, 62], [510, 64], [670, 63], [828, 62], [98, 468], [232, 471], [496, 475]], true);
      break;
    case 'lab':
      for (const [x, y] of [[70, 64], [502, 63], [736, 65], [95, 439]]) {
        canvas.lineStyle(1.1, blue, 0.43).strokeRect(x, y, 92, 29);
        canvas.strokePoints([
          { x: x + 16, y: y + 6 }, { x: x + 25, y: y + 6 }, { x: x + 24, y: y + 12 },
          { x: x + 31, y: y + 23 }, { x: x + 11, y: y + 23 }, { x: x + 17, y: y + 12 },
        ], true);
        canvas.lineBetween(x + 14, y + 19, x + 28, y + 19);
        canvas.strokeCircle(x + 65, y + 15, 8);
      }
      break;
    case 'examHall':
      drawDesks(canvas, [[100, 59], [195, 60], [290, 61], [397, 59], [530, 56], [627, 58],
        [885, 170], [892, 235], [101, 454], [207, 473], [882, 477]]);
      break;
    case 'computerLab':
      canvas.lineStyle(1.2, blue, 0.42);
      for (const [x, y] of [[46, 61], [194, 389], [504, 54], [703, 461], [891, 50]]) {
        canvas.strokeRect(x, y, 74, 33).strokeRect(x + 7, y + 5, 60, 20);
        canvas.lineBetween(x + 37, y + 33, x + 37, y + 43).lineBetween(x + 23, y + 43, x + 51, y + 43);
        canvas.strokeRect(x + 8, y + 49, 48, 12);
        for (let key = 0; key < 6; key++) canvas.lineBetween(x + 12 + 7 * key, y + 53, x + 12 + 7 * key, y + 57);
      }
      break;
    case 'faculty':
      drawLockers(canvas, 453, 43, 6);
      drawDesks(canvas, [[85, 174], [199, 84], [465, 470], [654, 83], [746, 97], [917, 440]]);
      break;
    case 'field':
      canvas.lineStyle(1.3, 0x526c63, 0.36);
      for (let lane = 0; lane < 3; lane++) {
        canvas.strokeRoundedRect(379 + lane * 8, 183 + lane * 8, 254 - lane * 16, 185 - lane * 16, 42);
      }
      canvas.strokeRect(434, 226, 144, 99).strokeCircle(506, 275, 17);
      canvas.lineBetween(506, 226, 506, 325);
      canvas.strokeRect(434, 256, 15, 38).strokeRect(563, 256, 15, 38);
      break;
    case 'school':
      canvas.lineStyle(1.25, blue, 0.4);
      for (const [x, y, width, height] of [[180, 192, 108, 72], [408, 57, 155, 80], [574, 302, 132, 95], [785, 80, 152, 59]]) {
        canvas.strokeRect(x, y, width, height);
        canvas.lineBetween(x + 9, y + 22, x + width - 9, y + 22);
        for (let rooms = 1; rooms <= 3; rooms++) {
          const wall = x + width * rooms / 4;
          canvas.lineBetween(wall, y + 22, wall, y + height);
        }
      }
      break;
    case 'broadcastRoom':
      canvas.lineStyle(1.3, blue, 0.42).strokeRoundedRect(49, 46, 154, 71, 8);
      for (let channel = 0; channel < 6; channel++) {
        const x = 68 + channel * 23;
        const y = 72 + channel % 3 * 8;
        canvas.lineBetween(x, 62, x, 100).strokeRect(x - 5, y, 10, 5);
      }
      for (const [x, y] of [[715, 394], [912, 70]]) {
        canvas.strokeRoundedRect(x, y, 45, 69, 4).strokeCircle(x + 22, y + 20, 9).strokeCircle(x + 22, y + 49, 13);
      }
      break;
    case 'auditorium':
      canvas.lineStyle(1.35, blue, 0.45).strokeRoundedRect(720, 49, 213, 93, 11);
      canvas.strokeRoundedRect(731, 59, 191, 68, 6).lineBetween(736, 83, 916, 83);
      for (let pleat = 0; pleat < 4; pleat++) {
        canvas.lineBetween(739 + pleat * 11, 63, 735 + pleat * 6, 122);
        canvas.lineBetween(913 - pleat * 11, 63, 918 - pleat * 6, 122);
      }
      for (const [left, top] of [[34, 317], [737, 536]]) {
        for (let row = 0; row < 2; row++) {
          for (let seat = 0; seat < 4; seat++) canvas.strokeRoundedRect(left + seat * 29, top + row * 26, 21, 18, 4);
        }
      }
      break;
    case 'makerRoom':
      canvas.lineStyle(1.35, blue, 0.43);
      for (const [x, y] of [[334, 49], [788, 67], [995, 489]]) {
        canvas.strokeRoundedRect(x, y, 138, 57, 6).lineBetween(x + 6, y + 46, x + 132, y + 46);
        canvas.strokeRect(x + 12, y + 13, 32, 22).strokeRect(x + 21, y + 8, 14, 10);
        canvas.strokePoints([{ x: x + 69, y: y + 33 }, { x: x + 85, y: y + 14 }, { x: x + 99, y: y + 33 }], true);
        canvas.strokeCircle(x + 119, y + 23, 8).strokeCircle(x + 119, y + 23, 3);
      }
      drawDesks(canvas, [[81, 484]], true);
      break;
    case 'rooftopGarden':
      canvas.lineStyle(1.3, graphite, 0.27).lineBetween(46, 35, 496, 35).lineBetween(672, 35, 1175, 35);
      for (const [x, y] of [[282, 82], [809, 92], [514, 516], [990, 529]]) {
        canvas.lineStyle(1.3, 0x587468, 0.47).strokeRoundedRect(x, y, 126, 58, 5);
        canvas.strokeRoundedRect(x + 5, y + 5, 116, 45, 3);
        for (let plant = 0; plant < 3; plant++) {
          const center = x + 26 + plant * 37;
          canvas.lineBetween(center, y + 38, center, y + 21);
          canvas.strokeEllipse(center - 6, y + 23, 12, 6).strokeEllipse(center + 6, y + 18, 12, 6);
        }
      }
      break;
    default:
      drawDesks(canvas);
  }

  const exit = battlefield.path.at(-1)!;
  const boundary = (battlefield.width ?? MAP_WIDTH) - 35;
  canvas.lineStyle(1.4, blue, 0.47);
  for (let index = 0; index < 10; index++) {
    const y = exit.y - 24 + index * 5;
    canvas.lineBetween(boundary, y, boundary + 8, y + 6);
  }
}

function drawEventLandmarks(canvas: Phaser.GameObjects.Graphics, detail: NonNullable<BattleMap['detail']>) {
  const outline = (x: number, y: number, width: number, height: number) => {
    canvas.fillStyle(0xeadbc1, .44).fillRoundedRect(x, y, width, height, 5);
    canvas.lineStyle(1.4, graphite, .58).strokeRoundedRect(x, y, width, height, 5);
    for (let mark = 7; mark < width - 4; mark += 9) {
      canvas.lineStyle(1, graphite, .27).lineBetween(x + mark, y + height - 1, x + mark + 5, y + height - 7);
    }
  };
  if (detail === 'relay') {
    canvas.lineStyle(1.8, 0x8d4742, .48);
    for (const y of [119, 385]) {
      for (let mark = -22; mark <= 22; mark += 9) canvas.lineBetween(66, y + mark, 78, y + mark);
    }
    outline(326, 32, 130, 35);
    for (const x of [348, 380, 411, 436]) canvas.lineBetween(x, 34, x, 64);
  } else if (detail === 'presentation') {
    outline(240, 29, 154, 36);
    canvas.lineStyle(1.6, 0x835149, .6).strokeCircle(316, 43, 8).lineBetween(316, 50, 310, 61);
    drawShelves(canvas, 117, 426, 5);
  } else if (detail === 'museum') {
    outline(475, 30, 106, 40);
    outline(680, 401, 136, 43);
    canvas.lineStyle(1.5, 0x81594d, .48).strokeEllipse(477, 298, 94, 37).strokeEllipse(477, 298, 67, 28);
  } else if (detail === 'rest-stop') {
    drawDesks(canvas, [[104, 56], [329, 389], [481, 61], [642, 92]]);
    outline(625, 58, 117, 35);
  } else if (detail === 'lodging') {
    for (const x of [166, 227, 286]) {
      outline(x, 18, 42, 38);
      outline(x + 4, 22, 15, 12);
    }
    drawLockers(canvas, 689, 68, 3);
  } else {
    outline(632, 28, 141, 53);
    for (let x = 643; x < 762; x += 27) outline(x, 34, 20, 22);
    canvas.lineStyle(2, graphite, .6).strokeCircle(660, 80, 8).strokeCircle(742, 80, 8);
  }
}

function drawEnemyCue(ink: Phaser.GameObjects.Graphics, enemy: Enemy, point: Point, ahead: Point, tapeSlowed: boolean) {
  const { x, y } = point;
  if (enemy.kind === 'speakerBox' && enemy.distance >= 75 && enemy.ability <= ENEMIES.speakerBox.warning) {
    const { radius, color } = ENEMIES.speakerBox;
    ink.fillStyle(color, 0.08).fillCircle(x, y, radius);
    ink.lineStyle(2, color, 0.65).strokeCircle(x, y, radius).strokeCircle(x, y, radius - 7);
  }
  if (enemy.kind === 'foldingChair' && chairBraced(enemy.age)) {
    ink.lineStyle(2, ENEMIES.foldingChair.color, 0.77).strokeRoundedRect(x - 25, y - 21, 50, 42, 9);
  }
  if (enemy.kind === 'pencilCase') {
    ink.lineStyle(1.5, ENEMIES.pencilCase.color, 0.85);
    const latches = remainingLatches(enemy);
    for (let latch = 0; latch < latches; latch++) {
      ink.strokeRoundedRect(x + 9 * (latch - (latches - 1) / 2) - 3, y + 12, 6, 6, 1);
    }
  }
  if (enemy.kind === 'milkCarton') {
    const { color, radius } = ENEMIES.milkCarton;
    ink.lineStyle(1.4, color, 0.48).strokeCircle(x, y, radius);
  }
  if (enemy.kind === 'gradingStamp' && enemy.lastDamageType) {
    ink.lineStyle(1.7, ENEMIES.gradingStamp.color, 0.9);
    if (enemy.lastDamageType === 'magic') ink.strokeCircle(x + 21, y - 14, 4.5);
    else ink.strokeRect(x + 17, y - 18, 8, 8);
  }
  if (enemy.kind === 'rewindStopwatch' && !enemy.rewound) {
    ink.lineStyle(1.4, ENEMIES.rewindStopwatch.color, 0.85).strokeCircle(x + 22, y + 6, 5);
    ink.strokePoints([{ x: x + 22, y: y + 3 }, { x: x + 22, y: y + 6 }, { x: x + 25, y: y + 6 }]);
  }
  if (enemy.kind === 'cheerDrum') {
    const { color, radius } = ENEMIES.cheerDrum;
    ink.lineStyle(1.7, color, .43).strokeCircle(x, y, radius);
    ink.lineStyle(1.1, color, .27).strokeCircle(x, y, radius * (.75 + (enemy.age % 1) * .2));
  }
  const phase = enemy.kind === 'tapeReel' ? tapeMotion(enemy.age)
    : enemy.kind === 'pitchTimer' ? pitchTimerMotion(enemy.age)
    : (enemy.kind === 'relayRunner' && enemy.age < ENEMIES.relayRunner.sprint) || enemy.kind === 'lastBusCountdown' ? 'dash' : 'roll';
  if (tapeSlowed || enemy.slow || enemy.stopped) return;
  if (phase === 'roll') return;
  const angle = Math.atan2(ahead.y - y, ahead.x - x);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const offset = phase === 'warning' ? 29 : -35;
  ink.lineStyle(2, ENEMIES[enemy.kind].color, 0.76);
  for (const distance of [offset, offset + 11]) {
    const front = { x: x + dx * distance, y: y + dy * distance };
    ink.strokePoints([
      { x: front.x - dx * 7 + dy * 6, y: front.y - dy * 7 - dx * 6 },
      front, { x: front.x - dx * 7 - dy * 6, y: front.y - dy * 7 + dx * 6 },
    ]);
  }
}

function drawLockers(canvas: Phaser.GameObjects.Graphics, left: number, top: number, count: number) {
  const width = count * 48;
  canvas.lineStyle(1.15, blue, 0.45).strokePoints([
    { x: left, y: top + 1 }, { x: left + width, y: top },
    { x: left + width + 1, y: top + 39 }, { x: left - 1, y: top + 40 },
  ], true);
  for (let index = 0; index < count; index++) {
    const x = left + index * 48;
    canvas.lineStyle(0.9, blue, 0.34).lineBetween(x + 2, top + 2, x + 1, top + 38);
    canvas.strokeRect(x + 10, top + 9, 27, 23);
    canvas.lineBetween(x + 30, top + 18, x + 30, top + 23);
    canvas.lineBetween(x + 14, top + 13, x + 23, top + 13);
    canvas.lineBetween(x + 14, top + 16, x + 23, top + 16);
  }
}

function drawShelves(canvas: Phaser.GameObjects.Graphics, left: number, top: number, bays: number) {
  canvas.lineStyle(1.1, blue, 0.46).strokeRect(left, top, 46 * bays, 33);
  for (let bay = 0; bay < bays; bay++) {
    const x = left + bay * 46;
    canvas.lineBetween(x + 2, top, x + 2, top + 33);
    for (let book = 0; book < 4; book++) {
      const offset = 7 + book * 8;
      canvas.strokeRect(x + offset, top + 5 + book % 2 * 4, 6, 24 - book % 2 * 4);
    }
  }
}

function drawDesks(canvas: Phaser.GameObjects.Graphics, desks = [
  [109, 49], [236, 51], [389, 65], [493, 63], [864, 63], [929, 66],
  [381, 159], [110, 390], [193, 466], [296, 491], [586, 454], [680, 459],
  [923, 280], [918, 332],
], trays = false) {
  const halfWidth = trays ? 40 : 26;
  for (const [x, y] of desks) {
    canvas.lineStyle(1.04, 0x3c4762, 0.46);
    canvas.strokePoints([{ x: x - halfWidth, y: y - 11 }, { x: x + halfWidth - 1, y: y - 12 },
      { x: x + halfWidth, y: y + 11 }, { x: x - halfWidth + 1, y: y + 10 }], true);
    if (trays) {
      canvas.strokeRect(x - 26, y - 7, 18, 13).strokeRect(x + 9, y - 7, 18, 13);
    }
    canvas.strokePoints([{ x: x - 11, y: y + 14 }, { x: x - 10, y: y + 26 },
      { x: x + 11, y: y + 27 }, { x: x + 12, y: y + 14 }], true);
    canvas.lineBetween(x - 19, y + 7, x + 19, y + 6);
    canvas.lineBetween(x + 11, y - 7, x + 17, y - 7);
  }
  canvas.lineStyle(1.4, blue, 0.49).strokePoints([
    { x: 31, y: 497 }, { x: 31, y: 472 }, { x: 62, y: 472 }, { x: 61, y: 498 }, { x: 33, y: 497 },
    { x: 45, y: 476 }, { x: 53, y: 483 }, { x: 46, y: 491 },
  ]);
}

export function mountBattle(element: HTMLElement, battle: Battle, view: BattleView): () => void {
  const step = 1 / 45;
  const battlefield = mapOfChapter(battle.chapter, battle.wave);
  const { positions } = battlefield;
  const board = element.parentElement!;
  const topBar = board.querySelector<HTMLElement>('.battle-top')!;

  class Classroom extends Phaser.Scene {
    private map!: Phaser.GameObjects.Graphics;
    private layout!: BoardLayout;
    private rings!: Phaser.GameObjects.Graphics;
    private effects!: Phaser.GameObjects.Graphics;
    private students = new Map<Student, Phaser.GameObjects.Image>();
    private enemies = new Map<number, EnemyToken>();
    private studentShots = new Map<Student, StudentShot>();
    private enemyActions = new Map<number, EnemyAction>();
    private particles: ActiveEffect[] = [];
    private guards = new Map<number, Phaser.GameObjects.Image>();
    private accumulator = 0;
    private motionTime = 0;

    inspectAt(point: Point): boolean {
      const { width, top, playHeight, offsetX, offsetY, scaleX, scaleY } = this.layout;
      const x = (point.x * width - offsetX) / scaleX;
      const y = (top + point.y * playHeight - offsetY) / scaleY;
      let id: number | null = null;
      let depth = -Infinity;
      for (const [enemyId, token] of this.enemies) {
        if (token.root.depth < depth || !token.body.getBounds().contains(x, y)) continue;
        id = enemyId;
        depth = token.root.depth;
      }
      return view.inspectEnemy(id);
    }

    preload() {
      const onSchedule = new Set(chapterOf(battle.chapter).waves.flatMap((wave) => wave.groups.map(([kind]) => kind)));
      const enemies = ENEMY_IDS.filter((kind) => !('cue' in ENEMIES[kind]) || onSchedule.has(kind));
      const textures = [...STUDENT_IDS, ...enemies, 'exam-rage', 'assignment-urgent', 'snack-bread'];
      for (const kind of UPGRADEABLE_STUDENT_IDS) {
        for (let level = 2; level <= MAX_UNIT_LEVEL; level++) textures.push(studentTexture(kind, level));
      }
      for (const id of textures) this.load.image(id, art(id));
    }

    create() {
      this.map = this.add.graphics();
      drawNotebook(this.map, battle.chapter, battle.wave);
      this.rings = this.add.graphics().setDepth(1);
      this.effects = this.add.graphics().setDepth(5);
      this.resizeBoard();
      this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeBoard, this);
      const headerResize = new ResizeObserver(() => this.resizeBoard());
      headerResize.observe(topBar);
      const stopResizing = () => {
        this.scale?.off(Phaser.Scale.Events.RESIZE, this.resizeBoard, this);
        headerResize.disconnect();
      };
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopResizing);
      this.events.once(Phaser.Scenes.Events.DESTROY, stopResizing);
      view.ready();
    }

    private resizeBoard() {
      const camera = this.cameras?.main;
      if (!element.isConnected || !camera) return;
      const bounds = element.getBoundingClientRect();
      const top = Math.ceil(topBar.getBoundingClientRect().bottom - bounds.top + 7);
      const bottom = Number.parseFloat(getComputedStyle(board).paddingBottom);
      const layout = battleCamera.resize(boardLayout(element.clientWidth, element.clientHeight, top, bottom, battlefield));
      camera.setViewport(0, top, layout.width, layout.playHeight).setOrigin(0, 0);
      this.map.setPosition(layout.portrait ? layout.mapHeight : 0, 0).setRotation(layout.portrait ? Math.PI / 2 : 0);
      board.style.setProperty('--board-top', `${top}px`);
      board.style.setProperty('--board-bottom', `${bottom}px`);
      this.projectBoard(layout);
    }

    private projectBoard(layout: BoardLayout) {
      this.layout = layout;
      const { scaleX, scaleY, offsetX, offsetY, zoom, top } = layout;
      this.cameras.main.setZoom(scaleX, scaleY).setScroll(-offsetX / scaleX, (top - offsetY) / scaleY);
      board.style.backgroundSize = `${34 * zoom}px ${34 * zoom}px`;
      board.style.backgroundPosition = `${offsetX}px ${offsetY - zoom * top}px`;
      view.layout(layout);
    }

    private sizeToken(token: Phaser.GameObjects.Image, size: number) {
      const { scaleX, scaleY } = this.layout;
      const diameter = size * Math.min(scaleX, scaleY);
      const width = diameter / scaleX;
      const height = diameter / scaleY;
      if (token.displayWidth !== width || token.displayHeight !== height) token.setDisplaySize(width, height);
    }

    private drawGuards(rings: Phaser.GameObjects.Graphics) {
      const active = new Set<number>();
      for (const guard of battle.guards) {
        const owner = battle.students.find((unit) => unit.slot === guard.slot);
        const stats = owner && breadGuardStats(owner);
        if (!stats) continue;
        const id = guard.slot * MAX_UNIT_LEVEL + guard.post;
        active.add(id);
        const { x, y } = orientPoint(breadGuardPoint(battle.chapter, guard, battle.wave), this.layout);
        let token = this.guards.get(id);
        if (!token) {
          token = this.add.image(x, y, 'snack-bread').setDepth(2);
          this.guards.set(id, token);
        }
        this.sizeToken(token, 39);
        token.setPosition(x, y - 4);
        rings.lineStyle(1.3, blue, guard.enemyId === undefined ? 0.38 : 0.83).strokeEllipse(x, y + 10, 27, 11);
        rings.fillStyle(0xbcaca0, 0.9).fillRect(x - 14, y + 15, 28, 4);
        rings.fillStyle(0x416989).fillRect(x - 14, y + 15, 28 * guard.hp / stats.hp, 4);
      }
      for (const [id, token] of this.guards) {
        if (!active.has(id)) {
          token.destroy();
          this.guards.delete(id);
        }
      }
    }

    update(_time: number, delta: number) {
      if (!this.rings) return;
      const seconds = Math.min(delta, 80) / 1000;
      let damaged = false;
      if (view.active() && !view.tutorialActive()) {
        const mode = battle.mode;
        const speed = mode === 'wave' ? view.speed() : 1;
        this.accumulator += seconds * speed;
        // Short windups should still read at the highest battle speeds.
        this.motionTime += seconds * Math.min(speed, 2);
        const events: BattleEvent[] = [];
        while (this.accumulator >= step && battle.mode === mode) {
          events.push(...stepBattle(battle, step));
          this.accumulator -= step;
        }
        if (battle.mode !== mode) this.accumulator = 0;
        for (const event of events) {
          if (event.type === 'leak') damaged = true;
          if (event.type !== 'shot' && event.type !== 'ink' && event.type !== 'enemy-action' && event.type !== 'splash') continue;
          const effect: ActiveEffect = { ...event, started: this.motionTime };
          this.particles.push(effect);
          if (effect.type === 'shot') {
            const student = battle.students.find((unit) => unit.slot === effect.slot);
            if (student) this.studentShots.set(student, effect);
          } else if (effect.type === 'enemy-action' && battle.enemies.some((enemy) => enemy.id === effect.id)) {
            this.enemyActions.set(effect.id, effect);
          }
        }
        if (events.length) view.events(events);
      }
      const reducedMotion = view.reducedMotion();
      const layout = battleCamera.update(delta / 1000, reducedMotion, damaged);
      if (layout) this.projectBoard(layout);
      const { scaleX, scaleY } = this.layout;
      const scale = Math.min(scaleX, scaleY);
      const frame: MotionFrame = {
        layout: this.layout, aspect: { x: scale / scaleX, y: scale / scaleY },
        time: this.motionTime, reducedMotion,
      };
      this.drawBoard(frame);
      const ink = this.effects.clear();
      this.particles = this.particles.filter((effect) => drawBattleEffect(ink, effect, frame));
    }

    private drawBoard(frame: MotionFrame) {
      const rings = this.rings.clear();
      const notesSlot = battle.snacks.notesSlot;
      if (notesSlot !== undefined && battle.mode === 'wave') {
        const { x, y } = orientPoint(positions[notesSlot], this.layout);
        rings.fillStyle(0x39724f, 0.07).fillCircle(x, y, SNACK_SKILLS.notes.range);
        rings.lineStyle(1.6, 0x39724f, 0.65).strokeCircle(x, y, SNACK_SKILLS.notes.range);
      }
      for (const link of synergyLinks(battle)) {
        const from = orientPoint(positions[link.from], this.layout);
        const to = orientPoint(positions[link.to], this.layout);
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        const dx = (to.x - from.x) / length;
        const dy = (to.y - from.y) / length;
        rings.lineStyle(2, SYNERGIES[link.id].color, 0.77);
        for (let distance = 15; distance < length - 15; distance += 10) {
          const end = Math.min(distance + 5, length - 15);
          const nudge = Math.sin(distance * 0.57) * 1.4;
          rings.lineBetween(from.x + dx * distance - dy * nudge, from.y + dy * distance + dx * nudge,
            from.x + dx * end, from.y + dy * end);
        }
      }
      const activeStudents = new Set<Student>();
      for (const unit of battle.students) {
        const point = orientPoint(positions[unit.slot], this.layout);
        const { x, y } = point;
        activeStudents.add(unit);
        rings.fillStyle(0x30457d, 0.11).fillEllipse(x, y + 13, 49, 18);
        rings.lineStyle(1.25, blue, 0.59).strokeEllipse(x, y + 12, 53, 21);
        const kind = studentKind(unit);
        const skin = studentTexture(kind, unit.level);
        let token = this.students.get(unit);
        if (!token) {
          token = createAllyToken(this, skin);
          this.students.set(unit, token);
        }
        if (token.texture.key !== skin) token.setTexture(skin);
        const shot = this.studentShots.get(unit);
        animateStudent(token, point, kind, unit.slot, frame, shot?.kind === kind ? shot : undefined);
        token.setAlpha(unit.stunned > 0 ? 0.48 : 1);
        if (unit.level > 1) {
          for (let notch = 0; notch < unit.level - 1; notch++) {
            rings.fillStyle(blue, 0.83).fillCircle(x - 5 + 10 * notch, y + 30, 2.5);
          }
        }
      }
      for (const [unit, token] of this.students) {
        if (!activeStudents.has(unit)) {
          token.destroy();
          this.students.delete(unit);
          this.studentShots.delete(unit);
        }
      }

      this.drawGuards(rings);
      for (const trap of battle.traps) {
        const { x, y } = orientPoint(routePoint(battle.chapter, trap, battle.wave), this.layout);
        rings.fillStyle(0xf4edd8, 0.94).fillCircle(x, y, 10);
        rings.lineStyle(1.6, STUDENTS.prankMaster.color, 0.86).strokeCircle(x, y, 10);
        rings.lineBetween(x - 4, y - 4, x + 4, y + 4).lineBetween(x + 4, y - 4, x - 4, y + 4);
      }
      const activeEnemies = new Set<number>();
      const selectedEnemy = view.selectedEnemy();
      for (const enemy of battle.enemies) {
        const point = orientPoint(routePoint(battle.chapter, enemy, battle.wave), this.layout);
        const ahead = orientPoint(pointOnPath(battle.chapter, enemy.distance + 1, enemy.lane, battle.wave), this.layout);
        const { x, y } = point;
        const boss = isExam(enemy.kind);
        const urgent = enemy.kind === 'assignment' && enemy.age >= ASSIGNMENT_URGENT_AGE;
        const skin = urgent ? 'assignment-urgent' : enemy.kind === 'exam' && enemy.phase > 1 ? 'exam-rage' : enemy.kind;
        const elite = enemy.kind === 'armored' || enemy.kind === 'scold' || enemy.kind === 'brash' || enemy.kind === 'record'
          || enemy.kind === 'schedule' || enemy.kind === 'speakerBox' || enemy.kind === 'foldingChair'
          || enemy.kind === 'judge' || enemy.kind === 'exhibitCart' || enemy.kind === 'luggageCart';
        const airborne = enemy.kind === 'festivalBalloon';
        const size = boss ? 100 : elite ? 65 : enemy.kind === 'answerScrap' ? 32 : 51;
        rings.fillStyle(0x6e473e, 0.13).fillEllipse(
          x, groundY(y, size * frame.aspect.y), size * frame.aspect.x * 0.52, size * frame.aspect.y * 0.13,
        );
        if (enemy.id === selectedEnemy) {
          rings.lineStyle(2, ENEMIES[enemy.kind].color, 0.9).strokeEllipse(
            x, y + 9 * frame.aspect.y, (size + 5) * frame.aspect.x, size * 0.34 * frame.aspect.y,
          );
        }
        if (enemy.kind === 'exam' && enemy.phase === 2) {
          rings.fillStyle(ENEMIES.exam.color, 0.045).fillCircle(x, y, MIDTERM_AURA.radius);
          rings.lineStyle(1.4, ENEMIES.exam.color, 0.37).strokeCircle(x, y, MIDTERM_AURA.radius);
        }
        if (enemy.kind === 'finalExam' && enemy.phase > 1) {
          rings.lineStyle(1.4, ENEMIES.finalExam.color, 0.41).strokeEllipse(x, y + 18, 73, 28);
          if (enemy.phase >= 3) rings.strokeEllipse(x, y + 18, 84, 34);
          if (enemy.phase === 4) rings.lineStyle(2, ENEMIES.finalExam.color, 0.65).strokeEllipse(x, y + 18, 97, 42);
        }
        if ((enemy.kind === 'scold' || enemy.kind === 'brash') && enemy.hp > 0) {
          const { color, radius } = ENEMIES[enemy.kind];
          rings.fillStyle(color, 0.045).fillCircle(x, y, radius);
          rings.lineStyle(1.4, color, 0.37).strokeCircle(x, y, radius);
        }
        drawEnemyCue(rings, enemy, point, ahead, Boolean(battle.snacks.active.broadcast || battle.snacks.active.extendedBreak));
        activeEnemies.add(enemy.id);
        let token = this.enemies.get(enemy.id);
        if (!token) {
          token = createEnemyToken(this, enemy.kind, skin, size, elite ? 4 : 3);
          this.enemies.set(enemy.id, token);
        }
        if (token.body.texture.key !== skin) token.body.setTexture(skin).setDisplaySize(size, size);
        animateEnemy(token, enemy, point, ahead, size, frame, this.enemyActions.get(enemy.id));
        if (enemy.shield) rings.lineStyle(1.8, 0xa64d61, 0.78).strokeEllipse(x, y - 3, size * 0.74, size * 0.88);
        if (enemy.kind === 'filmFolder') {
          const { magicResistance } = enemyDefense(enemy.kind, enemy.hp / enemy.maxHp);
          rings.lineStyle(2, magicResistance ? 0x684480 : 0x784730, 0.9).strokeEllipse(x, y + 15, 43, 17);
          if (magicResistance) rings.strokeEllipse(x, y + 15, 52, 24);
        }
        if (enemy.slow > 0 || enemy.stopped || battle.snacks.active.extendedBreak || (!boss && battle.snacks.active.broadcast)) {
          rings.lineStyle(1.65, blue, 0.44).strokeEllipse(x, y + 12, 35, 13);
        }
        if (enemy.mark) {
          rings.lineStyle(1.55, STUDENTS.infoSpecialist.color, 0.9).strokeCircle(x + size * 0.29, y - size * 0.35, 5);
        }
        if (enemy.armorDown) rings.lineStyle(1.55, STUDENTS.delinquent.color, 0.75).lineBetween(x - 6, y + 14, x + 6, y + 14);
        if (enemy.hp < enemy.maxHp && !boss) {
          const width = 23;
          const barY = y - size / 2 - (airborne ? 19 : 4);
          rings.fillStyle(0xbfada7, 0.85).fillRect(x - width / 2, barY, width, 2.7);
          rings.fillStyle(0xa23535).fillRect(x - width / 2, barY, width * enemy.hp / enemy.maxHp, 2.7);
        }
      }
      for (const [id, token] of this.enemies) {
        if (!activeEnemies.has(id)) {
          token.root.destroy();
          this.enemies.delete(id);
          this.enemyActions.delete(id);
        }
      }
    }

  }

  const classroom = new Classroom();
  const battleCamera = new BattleCamera(element, positions, view.active, (point) => classroom.inspectAt(point));
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: element,
    width: element.clientWidth,
    height: element.clientHeight,
    scale: { mode: Phaser.Scale.RESIZE },
    transparent: true,
    scene: [classroom],
    input: { touch: { capture: false } },
    audio: { noAudio: true },
    banner: false,
    render: { antialias: true },
  });
  return () => {
    battleCamera.destroy();
    game.destroy(true);
  };
}
