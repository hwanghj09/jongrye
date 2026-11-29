import Phaser from 'phaser';
import { art, ENEMY_IDS, MAP_HEIGHT, MAP_WIDTH, PATH, POSITIONS, STUDENT_IDS, STUDENTS } from '../data';
import { pointOnPath, stepBattle, studentStats, type Battle, type BattleEvent, type Point } from './battle';

type ViewEvent = Extract<BattleEvent, { type: 'ink' | 'shot' }>;
interface BattleView {
  active(): boolean;
  speed(): number;
  highlight(): { point: Point; range: number } | null;
  ready(): void;
  events(events: BattleEvent[]): void;
}

const paperColor = 0xf3f1e9;
const blue = 0x2d4892;
const graphite = 0x484947;

function edge(side: 1 | -1): Point[] {
  return PATH.map((point, index) => {
    const a = PATH[index - 1];
    const b = PATH[index + 1];
    const offset = (from: Point, to: Point) => ({
      x: 28 * side * Math.sign(from.y - to.y),
      y: 28 * side * Math.sign(to.x - from.x),
    });
    const left = a ? offset(a, point) : { x: 0, y: 0 };
    const right = b ? offset(point, b) : { x: 0, y: 0 };
    return { x: point.x + left.x + right.x, y: point.y + left.y + right.y };
  });
}

function drawNotebook(canvas: Phaser.GameObjects.Graphics) {
  const random = new Phaser.Math.RandomDataGenerator(['classroom-1']);
  canvas.fillStyle(paperColor).fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  for (let x = 18; x < MAP_WIDTH; x += 33) {
    canvas.lineStyle(0.85, 0x564d4e, (x - 18) % 165 === 0 ? 0.28 : 0.19);
    canvas.lineBetween(x, 0, x, MAP_HEIGHT);
  }
  for (let y = 14; y < MAP_HEIGHT; y += 33) {
    canvas.lineStyle(0.85, 0x564d4e, (y - 14) % 165 === 0 ? 0.28 : 0.19);
    canvas.lineBetween(0, y, MAP_WIDTH, y);
  }
  for (let index = 0; index < 720; index++) {
    canvas.fillStyle(0x6b5f51, random.realInRange(0.025, 0.09));
    canvas.fillCircle(random.between(0, MAP_WIDTH), random.between(0, MAP_HEIGHT), random.realInRange(0.3, 0.85));
  }

  const a = edge(1);
  const b = edge(-1);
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

  for (const distance of [165, 398, 637, 880, 1133, 1370, 1532]) {
    const p = pointOnPath(distance);
    const next = pointOnPath(distance + 12);
    const x = (next.x - p.x) / 12;
    const y = (next.y - p.y) / 12;
    canvas.lineStyle(1.8, 0x8e3e40, 0.31);
    canvas.strokePoints([
      { x: p.x - 5 * x + 5 * y, y: p.y - 5 * y - 5 * x },
      { x: p.x + 4 * x, y: p.y + 4 * y },
      { x: p.x - 5 * x - 5 * y, y: p.y - 5 * y + 5 * x },
    ]);
  }

  const desks = [
    [109, 49], [236, 51], [389, 65], [493, 63], [864, 63], [929, 66],
    [381, 159], [110, 390], [193, 466], [296, 491], [586, 454], [680, 459],
    [923, 280], [918, 332],
  ];
  for (const [x, y] of desks) {
    canvas.lineStyle(1.04, 0x3c4762, 0.46);
    canvas.strokePoints([{ x: x - 26, y: y - 11 }, { x: x + 25, y: y - 12 },
      { x: x + 26, y: y + 11 }, { x: x - 25, y: y + 10 }], true);
    canvas.strokePoints([{ x: x - 11, y: y + 14 }, { x: x - 10, y: y + 26 },
      { x: x + 11, y: y + 27 }, { x: x + 12, y: y + 14 }], true);
    canvas.lineBetween(x - 19, y + 7, x + 19, y + 6);
    canvas.lineBetween(x + 11, y - 7, x + 17, y - 7);
  }
  canvas.lineStyle(1.4, blue, 0.49).strokePoints([
    { x: 31, y: 497 }, { x: 31, y: 472 }, { x: 62, y: 472 }, { x: 61, y: 498 }, { x: 33, y: 497 },
    { x: 45, y: 476 }, { x: 53, y: 483 }, { x: 46, y: 491 },
  ]);
  canvas.lineStyle(1.4, blue, 0.47);
  for (let index = 0; index < 10; index++) {
    const y = 394 + index * 5;
    canvas.lineBetween(965, y, 973, y + 6);
  }
}

