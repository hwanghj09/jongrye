import Phaser from 'phaser';
import {
  art, ENEMIES, ENEMY_IDS, isExam, mapOfStage, MAP_HEIGHT, MAX_UNIT_LEVEL, SHOP_STUDENT_IDS, SNACK_IDS, STAGES,
  STUDENT_IDS, studentTexture, type Point,
} from '../data';
import {
  animateEnemy, animateSnack, animateStudent, createAllyToken, createEnemyToken, createSnackToken,
  drawBattleEffect, groundY, snackSize,
  type ActiveEffect, type EnemyAction, type EnemyToken, type MotionFrame, type SnackStrike, type SnackToken, type StudentShot,
} from './animation';
import { pathLength, pointOnPath, stepBattle, studentKind, type Battle, type BattleEvent, type Student } from './battle';
import { BattleCamera } from './camera';
import { boardLayout, orientPoint, type BoardLayout } from './layout';

interface BattleView {
  active(): boolean;
  speed(): number;
  highlight(): { point: Point; range: number } | null;
  layout(layout: BoardLayout): void;
  ready(): void;
  events(events: BattleEvent[]): void;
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
    return { x: point.x + left.x + right.x, y: point.y + left.y + right.y };
  });
}

function drawNotebook(canvas: Phaser.GameObjects.Graphics, stage: number) {
  const { path } = mapOfStage(stage);
  const map = STAGES[stage].map;
  const random = new Phaser.Math.RandomDataGenerator([`${map}-1`]);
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

  for (let distance = 165; distance < pathLength(stage) - 90; distance += 228) {
    const p = pointOnPath(stage, distance);
    const next = pointOnPath(stage, distance + 12);
    const x = (next.x - p.x) / 12;
    const y = (next.y - p.y) / 12;
    canvas.lineStyle(1.8, 0x8e3e40, 0.31);
    canvas.strokePoints([
      { x: p.x - 5 * x + 5 * y, y: p.y - 5 * y - 5 * x },
      { x: p.x + 4 * x, y: p.y + 4 * y },
      { x: p.x - 5 * x - 5 * y, y: p.y - 5 * y + 5 * x },
    ]);
  }

  switch (map) {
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
    default:
      drawDesks(canvas);
  }

  const exit = path[path.length - 1];
  canvas.lineStyle(1.4, blue, 0.47);
  for (let index = 0; index < 10; index++) {
    const y = exit.y - 24 + index * 5;
    canvas.lineBetween(965, y, 973, y + 6);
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
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const step = 1 / 45;
  const { positions } = mapOfStage(battle.stage);
  const board = element.parentElement!;
  const topBar = board.querySelector<HTMLElement>('.battle-top')!;
  const deck = board.querySelector<HTMLElement>('.battle-deck')!;
  const camera = new BattleCamera(element, view.active);

  class Classroom extends Phaser.Scene {
    private map!: Phaser.GameObjects.Graphics;
    private layout!: BoardLayout;
    private rings!: Phaser.GameObjects.Graphics;
    private effects!: Phaser.GameObjects.Graphics;
    private students = new Map<Student, Phaser.GameObjects.Image>();
    private enemies = new Map<number, EnemyToken>();
    private soldiers = new Map<number, SnackToken>();
    private snackStrikes = new Map<number, SnackStrike>();
    private studentShots = new Map<Student, StudentShot>();
    private enemyActions = new Map<number, EnemyAction>();
    private particles: ActiveEffect[] = [];
    private accumulator = 0;
    private motionTime = 0;

    preload() {
      const textures = [...STUDENT_IDS, ...ENEMY_IDS, 'exam-rage', ...SNACK_IDS.map((kind) => `snack-${kind}`)];
      for (const kind of SHOP_STUDENT_IDS) {
        for (let level = 2; level <= MAX_UNIT_LEVEL; level++) textures.push(studentTexture(kind, level));
      }
      for (const id of textures) this.load.image(id, art(id));
    }

    create() {
      this.map = this.add.graphics();
      drawNotebook(this.map, battle.stage);
      this.rings = this.add.graphics().setDepth(1);
      this.effects = this.add.graphics().setDepth(5);
      this.resizeBoard();
      this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeBoard, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeBoard, this);
      });
      view.ready();
    }

    private resizeBoard() {
      const bounds = element.getBoundingClientRect();
      const top = Math.ceil(topBar.getBoundingClientRect().bottom - bounds.top + 7);
      const bottom = Math.ceil(bounds.bottom - deck.getBoundingClientRect().top + 7);
      const layout = camera.resize(boardLayout(element.clientWidth, element.clientHeight, top, bottom));
      this.cameras.main.setViewport(0, top, layout.width, layout.playHeight).setOrigin(0, 0);
      this.map.setPosition(layout.portrait ? MAP_HEIGHT : 0, 0).setRotation(layout.portrait ? Math.PI / 2 : 0);
      board.style.setProperty('--board-top', `${top}px`);
      board.style.setProperty('--board-bottom', `${bottom}px`);
      this.projectBoard(layout);
    }

    private projectBoard(layout: BoardLayout) {
      this.layout = layout;
      const { scaleX, scaleY, offsetX, offsetY, zoom, top } = layout;
      this.cameras.main.setZoom(scaleX, scaleY).setScroll(-offsetX / scaleX, -offsetY / scaleY);
      board.style.backgroundSize = `${34 * zoom}px ${34 * zoom}px`;
      board.style.backgroundPosition = `${offsetX}px ${offsetY + (1 - zoom) * top}px`;
      view.layout(layout);
    }

    private drawSoldiers(rings: Phaser.GameObjects.Graphics, frame: MotionFrame) {
      const active = new Set<number>();
      for (const soldier of battle.soldiers) {
        active.add(soldier.id);
        const point = orientPoint(soldier, this.layout);
        let token = this.soldiers.get(soldier.id);
        if (!token) {
          token = createSnackToken(this, soldier);
          this.soldiers.set(soldier.id, token);
        }
        animateSnack(token, soldier, point, frame, this.snackStrikes.get(soldier.id));
        rings.fillStyle(blue, 0.18).fillEllipse(
          point.x, groundY(point.y + 3, snackSize * frame.aspect.y), 19 * frame.aspect.x, 6 * frame.aspect.y,
        );
      }
      for (const [id, token] of this.soldiers) {
        if (active.has(id)) continue;
        token.image.destroy();
        this.soldiers.delete(id);
        this.snackStrikes.delete(id);
      }
    }

    update(_time: number, delta: number) {
      if (!this.rings) return;
      const seconds = Math.min(delta, 80) / 1000;
      let damaged = false;
      if (view.active()) {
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
          if (event.type !== 'shot' && event.type !== 'ink' && event.type !== 'enemy-action' && event.type !== 'snack-strike') continue;
          const effect: ActiveEffect = { ...event, started: this.motionTime };
          this.particles.push(effect);
          if (effect.type === 'shot') {
            const student = battle.students.find((unit) => unit.slot === effect.slot);
            if (student) this.studentShots.set(student, effect);
          } else if (effect.type === 'enemy-action' && battle.enemies.some((enemy) => enemy.id === effect.id)) {
            this.enemyActions.set(effect.id, effect);
          } else if (effect.type === 'snack-strike' && battle.soldiers.some((soldier) => soldier.id === effect.id)) {
            this.snackStrikes.set(effect.id, effect);
          }
        }
        if (events.length) view.events(events);
      }
      const reducedMotion = motionPreference.matches;
      const layout = camera.update(delta / 1000, reducedMotion, damaged);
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
      const mark = view.highlight();
      if (mark) {
        const { x, y } = orientPoint(mark.point, this.layout);
        rings.fillStyle(blue, 0.055).fillCircle(x, y, mark.range);
        rings.lineStyle(1.4, blue, 0.31).strokeCircle(x, y, mark.range);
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

      this.drawSoldiers(rings, frame);
      const activeEnemies = new Set<number>();
      for (const enemy of battle.enemies) {
        const point = orientPoint(pointOnPath(battle.stage, enemy.distance), this.layout);
        const ahead = orientPoint(pointOnPath(battle.stage, enemy.distance + 1), this.layout);
        const { x, y } = point;
        const boss = isExam(enemy.kind);
        const skin = enemy.kind === 'exam' && enemy.phase > 1 ? 'exam-rage' : enemy.kind;
        const elite = enemy.kind === 'armored' || enemy.kind === 'scold';
        const size = boss ? 100 : elite ? 65 : 51;
        rings.fillStyle(0x6e473e, 0.13).fillEllipse(
          x, groundY(y, size * frame.aspect.y), size * frame.aspect.x * 0.52, size * frame.aspect.y * 0.13,
        );
        if (enemy.kind === 'finalExam' && enemy.phase > 1) {
          rings.lineStyle(1.4, ENEMIES.finalExam.color, 0.41).strokeEllipse(x, y + 18, 73, 28);
          if (enemy.phase === 3) rings.strokeEllipse(x, y + 18, 84, 34);
        }
        if (enemy.kind === 'scold' && enemy.hp > 0) {
          const { color, radius } = ENEMIES.scold;
          rings.fillStyle(color, 0.045).fillCircle(x, y, radius);
          rings.lineStyle(1.4, color, 0.37).strokeCircle(x, y, radius);
        }
        activeEnemies.add(enemy.id);
        let token = this.enemies.get(enemy.id);
        if (!token) {
          token = createEnemyToken(this, enemy.kind, skin, size, elite ? 4 : 3);
          this.enemies.set(enemy.id, token);
        }
        if (token.body.texture.key !== skin) token.body.setTexture(skin).setDisplaySize(size, size);
        animateEnemy(token, enemy, point, ahead, size, frame, this.enemyActions.get(enemy.id));
        if (enemy.slow > 0) rings.lineStyle(1.65, blue, 0.44).strokeEllipse(x, y + 12, 35, 13);
        if (enemy.hp < enemy.maxHp && !boss) {
          const width = 23;
          const barY = y - size / 2 - 4;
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

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: element,
    width: element.clientWidth,
    height: element.clientHeight,
    scale: { mode: Phaser.Scale.RESIZE },
    transparent: true,
    scene: [Classroom],
    audio: { noAudio: true },
    banner: false,
    render: { antialias: true },
  });
  return () => {
    camera.destroy();
    game.destroy(true);
  };
}
