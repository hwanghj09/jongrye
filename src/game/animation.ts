import Phaser from 'phaser';
import { chairBraced, ENEMIES, STUDENTS, type EnemyId, type Point, type StudentId } from '../data';
import type { BattleEvent, Enemy } from './battle';
import { orientPoint, type BoardLayout } from './layout';

export type ActiveEffect = Extract<BattleEvent, { type: 'shot' | 'enemy-action' | 'ink' | 'splash' }> & { started: number };
export type StudentShot = Extract<ActiveEffect, { type: 'shot' }>;
export type EnemyAction = Extract<ActiveEffect, { type: 'enemy-action' }>;

export interface MotionFrame {
  layout: BoardLayout;
  aspect: Point;
  time: number;
  reducedMotion: boolean;
}

// Offsets in map pixels, tilt in degrees, and stretch relative to the original drawing.
type Pose = readonly [advance: number, lift: number, tilt: number, stretch: number];
type Keyframe = readonly [seconds: number, pose: Pose];
type ShotMotion = { release: number; flight: number; frames: readonly Keyframe[] };
const rest: Pose = [0, 0, 0, 0];
const still: Keyframe = [0, rest];
const footOrigin = 0.88;
const studentSize = 60;

const studentAttacks = {
  standard: { release: 0.10, flight: 0.15, frames: [
    still, [0.060, [-5, 1, -19, -0.05]], [0.10, [5, 3, 20, 0.08]], [0.31, rest],
  ] },
  honor: { release: 0.09, flight: 0.10, frames: [
    still, [0.053, [-4, -2, -9, -0.12]], [0.09, [10, 0, 25, 0.12]], [0.16, [6, 0, 14, 0.04]], [0.32, rest],
  ] },
  athletics: { release: 0.14, flight: 0.19, frames: [
    still, [0.082, [-6, -2, -15, -0.20]], [0.14, [5, 9, 15, 0.13]], [0.29, [7, -2, 7, -0.13]], [0.45, rest],
  ] },
  art: { release: 0.12, flight: 0.19, frames: [
    still, [0.071, [-4, 3, -24, 0.08]], [0.12, [4, 5, 23, 0.07]], [0.24, [1, 1, -9, -0.05]], [0.42, rest],
  ] },
  sleeper: { release: 0.16, flight: 0.20, frames: [
    still, [0.113, [-3, 2, -14, 0.16]], [0.16, [3, 0, 8, -0.15]], [0.27, [2, -1, 5, -0.09]], [0.44, rest],
  ] },
  music: { release: 0.13, flight: 0.19, frames: [
    still, [0.07, [-1, 2, -13, 0.04]], [0.13, [2, 5, 12, 0.09]], [0.23, [0, 2, -11, -0.05]],
    [0.33, [0, 3, 6, 0.025]], [0.43, rest],
  ] },
  leader: { release: 0.11, flight: 0.13, frames: [
    still, [0.075, [-2, 5, -12, 0.09]], [0.11, [4, -1, 15, -0.10]], [0.24, [3, 0, 9, 0.01]], [0.36, rest],
  ] },
  ace: { release: 0.12, flight: 0.075, frames: [
    still, [0.09, [-5, -2, -6, -0.08]], [0.12, [12, 4, 29, 0.14]], [0.20, [3, 0, -5, -0.05]], [0.36, rest],
  ] },
} satisfies Partial<Record<StudentId, ShotMotion>>;

const attackStyles: Partial<Record<StudentId, keyof typeof studentAttacks>> = {
  specialist: 'honor', archiveExpert: 'leader', athletics: 'athletics', artsSpecialist: 'athletics',
  infoSpecialist: 'ace', scienceSpecialist: 'honor', sleepKing: 'sleeper', yawnSpreader: 'sleeper',
  sleepwalker: 'sleeper',
  troublemaker: 'athletics', delinquent: 'athletics', alleyCaptain: 'athletics', prankMaster: 'art',
};

function attackStyle(kind: StudentId): keyof typeof studentAttacks {
  if (kind in studentAttacks) return kind as keyof typeof studentAttacks;
  return attackStyles[kind] ?? 'standard';
}