export function mountBattle(element: HTMLElement, battle: Battle, view: BattleView): () => void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step = 1 / 45;

  class Classroom extends Phaser.Scene {
    private rings!: Phaser.GameObjects.Graphics;
    private effects!: Phaser.GameObjects.Graphics;
    private students = new Map<number, Phaser.GameObjects.Image>();
    private enemies = new Map<number, Phaser.GameObjects.Image>();
    private particles: { event: ViewEvent; time: number }[] = [];
    private accumulator = 0;
    private motionTime = 0;

    preload() {
      for (const id of [...STUDENT_IDS, ...ENEMY_IDS, 'exam-rage']) this.load.image(id, art(id));
    }

    create() {
      drawNotebook(this.add.graphics());
      const font = { fontFamily: 'Malgun Gothic, Apple SD Gothic Neo, sans-serif', fontSize: '13px', color: '#614849' };
      this.add.text(22, 87, '입구', font).setAlpha(0.85);
      this.add.text(973, 461, '방어선', { ...font, color: '#324d8f' }).setOrigin(1, 0);
      this.rings = this.add.graphics().setDepth(1);
      this.effects = this.add.graphics().setDepth(5);
      view.ready();
    }

    update(_time: number, delta: number) {
      if (!this.rings) return;
      const seconds = Math.min(delta, 80) / 1000;
      if (view.active()) {
        this.motionTime += seconds;
        this.accumulator += seconds * view.speed();
        const events: BattleEvent[] = [];
        while (this.accumulator >= step && battle.mode === 'wave') {
          events.push(...stepBattle(battle, step));
          this.accumulator -= step;
        }
        if (battle.mode !== 'wave') this.accumulator = 0;
        for (const data of events) {
          if (data.type === 'shot' || data.type === 'ink') this.particles.push({ event: data, time: 0 });
        }
        if (events.length) view.events(events);
      }
      this.drawBoard();
      this.drawEffects(view.active() ? seconds : 0);
    }

    private drawBoard() {
      const rings = this.rings.clear();
      const mark = view.highlight();
      if (mark) {
        rings.fillStyle(blue, 0.055).fillCircle(mark.point.x, mark.point.y, mark.range);
        rings.lineStyle(1.4, blue, 0.31).strokeCircle(mark.point.x, mark.point.y, mark.range);
      }
      const activeStudents = new Set<number>();
      for (const unit of battle.students) {
        const { x, y } = POSITIONS[unit.slot];
        const stats = studentStats(unit);
        activeStudents.add(unit.slot);
        rings.fillStyle(0x30457d, 0.11).fillEllipse(x, y + 13, 49, 18);
        rings.lineStyle(1.25, blue, 0.59).strokeEllipse(x, y + 12, 53, 21);
        let token = this.students.get(unit.slot);
        if (!token) {
          token = this.add.image(x, y - 6, unit.kind).setDepth(2).setDisplaySize(60, 60);
          this.students.set(unit.slot, token);
        }
        if (token.texture.key !== unit.kind) token.setTexture(unit.kind).setDisplaySize(60, 60);
        token.setAlpha(unit.stunned > 0 ? 0.48 : 1);
        if (unit.hp < stats.hp) {
          rings.fillStyle(0x9199a9).fillRect(x - 16, y + 22, 32, 3);
          rings.fillStyle(blue).fillRect(x - 16, y + 22, 32 * unit.hp / stats.hp, 3);
        }
        if (unit.level > 1) {
          for (let notch = 0; notch < unit.level - 1; notch++) {
            rings.fillStyle(blue, 0.83).fillCircle(x - 5 + 10 * notch, y + 30, 2.5);
          }
        }
      }
      for (const [slot, token] of this.students) {
        if (!activeStudents.has(slot)) {
          token.destroy();
          this.students.delete(slot);
        }
      }

      const activeEnemies = new Set<number>();
      for (const enemy of battle.enemies) {
        const { x, y } = pointOnPath(enemy.distance);
        const boss = enemy.kind === 'exam';
        const skin = boss && enemy.phase > 1 ? 'exam-rage' : enemy.kind;
        const size = boss ? 100 : 51;
        activeEnemies.add(enemy.id);
        let token = this.enemies.get(enemy.id);
        if (!token) {
          token = this.add.image(x, y, skin).setDepth(3).setDisplaySize(size, size);
          this.enemies.set(enemy.id, token);
        }
        if (token.texture.key !== skin) token.setTexture(skin).setDisplaySize(size, size);
        const bob = reducedMotion ? 0 : Math.sin(this.motionTime * (boss ? 7 : 12) + enemy.id) * (boss ? 2 : 1.7);
        token.setPosition(x, y - 6 + bob);
        if (enemy.slow > 0) rings.lineStyle(1.65, blue, 0.44).strokeEllipse(x, y + 12, 35, 13);
        if (enemy.hp < enemy.maxHp && !boss) {
          const width = 23;
          rings.fillStyle(0xbfada7, 0.85).fillRect(x - width / 2, y - 29, width, 2.7);
          rings.fillStyle(0xa23535).fillRect(x - width / 2, y - 29, width * enemy.hp / enemy.maxHp, 2.7);
        }
      }
      for (const [id, token] of this.enemies) {
        if (!activeEnemies.has(id)) {
          token.destroy();
          this.enemies.delete(id);
        }
      }
    }

    private drawEffects(delta: number) {
      const ink = this.effects.clear();
      for (const particle of this.particles) {
        particle.time += delta;
        const { event, time } = particle;
        const t = Math.min(1, time / 0.25);
        if (event.type === 'shot') {
          const color = STUDENTS[event.kind].color;
          const { from, to } = event;
          const x = Phaser.Math.Linear(from.x, to.x, t);
          const y = Phaser.Math.Linear(from.y - 7, to.y - 5, t);
          const length = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
          const dx = (to.x - from.x) / length;
          const dy = (to.y - from.y) / length;
          ink.lineStyle(event.kind === 'honor' ? 2.9 : 1.8, color, 0.85 - 0.4 * t);
          ink.lineBetween(x - 18 * dx, y - 18 * dy, x, y);
          if (event.kind === 'athletics') ink.fillStyle(color, 0.9).fillCircle(x, y, 4);
          else ink.fillStyle(color, 0.9).fillTriangle(x + 4 * dx, y + 4 * dy, x - 5 * dx - 3 * dy, y - 5 * dy + 3 * dx, x - 4 * dx + 3 * dy, y - 4 * dy - 3 * dx);
        } else if (!reducedMotion) {
          const size = 5 + 12 * t;
          const { x, y } = event.at;
          ink.lineStyle(1.4, event.color, (1 - t) * 0.8).strokeCircle(x, y, size * 0.72);
          for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI / 3 + 0.35;
            ink.lineBetween(x + Math.cos(angle) * size * 0.7, y + Math.sin(angle) * size * 0.7,
              x + Math.cos(angle) * size * 1.25, y + Math.sin(angle) * size * 1.25);
          }
        }
      }
      this.particles = this.particles.filter((particle) => particle.time < 0.25);
    }
  }

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: element,
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    backgroundColor: paperColor,
    scene: [Classroom],
    audio: { noAudio: true },
    banner: false,
    render: { antialias: true },
  });
  return () => game.destroy(true);
}
