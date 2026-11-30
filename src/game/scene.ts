import Phaser from 'phaser';
import {
  art, ENEMIES, ENEMY_IDS, enemyDefense, isExam, mapOfChapter, mapPaths, MAP_WIDTH, MAX_UNIT_LEVEL, UPGRADEABLE_STUDENT_IDS, SNACK_IDS, CHAPTERS,
  STUDENT_IDS, STUDENTS, studentTexture, type Point,
} from '../data';
import { ASSIGNMENT_URGENT_AGE, breadGuardPoint, breadGuardStats, MIDTERM_AURA, pointOnPath, routePoint, snackProfile, stepBattle, studentKind, SYNERGIES, synergyLinks, type Battle, type BattleEvent } from './battle';
import { boardLayout, orientPoint, type BoardLayout } from './layout';
import { SNACK_SKILLS } from './snack-skills';

type ViewEvent = Extract<BattleEvent, { type: 'ink' | 'shot' | 'splash' }>;
interface BattleView {
  active(): boolean;
  speed(): number;
  reducedMotion(): boolean;
  highlight(): { point: Point; range: number } | null;
  layout(layout: BoardLayout): void;
  ready(): void;
  events(events: BattleEvent[]): void;
}

const blue = 0x2d4892;
const graphite = 0x484947;
const SHOT_FLIGHT = 0.055;
const SHOT_DURATION = 0.16;
const MAX_MAP_ZOOM = 2;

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

