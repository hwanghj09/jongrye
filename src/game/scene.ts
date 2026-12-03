import Phaser from 'phaser';
import {
  art, chairBraced, chapterOf, ENEMIES, ENEMY_IDS, enemyDefense, isExam, mapOfChapter, MAX_UNIT_LEVEL, UPGRADEABLE_STUDENT_IDS,
  STUDENT_IDS, STUDENTS, studentTexture, tapeMotion, pitchTimerMotion, type Point,
} from '../data';
import { ASSIGNMENT_URGENT_AGE, breadGuardPoint, breadGuardStats, MIDTERM_AURA, pointOnPath, remainingLatches, routePoint, stepBattle, studentKind, SYNERGIES, synergyLinks, type Battle, type BattleEvent, type Enemy, type Student } from './battle';
import {
  animateEnemy, animateStudent, createAllyToken, createEnemyToken, drawBattleEffect, groundY,
  type ActiveEffect, type EnemyAction, type EnemyToken, type MotionFrame, type StudentShot,
} from './animation';
import { BattleCamera } from './camera';
import { boardLayout, orientPoint, type BoardLayout } from './layout';
import { SNACK_SKILLS } from './snack-skills';
import { drawNotebook, NOTEBOOK_MARGIN } from './notebook';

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

export function mountBattle(element: HTMLElement, battle: Battle, view: BattleView): () => void {
  const step = 1 / 45;
  const battlefield = mapOfChapter(battle.chapter, battle.wave);
  const { positions } = battlefield;
  const board = element.parentElement!;
  const topBar = board.querySelector<HTMLElement>('.battle-top')!;

  class Classroom extends Phaser.Scene {
    private map!: Phaser.GameObjects.Image;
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
      const notebook = drawNotebook(battlefield, chapterOf(battle.chapter).map);
      this.textures.addCanvas('battle-notebook', notebook);
      this.map = this.add.image(0, 0, 'battle-notebook').setOrigin(0);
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
      this.map.setPosition(layout.portrait ? layout.mapHeight + NOTEBOOK_MARGIN : -NOTEBOOK_MARGIN, -NOTEBOOK_MARGIN)
        .setRotation(layout.portrait ? Math.PI / 2 : 0);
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
        if (events.length) {
          view.events(events);
          if (events.some(({ type }) => type === 'trip-leg')) return;
        }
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