const enemyActions: Record<EnemyAction['kind'], ShotMotion> = {
  teacher: { release: 0.10, flight: 0.19, frames: [
    still, [0.062, [-5, -2, -15, -0.10]], [0.10, [9, 2, 22, 0.08]], [0.31, rest],
  ] },
  scold: { release: 0.13, flight: 0.33, frames: [
    still, [0.086, [-2, 2, -13, 0.11]], [0.13, [4, 1, 14, -0.08]], [0.25, [-1, 0, -8, 0.04]], [0.45, rest],
  ] },
  exam: { release: 0.17, flight: 0.36, frames: [
    still, [0.116, [-3, 10, -9, 0.15]], [0.17, [6, -2, 10, -0.17]], [0.32, [2, 3, -4, 0.06]], [0.54, rest],
  ] },
  finalExam: { release: 0.20, flight: 0.39, frames: [
    still, [0.13, [-4, 11, -11, 0.16]], [0.20, [9, -3, 13, -0.18]], [0.36, [3, 3, -4, 0.07]], [0.57, rest],
  ] },
};

type Gait = {
  stride: number; beats: number; lift: number; sway: number; rock: number; stretch: number;
  lean?: number;
  footCut?: number;
};
const gaits: Partial<Record<EnemyId, Gait>> = {
  book:       { stride: 34, beats: 2, lift: 4.5, sway: 1.5, rock: 11, stretch: 0.11, footCut: 199 },
  intern:     { stride: 40, beats: 2, lift: 2.4, sway: 1.8, rock: 6,  stretch: 0.05, footCut: 216 },
  teacher:    { stride: 44, beats: 2, lift: 6.0, sway: 1.3, rock: 7,  stretch: 0.09, lean: 10 },
  assignment: { stride: 39, beats: 1, lift: 5.5, sway: 3.4, rock: 13, stretch: 0.13 },
  armored:    { stride: 49, beats: 2, lift: 1.7, sway: 1.0, rock: 4,  stretch: 0.06, footCut: 218 },
  scold:      { stride: 38, beats: 2, lift: 2.5, sway: 1.7, rock: 5,  stretch: 0.05, footCut: 223 },
  exam:       { stride: 47, beats: 1, lift: 6.4, sway: 2.3, rock: 6,  stretch: 0.11 },
  finalExam:  { stride: 57, beats: 2, lift: 5.2, sway: 1.5, rock: 4, stretch: 0.15, lean: 4 },
  tapeReel: { stride: 30, beats: 2, lift: 2.7, sway: 0.8, rock: 10, stretch: 0.04 },
  speakerBox: { stride: 45, beats: 2, lift: 1.4, sway: 1.9, rock: 4, stretch: 0.04 },
  foldingChair: { stride: 40, beats: 2, lift: 3.4, sway: 1.3, rock: 7, stretch: 0.07 },
  festivalBalloon: { stride: 48, beats: 1, lift: 2.5, sway: 2.8, rock: 9, stretch: 0.05 },
  pencilCase: { stride: 34, beats: 2, lift: 1.8, sway: 1.1, rock: 5, stretch: 0.04 },
  milkCarton: { stride: 35, beats: 2, lift: 2.6, sway: 2.2, rock: 8, stretch: 0.06 },
  gradingStamp: { stride: 36, beats: 1, lift: 5.4, sway: 0.9, rock: 5, stretch: 0.12 },
  rewindStopwatch: { stride: 32, beats: 2, lift: 3.2, sway: 1.7, rock: 8, stretch: 0.05 },
};
const paperGait: Gait = { stride: 39, beats: 2, lift: 3.7, sway: 1.6, rock: 8, stretch: 0.09 };

function poseAt(frames: readonly Keyframe[], elapsed: number): Pose {
  for (let i = 1; i < frames.length; i++) {
    const [end, to] = frames[i];
    if (elapsed > end) continue;
    const [start, from] = frames[i - 1];
    const t = Phaser.Math.SmoothStep(elapsed, start, end);
    return [
      Phaser.Math.Linear(from[0], to[0], t),
      Phaser.Math.Linear(from[1], to[1], t),
      Phaser.Math.Linear(from[2], to[2], t),
      Phaser.Math.Linear(from[3], to[3], t),
    ];
  }
  return rest;
}