function drawRoute(canvas: Phaser.GameObjects.Graphics, path: readonly Point[], chapter: number, lane: number) {
  const random = new Phaser.Math.RandomDataGenerator([`${CHAPTERS[chapter].map}-${lane}`]);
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
    const p = pointOnPath(chapter, distance, lane);
    const next = pointOnPath(chapter, distance + 12, lane);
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

function drawNotebook(canvas: Phaser.GameObjects.Graphics, chapter: number) {
  const battlefield = mapOfChapter(chapter);
  for (const [lane, path] of mapPaths(battlefield).entries()) {
    const join = lane === 0 ? path.length - 1 : path.findIndex((point) => battlefield.path.includes(point));
    drawRoute(canvas, path.slice(0, join + 1), chapter, lane);
  }
  const map = CHAPTERS[chapter].map;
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
  const battlefield = mapOfChapter(battle.chapter);
  const { positions } = battlefield;
  const board = element.parentElement!;
  const topBar = board.querySelector<HTMLElement>('.battle-top')!;
  const viewport = { zoom: 1, x: 0.5, y: 0.5 };

  class Classroom extends Phaser.Scene {
    private map!: Phaser.GameObjects.Graphics;
    private layout!: BoardLayout;
    private rings!: Phaser.GameObjects.Graphics;
    private effects!: Phaser.GameObjects.Graphics;
    private students = new Map<number, Phaser.GameObjects.Image>();
    private enemies = new Map<number, Phaser.GameObjects.Image>();
    private soldiers = new Map<number, Phaser.GameObjects.Image>();
    private guards = new Map<number, Phaser.GameObjects.Image>();
    private snackHits = new Map<number, { to: Point; at: number }>();
    private particles: { event: ViewEvent; time: number }[] = [];
    private accumulator = 0;
    private motionTime = 0;

    preload() {
      const textures = [...STUDENT_IDS, ...ENEMY_IDS, 'exam-rage', 'assignment-urgent', ...SNACK_IDS.map((kind) => `snack-${kind}`)];
      for (const kind of UPGRADEABLE_STUDENT_IDS) {
        for (let level = 2; level <= MAX_UNIT_LEVEL; level++) textures.push(studentTexture(kind, level));
      }
      for (const id of textures) this.load.image(id, art(id));
    }

    create() {
      this.map = this.add.graphics();
      drawNotebook(this.map, battle.chapter);
      this.rings = this.add.graphics().setDepth(1);
      this.effects = this.add.graphics().setDepth(5);
      this.resizeBoard();
      this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeBoard, this);
      const listeners = new AbortController();
      this.bindMapControls(listeners.signal);
      const headerResize = new ResizeObserver(() => this.resizeBoard());
      headerResize.observe(topBar);
      const stopResizing = () => {
        this.scale?.off(Phaser.Scale.Events.RESIZE, this.resizeBoard, this);
        headerResize.disconnect();
        listeners.abort();
      };
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopResizing);
      this.events.once(Phaser.Scenes.Events.DESTROY, stopResizing);
      view.ready();
    }

    private resizeBoard() {
      const camera = this.cameras?.main;
      if (!element.isConnected || !camera) return;
      const bounds = element.getBoundingClientRect();
      const top = topBar.getBoundingClientRect().bottom - bounds.top + 7;
      board.style.setProperty('--battle-top-end', `${top}px`);
      const bottom = Number.parseFloat(getComputedStyle(board).paddingBottom);
      this.layout = boardLayout(bounds.width, bounds.height, top, bottom, battlefield, viewport);
      const { scaleX, scaleY, offsetX, offsetY, portrait } = this.layout;
      camera.setOrigin(0, 0).setZoom(scaleX, scaleY).setScroll(-offsetX / scaleX, -offsetY / scaleY);
      this.map.setPosition(portrait ? this.layout.mapHeight : 0, 0).setRotation(portrait ? Math.PI / 2 : 0);
      view.layout(this.layout);
    }

    private bindMapControls(signal: AbortSignal) {
      const controls = board.querySelector<HTMLElement>('.map-zoom')!;
      const out = controls.querySelector<HTMLButtonElement>('[data-map-zoom="out"]')!;
      const reset = controls.querySelector<HTMLButtonElement>('[data-map-zoom="reset"]')!;
      const zoomIn = controls.querySelector<HTMLButtonElement>('[data-map-zoom="in"]')!;
      const setZoom = (value: number) => {
        viewport.zoom = Phaser.Math.Clamp(value, 1, MAX_MAP_ZOOM);
        if (viewport.zoom === 1) viewport.x = viewport.y = 0.5;
        board.classList.toggle('map-pannable', viewport.zoom > 1);
        reset.textContent = `${viewport.zoom * 100}%`;
        reset.setAttribute('aria-label', `지도 ${reset.textContent}, 전체 보기`);
        out.setAttribute('aria-disabled', String(viewport.zoom === 1));
        zoomIn.setAttribute('aria-disabled', String(viewport.zoom === MAX_MAP_ZOOM));
        this.resizeBoard();
      };
      const pan = (dx: number, dy: number) => {
        if (viewport.zoom === 1) return;
        const { width, height, top, bottom } = this.layout;
        viewport.x = Phaser.Math.Clamp(viewport.x - dx / (width * (viewport.zoom - 1)), 0, 1);
        viewport.y = Phaser.Math.Clamp(viewport.y - dy / (Math.max(1, height - top - bottom) * (viewport.zoom - 1)), 0, 1);
        this.resizeBoard();
      };
      out.addEventListener('click', () => setZoom(viewport.zoom - 0.25), { signal });
      reset.addEventListener('click', () => setZoom(1), { signal });
      zoomIn.addEventListener('click', () => setZoom(viewport.zoom + 0.25), { signal });
      [out, reset, zoomIn].forEach((button) => { button.disabled = false; });
      setZoom(1);
      const directions: Readonly<Record<string, readonly [number, number]>> = {
        ArrowLeft: [45, 0], ArrowRight: [-45, 0], ArrowUp: [0, 45], ArrowDown: [0, -45],
      };
      controls.addEventListener('keydown', (event) => {
        const direction = directions[event.key];
        if (!direction || viewport.zoom === 1) return;
        event.preventDefault();
        event.stopPropagation();
        pan(...direction);
      }, { signal });
      let dragging: { id: number; x: number; y: number } | undefined;
      element.addEventListener('pointerdown', (event) => {
        if (viewport.zoom === 1 || event.button !== 0 || dragging) return;
        dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
        element.setPointerCapture(event.pointerId);
      }, { signal });
      element.addEventListener('pointermove', (event) => {
        if (!dragging || event.pointerId !== dragging.id) return;
        pan(event.clientX - dragging.x, event.clientY - dragging.y);
        dragging.x = event.clientX;
        dragging.y = event.clientY;
      }, { signal });
      element.addEventListener('lostpointercapture', () => { dragging = undefined; }, { signal });
    }

    private sizeToken(token: Phaser.GameObjects.Image, size: number) {
      const { scaleX, scaleY } = this.layout;
      const diameter = size * Math.min(scaleX, scaleY);
      const width = diameter / scaleX;
      const height = diameter / scaleY;
      if (token.displayWidth !== width || token.displayHeight !== height) token.setDisplaySize(width, height);
    }

    private drawSoldiers(rings: Phaser.GameObjects.Graphics, reducedMotion: boolean) {
      const active = new Set<number>();
      for (const soldier of battle.soldiers) {
        active.add(soldier.id);
        const { x, y } = orientPoint(soldier, this.layout);
        let token = this.soldiers.get(soldier.id);
        if (!token) {
          token = this.add.image(x, y, `snack-${soldier.kind}`).setDepth(2);
          this.soldiers.set(soldier.id, token);
        }
        const hit = this.snackHits.get(soldier.id);
        let lungeX = 0;
        let lungeY = 0;
        if (hit) {
          const age = (this.motionTime - hit.at) / 0.18;
          if (age >= 1) this.snackHits.delete(soldier.id);
          else {
            const to = orientPoint(hit.to, this.layout);
            const stride = Math.sin(age * Math.PI) * 0.24;
            lungeX = (to.x - x) * stride;
            lungeY = (to.y - y) * stride;
            rings.lineStyle(1.7, blue, (1 - age) * 0.8).strokeCircle(to.x, to.y, 6 + age * 8);
          }
        }
        if (reducedMotion) { lungeX = 0; lungeY = 0; }
        this.sizeToken(token, 35);
        token.setPosition(x + lungeX, y - 3 + lungeY).setAlpha(Math.min(1, soldier.lifetime / 0.55));
        rings.fillStyle(blue, 0.18).fillEllipse(x, y + 11, 19, 6);
      }
      for (const [id, token] of this.soldiers) {
        if (active.has(id)) continue;
        token.destroy();
        this.soldiers.delete(id);
        this.snackHits.delete(id);
      }
    }

    private drawGuards(rings: Phaser.GameObjects.Graphics) {
      const active = new Set<number>();
      for (const guard of battle.guards) {
        const owner = battle.students.find((unit) => unit.slot === guard.slot);
        const stats = owner && breadGuardStats(owner);
        if (!stats) continue;
        const id = guard.slot * MAX_UNIT_LEVEL + guard.post;
        active.add(id);
        const { x, y } = orientPoint(breadGuardPoint(battle.chapter, guard), this.layout);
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
      if (view.active()) {
        this.motionTime += seconds;
        const mode = battle.mode;
        this.accumulator += seconds * (mode === 'wave' ? view.speed() : 1);
        const events: BattleEvent[] = [];
        while (this.accumulator >= step && battle.mode === mode) {
          events.push(...stepBattle(battle, step));
          this.accumulator -= step;
        }
        if (battle.mode !== mode) this.accumulator = 0;
        for (const event of events) {
          if (event.type === 'snack-strike') this.snackHits.set(event.id, { to: event.to, at: this.motionTime });
          else if (event.type === 'shot' || event.type === 'ink' || event.type === 'splash') this.particles.push({ event, time: 0 });
        }
        if (events.length) view.events(events);
      }
      const reducedMotion = view.reducedMotion();
      this.drawBoard(reducedMotion);
      this.drawEffects(view.active() ? seconds : 0, reducedMotion);
    }

    private drawBoard(reducedMotion: boolean) {
      const rings = this.rings.clear();
      const notesSlot = battle.snacks.notesSlot;
      if (notesSlot !== undefined && battle.mode === 'wave') {
        const { x, y } = orientPoint(positions[notesSlot], this.layout);
        rings.fillStyle(0x39724f, 0.07).fillCircle(x, y, SNACK_SKILLS.notes.range);
        rings.lineStyle(1.6, 0x39724f, 0.65).strokeCircle(x, y, SNACK_SKILLS.notes.range);
      }
      const mark = view.highlight();
      if (mark) {
        const { x, y } = orientPoint(mark.point, this.layout);
        rings.fillStyle(blue, 0.055).fillCircle(x, y, mark.range);
        rings.lineStyle(1.4, blue, 0.31).strokeCircle(x, y, mark.range);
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
      const activeStudents = new Set<number>();
      for (const unit of battle.students) {
        const { x, y } = orientPoint(positions[unit.slot], this.layout);
        activeStudents.add(unit.slot);
        rings.fillStyle(0x30457d, 0.11).fillEllipse(x, y + 13, 49, 18);
        rings.lineStyle(1.25, blue, 0.59).strokeEllipse(x, y + 12, 53, 21);
        const skin = studentTexture(studentKind(unit), unit.level);
        let token = this.students.get(unit.slot);
        if (!token) {
          token = this.add.image(x, y - 6, skin).setDepth(2);
          this.students.set(unit.slot, token);
        }
        if (token.texture.key !== skin) token.setTexture(skin);
        this.sizeToken(token, 60);
        token.setPosition(x, y - 6);
        token.setAlpha(unit.stunned > 0 ? 0.48 : 1);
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

      this.drawSoldiers(rings, reducedMotion);
      this.drawGuards(rings);
      for (const trap of battle.traps) {
        const { x, y } = orientPoint(routePoint(battle.chapter, trap), this.layout);
        rings.fillStyle(0xf4edd8, 0.94).fillCircle(x, y, 10);
        rings.lineStyle(1.6, STUDENTS.prankMaster.color, 0.86).strokeCircle(x, y, 10);
        rings.lineBetween(x - 4, y - 4, x + 4, y + 4).lineBetween(x + 4, y - 4, x - 4, y + 4);
      }
      const activeEnemies = new Set<number>();
      for (const enemy of battle.enemies) {
        const { x, y } = orientPoint(routePoint(battle.chapter, enemy), this.layout);
        const boss = isExam(enemy.kind);
        const urgent = enemy.kind === 'assignment' && enemy.age >= ASSIGNMENT_URGENT_AGE;
        const skin = urgent ? 'assignment-urgent' : enemy.kind === 'exam' && enemy.phase > 1 ? 'exam-rage' : enemy.kind;
        const elite = enemy.kind === 'armored' || enemy.kind === 'scold' || enemy.kind === 'brash' || enemy.kind === 'record' || enemy.kind === 'schedule';
        const size = boss ? 100 : elite ? 65 : enemy.kind === 'answerScrap' ? 32 : 51;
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
        activeEnemies.add(enemy.id);
        let token = this.enemies.get(enemy.id);
        if (!token) {
          token = this.add.image(x, y, skin).setDepth(boss || elite ? 4 : 3);
          this.enemies.set(enemy.id, token);
        }
        if (token.texture.key !== skin) token.setTexture(skin);
        this.sizeToken(token, size);
        const bob = reducedMotion ? 0 : Math.sin(this.motionTime * (boss ? 7 : 12) + enemy.id) * (boss ? 2 : 1.7);
        token.setPosition(x, y - 6 + bob);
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
          const barY = y - size / 2 - 4;
          rings.fillStyle(0xbfada7, 0.85).fillRect(x - width / 2, barY, width, 2.7);
          rings.fillStyle(0xa23535).fillRect(x - width / 2, barY, width * enemy.hp / enemy.maxHp, 2.7);
        }
      }
      for (const [id, token] of this.enemies) {
        if (!activeEnemies.has(id)) {
          token.destroy();
          this.enemies.delete(id);
        }
      }
    }

    private drawEffects(delta: number, reducedMotion: boolean) {
      const ink = this.effects.clear();
      for (const particle of this.particles) {
        particle.time += delta;
        const { event, time } = particle;
        const t = Math.min(1, time / 0.25);
        if (event.type === 'shot') {
          if (snackProfile(event.kind)) continue;
          const flight = reducedMotion ? 1 : Math.min(1, time / SHOT_FLIGHT);
          const fade = 1 - Math.min(1, Math.max(0, time - SHOT_FLIGHT) / (SHOT_DURATION - SHOT_FLIGHT));
          if (fade <= 0) continue;
          const color = STUDENTS[event.kind].color;
          const from = orientPoint(event.from, this.layout);
          const to = orientPoint(event.to, this.layout);
          const x = Phaser.Math.Linear(from.x, to.x, flight);
          const y = Phaser.Math.Linear(from.y - 7, to.y - 5, flight);
          const length = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
          const dx = (to.x - from.x) / length;
          const dy = (to.y - from.y) / length;
          ink.lineStyle(event.kind === 'honor' ? 2.9 : 1.8, color, 0.85 * fade);
          const streak = Math.min(26, length * flight);
          ink.lineBetween(x - streak * dx, y - streak * dy, x, y);
          if (flight === 1 && event.kind !== 'prankMaster') {
            ink.fillStyle(0xffedc1, 0.72 * fade).fillCircle(x, y, 4);
            ink.lineStyle(2, color, 0.82 * fade).strokeCircle(x, y, reducedMotion ? 7 : 7 + 10 * (1 - fade));
          } else if (event.kind === 'troublemaker') {
            ink.fillStyle(color, 0.92).fillPoints([
              { x: x - 6, y: y - 2 }, { x: x - 2, y: y - 6 }, { x: x + 4, y: y - 4 },
              { x: x + 6, y: y + 2 }, { x: x, y: y + 6 }, { x: x - 5, y: y + 3 },
            ], true);
          } else if (event.kind === 'athletics') ink.fillStyle(color, 0.9).fillCircle(x, y, 4);
          else ink.fillStyle(color, 0.9).fillTriangle(x + 4 * dx, y + 4 * dy, x - 5 * dx - 3 * dy, y - 5 * dy + 3 * dx, x - 4 * dx + 3 * dy, y - 4 * dy - 3 * dx);
        } else if (event.type === 'splash') {
          const { x, y } = orientPoint(event.at, this.layout);
          const radius = event.radius * (reducedMotion ? 0.7 : 1 - 0.75 * (1 - t) ** 2);
          ink.fillStyle(event.color, (1 - t) * 0.19).fillCircle(x, y, radius);
          ink.lineStyle(1.45, event.color, (1 - t) * 0.62).strokeCircle(x, y, radius);
          if (!reducedMotion) {
            for (let i = 0; i < 5; i++) {
              const angle = i * 1.31 + 0.38;
              ink.fillCircle(x + Math.cos(angle) * radius * 0.82, y + Math.sin(angle) * radius * 0.82, 2 + radius * (i % 2 ? 0.16 : 0.22));
            }
          }
        } else if (!reducedMotion) {
          const size = 5 + 12 * t;
          const { x, y } = orientPoint(event.at, this.layout);
          ink.lineStyle(1.4, event.color, (1 - t) * 0.8).strokeCircle(x, y, size * 0.72);
          for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI / 3 + 0.35;
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);
            if (event.paper) {
              const px = x + dx * size * 1.25;
              const py = y + dy * size * 1.25;
              ink.fillStyle(0xf9efda, (1 - t) * 0.9).fillTriangle(px - 4, py + 2, px + 3, py + 5, px + dx * 4, py - 4);
              ink.lineBetween(px - 4, py + 2, px + dx * 4, py - 4);
            } else {
              ink.lineBetween(x + dx * size * 0.7, y + dy * size * 0.7, x + dx * size * 1.25, y + dy * size * 1.25);
            }
          }
        }
      }
      this.particles = this.particles.filter(({ event, time }) => time < (event.type === 'shot' ? SHOT_DURATION : 0.25));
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
  return () => game.destroy(true);
}