function direction(from: Point, to: Point): Point {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

export function groundY(y: number, size: number) {
  return y - 6 + (footOrigin - 0.5) * size;
}

export function createAllyToken(scene: Phaser.Scene, skin: string) {
  return scene.add.image(0, 0, skin).setOrigin(0.5, footOrigin).setDepth(2);
}

function poseAlly(token: Phaser.GameObjects.Image, point: Point, size: number, aspect: Point, aim: Point, pose: Pose) {
  const [advance, lift, tilt, stretch] = pose;
  if (Math.abs(aim.x) > 0.12) token.setFlipX(aim.x < 0);
  token.setPosition(
    point.x + advance * aim.x * aspect.x,
    groundY(point.y, size * aspect.y) + (advance * aim.y - lift) * aspect.y,
  )
    .setAngle(tilt * (token.flipX ? -1 : 1))
    .setDisplaySize(size * aspect.x * (1 - stretch * 0.65), size * aspect.y * (1 + stretch));
}

export function animateStudent(token: Phaser.GameObjects.Image, point: Point, kind: StudentId, slot: number,
  frame: MotionFrame, shot?: StudentShot) {
  const { aspect, layout, time, reducedMotion } = frame;
  const aim = shot ? direction(point, orientPoint(shot.to, layout)) : { x: 0, y: 0 };
  let pose = rest;
  if (!reducedMotion) {
    const [advance, lift, tilt, stretch] = shot ? poseAt(studentAttacks[attackStyle(kind)].frames, time - shot.started) : rest;
    const sleeper = kind === 'sleeper';
    const breath = Math.sin(time * (sleeper ? 2.5 : 4) + slot * 1.7);
    pose = [advance, lift + breath * (sleeper ? 1.3 : 0.65), tilt, stretch + breath * (sleeper ? 0.037 : 0.017)];
  }
  poseAlly(token, point, studentSize, aspect, aim, pose);
}

export interface EnemyToken {
  root: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  feet: Phaser.GameObjects.Image[];
}

export function createEnemyToken(scene: Phaser.Scene, kind: EnemyId, skin: string, size: number, depth: number): EnemyToken {
  const body = scene.add.image(0, 0, skin).setDisplaySize(size, size).setOrigin(0.5, footOrigin);
  const { footCut } = gaits[kind] ?? paperGait;
  const feet: Phaser.GameObjects.Image[] = [];
  if (footCut !== undefined) {
    const halfWidth = body.width / 2;
    body.setCrop(0, 0, body.width, footCut);
    // Overlap under the torso to keep the two feet attached as they lift.
    const top = footCut - 13;
    for (const left of [0, halfWidth]) {
      feet.push(scene.add.image(0, 0, skin).setDisplaySize(size, size).setOrigin(0.5, footOrigin)
        .setCrop(left, top, halfWidth, body.height - top));
    }
  }
  const root = scene.add.container(0, 0, [...feet, body]).setDepth(depth);
  return { root, body, feet };
}

export function animateEnemy(token: EnemyToken, enemy: Enemy, point: Point, ahead: Point, size: number,
  frame: MotionFrame, action?: EnemyAction) {
  const { aspect, layout, time, reducedMotion } = frame;
  const heading = direction(point, ahead);
  const gait = gaits[enemy.kind] ?? paperGait;
  const phase = (enemy.distance / gait.stride) * Math.PI * 2 + enemy.id * 1.23;
  const step = reducedMotion ? 0 : Math.sin(phase);
  const bounce = reducedMotion ? 0 : (1 - Math.cos(phase * gait.beats)) * 0.5;
  const [advance, lift, tilt, stretch] = action && !reducedMotion
    ? poseAt(enemyActions[action.kind].frames, time - action.started) : rest;
  const aim = action?.to && advance !== 0 ? direction(point, orientPoint(action.to, layout)) : heading;
  const facing = Math.abs(aim.x) > 0.12 ? Math.sign(aim.x) : Math.sign(token.root.scaleX);
  const flex = stretch + gait.stretch * bounce;
  const sway = step * gait.sway;
  const folded = enemy.kind === 'foldingChair' && chairBraced(enemy.age);
  const hover = enemy.kind === 'festivalBalloon' ? 15 : 0;
  token.root.setPosition(
    point.x + (aim.x * advance - heading.y * sway) * aspect.x,
    groundY(point.y, size * aspect.y) + (heading.x * sway + aim.y * advance - lift - gait.lift * bounce - hover) * aspect.y,
  ).setScale(facing * aspect.x * (1 - flex * 0.65), aspect.y * (folded ? 0.67 : 1 + flex))
    .setAngle(folded ? 0 : facing * (tilt + step * gait.rock + (reducedMotion ? 0 : gait.lean ?? 0)));
  for (const [index, foot] of token.feet.entries()) {
    const swing = index === 0 ? step : -step;
    foot.setPosition(swing * 0.9, -Math.max(0, swing) * (enemy.kind === 'book' ? 3.4 : 2.6));
  }
}

function drawShot(ink: Phaser.GameObjects.Graphics, shot: StudentShot, age: number, frame: MotionFrame) {
  const { layout, reducedMotion } = frame;
  const kind = attackStyle(shot.kind);
  const { release, flight } = studentAttacks[kind];
  const color = STUDENTS[shot.kind].color;
  const impact = 0.16;
  if (age >= release + flight + impact) return false;
  if (age < release) return true;
  const from = orientPoint(shot.from, layout);
  const to = orientPoint(shot.to, layout);
  const t = (age - release) / flight;
  const dir = direction(from, to);
  if (t >= 1) {
    const progress = (age - release - flight) / impact;
    if (kind === 'art') {
      const radius = reducedMotion ? 11 : 9 + progress * 19;
      const alpha = 1 - progress;
      ink.fillStyle(color, alpha * 0.24).fillCircle(to.x, to.y - 4, radius * 0.65);
      for (let i = 0; i < 7; i++) {
        const angle = i * 2.39;
        ink.fillStyle(color, alpha * 0.65).fillCircle(
          to.x + Math.cos(angle) * radius, to.y - 4 + Math.sin(angle) * radius * 0.75, 1.4 + i % 3,
        );
      }
    } else if (!reducedMotion && kind !== 'sleeper') {
      const spread = kind === 'music' ? 21 : kind === 'athletics' ? 12 : 6;
      const radius = 4 + progress * spread;
      ink.lineStyle(1.4, color, (1 - progress) * 0.65).strokeCircle(to.x, to.y - 4, radius);
    }
    return true;
  }

  const lob = reducedMotion ? 0 : kind === 'art' ? 23 : kind === 'athletics' ? 15 : 0;
  const x = Phaser.Math.Linear(from.x + dir.x * 17, to.x, t);
  const y = Phaser.Math.Linear(from.y - 9 + dir.y * 15, to.y - 4, t) - Math.sin(t * Math.PI) * lob;
  const offset = (along: number, across = 0) => ({
    x: x + along * dir.x - across * dir.y, y: y + along * dir.y + across * dir.x,
  });
  switch (kind) {
    case 'standard': {
      const plane = [offset(8), offset(-6, -5), offset(-3), offset(-6, 4)];
      ink.lineStyle(1.4, color, 0.96).fillStyle(0xf6f3e9, 1);
      ink.fillPoints(plane, true);
      ink.strokePoints(plane, true);
      ink.strokePoints([offset(-3), offset(8)]);
      break;
    }
    case 'honor':
      ink.lineStyle(2.7, color, 0.96).strokePoints([offset(-10), offset(5)]);
      ink.fillStyle(color, 0.95).fillPoints([offset(10), offset(4, -1.8), offset(4, 1.8)], true);
      ink.lineStyle(1.25, color, 0.43).strokePoints([offset(-27), offset(-12)]);
      break;
    case 'athletics':
      ink.fillStyle(0xd7e9e3).fillCircle(x, y, 5.8);
      ink.lineStyle(1.7, color, 0.96).strokeCircle(x, y, 5.8);
      ink.lineStyle(1.2, color, 0.74).strokePoints([offset(-4, -4), offset(0, -1), offset(2, 5)]);
      break;
    case 'art':
      ink.fillStyle(color, 0.84).fillCircle(x, y, 5.6);
      ink.fillStyle(color, 0.45).fillCircle(x - 9 * dir.x, y - 9 * dir.y, 2.8);
      ink.fillCircle(x - 15 * dir.x, y - 15 * dir.y + 3, 1.5);
      break;
    case 'sleeper': {
      const heading = Math.atan2(dir.y, dir.x);
      for (let i = 0; i < 3; i++) {
        const center = offset(-i * 8);
        ink.lineStyle(1.7, color, (0.9 - 0.2 * i) * (1 - t * 0.62));
        ink.beginPath().arc(center.x, center.y, 6 + t * 12 - i, heading - 0.85, heading + 0.85).strokePath();
      }
      break;
    }
    case 'music':
      ink.lineStyle(1.6, color, 0.86);
      ink.strokePoints([offset(-16), offset(-10), offset(-6, 6), offset(-1, -7), offset(4, 6), offset(9)]);
      ink.fillStyle(color, 0.95).fillEllipse(x + 2, y - 10, 5, 3.4);
      ink.lineBetween(x + 4, y - 10, x + 4, y - 18);
      ink.lineBetween(x + 4, y - 18, x + 8, y - 15);
      break;
    case 'leader':
      ink.lineStyle(2, color, 0.9).strokePoints([offset(-5, -6), offset(5), offset(-5, 6)]);
      ink.lineStyle(1.4, color, 0.65).strokePoints([offset(-12, -5), offset(-3), offset(-12, 5)]);
      break;
    case 'ace':
      ink.lineStyle(2.0, color, 0.92).strokePoints([offset(-23, -2), offset(10)]);
      ink.lineStyle(1.3, color, 0.62).strokePoints([offset(-18, 4), offset(7, 2)]);
      ink.lineStyle(1.3, color, 0.96).strokePoints([offset(8, -4), offset(12), offset(8, 4), offset(4)], true);
      break;
  }
  return true;
}

function drawEnemyAction(ink: Phaser.GameObjects.Graphics, action: EnemyAction, age: number, frame: MotionFrame) {
  const { layout, reducedMotion } = frame;
  const { release, flight } = enemyActions[action.kind];
  if (age < release) return true;
  const t = (age - release) / flight;
  if (t >= 1) return false;
  const { kind } = action;
  const from = orientPoint(action.from, layout);
  const to = action.to && orientPoint(action.to, layout);
  const color = ENEMIES[kind].color;
  const alpha = 1 - t;
  if (kind !== 'teacher' && !reducedMotion) {
    const radius = 13 + t * (kind === 'scold' ? 23 : kind === 'exam' ? 39 : 56);
    ink.lineStyle(1.8, color, alpha * 0.67).strokeEllipse(from.x, from.y + 6, radius * 2, radius);
    if (kind === 'finalExam') ink.strokeEllipse(from.x, from.y + 6, radius * 1.6, radius * 0.7);
    const pages = kind === 'scold' ? 3 : kind === 'exam' ? 6 : 8;
    for (let i = 0; i < pages; i++) {
      const angle = i * 2.39 + t * 0.5;
      const x = from.x + Math.cos(angle) * radius;
      const y = from.y - 6 + Math.sin(angle) * radius * 0.75;
      ink.strokePoints([{ x: x - 4, y: y + 3 }, { x, y: y - 3 }, { x: x + 6, y: y - 2 }, { x: x + 2, y: y + 4 }], true);
    }
  }
  if (to) {
    const radius = reducedMotion ? 6 : 5 + t * 8;
    ink.lineStyle(2.2, color, alpha * 0.9);
    ink.lineBetween(to.x - radius, to.y + radius, to.x + radius, to.y - radius);
    ink.lineBetween(to.x - radius * 0.75, to.y - radius, to.x + radius * 0.8, to.y + radius * 0.7);
    if (!reducedMotion) {
      const dir = direction(from, to);
      ink.lineStyle(1.4, color, alpha * 0.64);
      ink.lineBetween(from.x + dir.x * 16, from.y - 9 + dir.y * 16, to.x - dir.x * 9, to.y - dir.y * 9);
    }
  }
  return true;
}

export function drawBattleEffect(ink: Phaser.GameObjects.Graphics, effect: ActiveEffect, frame: MotionFrame) {
  const age = frame.time - effect.started;
  if (effect.type === 'shot') return drawShot(ink, effect, age, frame);
  if (effect.type === 'enemy-action') return drawEnemyAction(ink, effect, age, frame);
  const t = age / 0.25;
  if (t >= 1) return false;
  const { x, y } = orientPoint(effect.at, frame.layout);
  if (effect.type === 'splash') {
    const radius = effect.radius * (frame.reducedMotion ? 0.7 : 1 - 0.75 * (1 - t) ** 2);
    ink.fillStyle(effect.color, (1 - t) * 0.19).fillCircle(x, y, radius);
    ink.lineStyle(1.45, effect.color, (1 - t) * 0.62).strokeCircle(x, y, radius);
    return true;
  }
  if (frame.reducedMotion) return false;
  const size = 5 + 12 * t;
  ink.lineStyle(1.4, effect.color, (1 - t) * 0.8).strokeCircle(x, y, size * 0.72);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + 0.35;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    if (effect.paper) {
      const px = x + dx * size * 1.25;
      const py = y + dy * size * 1.25;
      ink.fillStyle(0xf9efda, (1 - t) * 0.9).fillTriangle(px - 4, py + 2, px + 3, py + 5, px + dx * 4, py - 4);
      ink.lineBetween(px - 4, py + 2, px + dx * 4, py - 4);
    } else {
      ink.lineBetween(x + dx * size * 0.7, y + dy * size * 0.7, x + dx * size * 1.25, y + dy * size * 1.25);
    }
  }
  return true;
}
