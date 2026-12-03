import './styles.css';
import './tutorial.css';
import { GameAudio } from './audio';
import { mountChapterRoute } from './chapter-route';
import { BASE_STUDENT_IDS, chapterOf, ENEMIES, isExam, mapOfChapter, mapPaths, promotionFor, SHOP_STUDENT_IDS, CHAPTERS, STUDENTS, studentUnlocked, type ChapterId, type StudentId } from './data';
import { breadGuardRange, breadGuardPoint, chooseLunch, chooseVacation, deploy, deploymentSlotAllowed, isBreadGuardTower, LUNCH_BONUS, LUNCH_MENU_IDS, maxBattleHp, newBattle, passedMidterm, promote, sell, setTargetPriority, snackSkillUnavailable, startWave, studentKind, studentStats, upgrade, useSnackSkill, type Battle, type BattleEvent, type LunchMenuId, type Student, type VacationPlanId } from './game/battle';
import { branchAvailable, branchLabel, branchParent, BRANCH_IDS, isBranchId } from './game/branches';
import { tripLegAt, TRIP_RULE } from './game/event-chapters';
import { BattleHud, type ActionPreview, type SnackPanel } from './game/hud';
import { defenseStars } from './game/research';
import {
  addCard, availableCopies, cardEffect, cardName, DRAW_PRICE, equippedLevels, mergeCards, rollCard,
  setCardSlot, type ResearchCard, type ResearchDeck,
} from './game/research-cards';
import { ResearchDesk, type CardCopy } from './research-desk';
import { researchCardDetails, researchPage, researchReplacement } from './research-view';
import { cardPose, copySelector, flyToSlot, readCardCopy, ResearchInput } from './research-input';
import { SNACK_SKILL_IDS, SNACK_SKILLS, type SnackSkillId } from './game/snack-skills';
import { BattleTutorial } from './game/tutorial';
import { canBind, clearSave, defaultKeys, keyLabel, loadSave, newSave, parseSaveBackup, SHORTCUTS, SAVE_KEY, writeSave, type Save, type Shortcut, type Volume } from './save';
import { battlePage, catalog, chapterSelect, saveRestorePanel, settingsFields, settingsPage, stageStars, studentCodex } from './views';
import { chapterArt, coin, icon, iconButton, type Icon } from './ui';

type ScreenEntry = 'forward' | 'back' | 'battle';
type Screen = 'home' | 'shop' | 'codex' | 'student-codex' | 'research' | 'settings' | 'battle';
type Panel = 'pause' | 'settings' | 'result' | 'chapter' | 'restore' | 'erase' | 'research-card';
type CardChange =
  | { kind: 'draw' }
  | { kind: 'merge'; source: CardCopy; target: CardCopy }
  | { kind: 'equip'; card: CardCopy; slot?: number; previous?: ResearchCard | null }
  | { kind: 'remove'; slot: number; previous: ResearchCard };

function sameCard(a: ResearchCard | null, b: ResearchCard | null) {
  return a?.type === b?.type && a?.rank === b?.rank;
}
type TowerPanel = 'target' | 'promotion' | null;
type MoraleLeak = Extract<BattleEvent, { type: 'leak' }>;
type BattlePress = { button: HTMLButtonElement; battle: Battle; wave: number; mode: Battle['mode']; intent?: number | string | Student | null };
type PointerPress = BattlePress & { id: number; type: string; x: number; y: number; cancelled: boolean };
const trackedActions = ['slot', 'place', 'confirm-placement', 'choose-lunch', 'sell', 'snack-skill'];
const CARD_ACTIONS = ['card-open', 'card-draw', 'card-equip', 'card-remove', 'card-expand'];
const CARD_INPUT_GAP = 370;
const MAX_SAVE_FILE_BYTES = 1_000_000;

class GameApp {
  private save = loadSave();
  private readonly audio = new GameAudio(this.save.options);
  private readonly motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly screenRoot: HTMLElement;
  private readonly dialog: HTMLDialogElement;
  private readonly announcement: HTMLElement;
  private readonly flipped = new Set<string>();
  private screen: Screen = 'home';
  private panel: Panel | null = null;
  private pendingRestore: Save | null = null;
  private capture: Shortcut | null = null;
  private battle?: Battle;
  private hud?: BattleHud;
  private tutorial?: BattleTutorial;
  private disposeBoard?: () => void;
  private disposeChapterRoute?: () => void;
  private boardReady = false;
  private replaying = false;
  private speed = 1;
  private placementSlot: number | null = null;
  private hoveredChoice: StudentId | null = null;
  private chosenPlacement: StudentId | null = null;
  private keyboardPreview = false;
  private actionPreview: ActionPreview | null = null;
  private inspected: number | null = null;
  private salePending: Student | null = null;
  private selectedEnemy: number | null = null;
  private towerPanel: TowerPanel = null;
  private hovered: number | null = null;
  private snackPanel: SnackPanel = null;
  private lunchHover: LunchMenuId | null = null;
  private lunchTouch: LunchMenuId | null = null;
  private pointerPress?: PointerPress;
  private keyPress?: BattlePress;
  private readonly researchDesk = new ResearchDesk();
  private readonly researchInput: ResearchInput;
  private cardDetails?: { copy: CardCopy; choices?: ResearchDeck['slots'] };
  private lastDraw: ResearchCard | null = null;
  private updatingCards = false;
  private lastCardDraw = -Infinity;
  private toastTimer = 0;
  private storageError = false;

  constructor(root: HTMLElement) {
    root.innerHTML = '<div id="screen"></div><dialog id="panel" aria-labelledby="dialog-title"></dialog><div id="announcement" class="announcement" role="status" aria-live="polite"></div>';
    this.screenRoot = root.querySelector('#screen')!;
    this.dialog = root.querySelector('#panel')!;
    this.announcement = root.querySelector('#announcement')!;
    this.researchInput = new ResearchInput(this.screenRoot, this.researchDesk,
      (source, target) => this.updateCards({ kind: 'merge', source, target }),
      (text) => this.notify(text), (button) => this.inspectCard(button));
    this.applyMotionPreference();
    this.renderScreen(false);

    root.addEventListener('click', (event) => this.onClick(event));
    root.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary) {
        if (this.pointerPress) this.pointerPress.cancelled = true;
        return;
      }
      this.keyboardPreview = false;
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-action]') : null;
      const press = event.button === 0 && this.captureBattlePress(button);
      this.pointerPress = press ? { ...press, id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY, cancelled: false } : undefined;
    });
    document.addEventListener('pointermove', (event) => {
      this.checkPointerMovement(event);
      if (!this.keyboardPreview || event.pointerType === 'touch' || (!event.movementX && !event.movementY)) return;
      this.keyboardPreview = false;
      this.updateHud();
    }, { passive: true });
    document.addEventListener('pointerup', (event) => this.checkPointerMovement(event), { passive: true });
    document.addEventListener('pointercancel', (event) => {
      if (this.pointerPress?.id === event.pointerId) this.pointerPress.cancelled = true;
    });
    root.addEventListener('wheel', () => {
      if (this.pointerPress) this.pointerPress.cancelled = true;
    }, { passive: true });
    root.addEventListener('input', (event) => this.onVolume(event));
    root.addEventListener('change', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.id === 'save-file') void this.readSaveFile(input);
      if (input.hasAttribute('data-reduce-motion')) {
        this.capture = null;
        this.refreshBindings();
        this.save.options.reduceMotion = input.checked;
        this.applyMotionPreference();
        this.persist();
      }
    });
    this.motionPreference.addEventListener('change', () => this.applyMotionPreference());
    root.addEventListener('pointerover', (event) => this.onHover(event));
    root.addEventListener('pointerout', (event) => this.onHover(event));
    root.addEventListener('focusin', (event) => this.onHover(event));
    root.addEventListener('focusout', (event) => this.onHover(event));
    document.addEventListener('keydown', (event) => this.onKey(event));
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.backPanel();
    });
    document.addEventListener('visibilitychange', () => this.audio.visibility(document.hidden));
    window.addEventListener('storage', (event) => {
      if (event.storageArea !== localStorage || event.key !== SAVE_KEY) return;
      this.save = loadSave();
      if (this.screen === 'research' && !this.updatingCards) this.refreshResearch();
    });
  }

  private applyMotionPreference() {
    document.documentElement.toggleAttribute('data-reduced-motion', this.save.options.reduceMotion || this.motionPreference.matches);
  }

  private renderScreen(focus = true, entry?: ScreenEntry) {
    this.researchInput.cancel();
    this.researchDesk.unmount();
    this.disposeChapterRoute?.();
    this.disposeChapterRoute = undefined;
    if (this.screen === 'home') {
      this.screenRoot.innerHTML = chapterSelect(this.save);
      this.disposeChapterRoute = mountChapterRoute(this.screenRoot, () => {
        delete this.save.revealChapter;
        this.persist();
      });
    }
    if (this.screen === 'shop' || this.screen === 'codex') this.screenRoot.innerHTML = catalog(this.screen, this.save, this.flipped);
    if (this.screen === 'student-codex') this.screenRoot.innerHTML = studentCodex(this.save, this.flipped);
    if (this.screen === 'research') {
      const { cards, total } = this.researchDesk.sync(this.save.deck);
      this.screenRoot.innerHTML = researchPage(this.save, this.lastDraw, cards, total);
      this.researchDesk.mount(this.screenRoot);
    }
    if (this.screen === 'settings') this.screenRoot.innerHTML = settingsPage(this.save.options, this.capture);
    if (this.screen === 'battle' && this.battle) {
      this.screenRoot.innerHTML = battlePage(this.battle);
      this.hud = new BattleHud(this.screenRoot, this.battle.chapter, this.battle.wave);
      if (this.battle.chapter === 0) this.tutorial = new BattleTutorial(this.screenRoot);
      this.updateHud();
    }
    if (entry) this.screenRoot.firstElementChild?.setAttribute('data-screen-entry', entry);
    if (focus) this.screenRoot.querySelector<HTMLElement>('[data-screen-title]')?.focus({ preventScroll: true });
  }

  private navigate(screen: Exclude<Screen, 'battle'>) {
    const changed = screen !== this.screen;
    if (changed) this.flipped.clear();
    this.capture = null;
    this.screen = screen;
    this.renderScreen(true, changed ? (screen === 'home' ? 'back' : 'forward') : undefined);
    window.scrollTo(0, 0);
    this.updateMusic();
  }

  private persist() {
    if (!writeSave(this.save) && !this.storageError) {
      this.storageError = true;
      this.notify('이 브라우저에서 진행 상황을 저장할 수 없습니다.');
    }
  }

  private notify(message: string) {
    window.clearTimeout(this.toastTimer);
    const target = this.dialog.open ? this.dialog.querySelector<HTMLElement>('.panel-feedback') ?? this.announcement : this.announcement;
    if (target !== this.announcement) {
      this.announcement.classList.remove('visible');
      this.announcement.textContent = '';
    }
    target.textContent = message;
    target.classList.add('visible');
    this.toastTimer = window.setTimeout(() => {
      target.classList.remove('visible');
      target.textContent = '';
    }, 2700);
  }

  private clearToast() {
    this.announcement.classList.remove('visible');
    this.announcement.textContent = '';
  }

  private isBattleActive() {
    return this.battle?.mode === 'ready' || this.battle?.mode === 'wave';
  }

  private releaseBoard() {
    this.disposeBoard?.();
    this.disposeBoard = undefined;
    this.hud = undefined;
    this.tutorial = undefined;
    this.battle = undefined;
    this.boardReady = false;
    this.actionPreview = null;
    this.selectedEnemy = null;
    this.keyboardPreview = false;
    this.lunchHover = this.lunchTouch = null;
    this.pointerPress = this.keyPress = undefined;
  }

  private begin(chapter: ChapterId, replaying = false) {
    this.releaseBoard();
    this.hidePanel();
    const battle = newBattle(chapter, 0, equippedLevels(this.save.deck));
    this.battle = battle;
    this.replaying = typeof chapter === 'number' && replaying;
    this.speed = 1;
    this.placementSlot = null;
    this.hoveredChoice = null;
    this.chosenPlacement = null;
    this.inspectSlot(null);
    this.hovered = null;
    this.snackPanel = null;
    this.screen = 'battle';
    this.renderScreen(true, 'battle');
    this.updateMusic();
    window.scrollTo(0, 0);

    if (!replaying || tripLegAt(chapter, 0)) {
      const { story } = chapterOf(chapter);
      const main = typeof chapter === 'number';
      this.showPanel('chapter', main ? '방어 시작' : branchLabel(chapter), `<div class="chapter-intro">${chapterArt(chapter)}
        <p class="panel-note">${story}</p></div>
        <div class="panel-actions">${iconButton('resume', 'play', '방어 시작', 'primary')}</div>`, false, main ? 'map' : undefined);
    }

    this.mountBoard(battle);
  }

  private mountBoard(battle: Battle) {
    const canvas = this.screenRoot.querySelector<HTMLElement>('#game-canvas')!;
    void import('./game/scene').then(({ mountBattle }) => {
      if (this.battle !== battle || !canvas.isConnected) return;
      this.disposeBoard = mountBattle(canvas, battle, {
        active: () => this.battle === battle && canvas.isConnected && this.isBattleActive() && !this.panel && !document.hidden,
        tutorialActive: () => this.tutorial?.active ?? false,
        speed: () => this.speed,
        reducedMotion: () => document.documentElement.hasAttribute('data-reduced-motion'),
        layout: (layout) => {
          if (this.battle !== battle || !canvas.isConnected) return;
          this.hud?.resize(layout);
          this.updateTutorial();
        },
        ready: () => {
          if (this.battle !== battle || !canvas.isConnected) return;
          this.boardReady = true;
          this.screenRoot.querySelector('#board-loading')?.remove();
          this.updateHud();
        },
        events: (events) => {
          if (this.battle === battle && canvas.isConnected) this.battleEvents(events);
        },
        inspectEnemy: (id) => this.battle === battle && this.inspectEnemy(id),
        selectedEnemy: () => this.selectedEnemy,
      });
    }).catch(() => {
      if (this.battle !== battle || !canvas.isConnected) return;
      const loading = this.screenRoot.querySelector('#board-loading');
      if (loading) loading.textContent = '지도를 불러오지 못했습니다. 메뉴로 나갔다가 다시 열어 주세요.';
    });
  }

  private selectChapter(chapter: number) {
    if (this.screen !== 'home' || this.panel || !Number.isInteger(chapter) || !CHAPTERS[chapter] || chapter > this.save.cleared) return;
    this.begin(chapter, chapter < this.save.cleared);
  }

  private selectBranch(id: unknown) {
    if (this.screen !== 'home' || this.panel || !isBranchId(id) || !branchAvailable(id, this.save)) return;
    this.begin(id);
  }

  private exitBattle() {
    const fromBranch = typeof this.battle?.chapter === 'string';
    this.releaseBoard();
    this.hidePanel();
    this.navigate('home');
    if (fromBranch) {
      const chapter = Math.min(this.save.cleared, CHAPTERS.length - 1);
      const main = this.screenRoot.querySelector<HTMLElement>(`[data-action="select-chapter"][data-chapter="${chapter}"]`);
      main?.focus();
      main?.scrollIntoView({ block: 'center' });
    }
  }

  private updateHud() {
    if (!this.battle || !this.hud) return;
    if (this.battle.mode !== 'ready' || !this.battle.lunch || this.battle.lunch.menu) this.lunchHover = this.lunchTouch = null;
    if (this.inspected !== null && !this.battle.students.some((unit) => unit.slot === this.inspected)) this.inspectSlot(null);
    const enemy = this.selectedEnemy !== null && this.battle.mode === 'wave'
      ? this.battle.enemies.find((entry) => entry.id === this.selectedEnemy && entry.hp > 0)
      : undefined;
    this.selectedEnemy = enemy?.id ?? null;
    const placementChoice = this.placementChoice();
    const lunchFocus = this.hud.focusedLunch() ?? null;
    const lunchPreview = this.keyboardPreview ? lunchFocus ?? this.lunchHover : this.lunchHover ?? lunchFocus;
    this.hud.update(this.battle, {
      ready: this.boardReady, placementSlot: this.placementSlot, inspected: this.inspected, snackPanel: this.snackPanel,
      enemy, actionPreview: this.actionPreview,
      placementChoice, chosenPlacement: this.chosenPlacement,
      lunchPreview: this.lunchTouch ?? lunchPreview, lunchTouch: this.lunchTouch,
      salePending: this.salePending,
      speed: this.speed, options: this.save.options, progress: this.save, towerPanel: this.towerPanel,
    });
    this.hud.setRangePreview(this.rangePreview());
    this.updateTutorial();
  }

  private updateTutorial() {
    if (this.battle) this.tutorial?.update(this.battle, this.boardReady && !this.panel, this.inspected);
  }

  private placementChoice(): StudentId | undefined {
    if (this.placementSlot === null) return;
    const focused = this.hud?.focusedPlacement();
    if (this.keyboardPreview && focused) return focused;
    return this.hoveredChoice ?? this.chosenPlacement ?? focused;
  }

  private rangePreview() {
    if (!this.battle || this.panel) return null;
    const slot = this.placementSlot ?? this.hovered ?? this.inspected;
    if (slot === null) return null;
    const point = mapOfChapter(this.battle.chapter, this.battle.wave).positions[slot];
    if (!point) return null;
    if (this.snackPanel === 'target') return { point, range: SNACK_SKILLS.notes.range };
    if (this.placementSlot !== null) {
      const kind = this.placementChoice();
      if (!kind) return null;
      return isBreadGuardTower(kind)
        ? { point: breadGuardPoint(this.battle.chapter, { slot, post: 0 }, this.battle.wave), range: breadGuardRange(this.battle.cards) }
        : { point, range: studentStats({ kind, level: 1 }, this.battle.cards).range };
    }
    const unit = this.battle.students.find((entry) => entry.slot === slot);
    return unit && !isBreadGuardTower(studentKind(unit)) ? { point, range: studentStats(unit, this.battle.cards).range } : null;
  }

  private updateMusic() {
    const battle = this.battle;
    const boss = battle?.enemies.find((enemy) => enemy.hp > 0 && isExam(enemy.kind));
    const track = !battle ? 'title' : battle.mode === 'ready' ? 'ready' : battle.mode !== 'wave' ? null
      : boss?.kind === 'finalExam' ? 'finale' : boss ? 'midterm' : 'battle';
    this.audio.setMusic(track, this.panel !== null);
  }

  private showPanel(kind: Panel, title: string, content: string, drawer = false, artwork?: Icon) {
    this.panel = kind;
    this.inspectSlot(null);
    this.lunchHover = this.lunchTouch = null;
    this.hud?.setRangePreview(null);
    this.tutorial?.clear();
    this.closePlacement();
    if (this.snackPanel) this.setSnackPanel(null);
    this.actionPreview = null;
    this.hud?.clearActionPreview();
    this.capture = null;
    this.dialog.className = drawer ? 'panel drawer' : 'panel sheet';
    this.dialog.innerHTML = `<div class="panel-content"><div class="panel-top">${artwork ? icon(artwork, 'panel-art') : ''}
      <h2 id="dialog-title" tabindex="-1"${artwork ? ' class="sr-only"' : ''}>${title}</h2>
      ${iconButton('panel-back', 'close', '닫기')}</div>${content}<p class="panel-feedback" role="status" aria-live="polite"></p></div>`;
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>('#dialog-title')?.focus({ preventScroll: true });
    this.updateMusic();
  }

  private hidePanel() {
    const copy = this.panel === 'research-card' && this.cardDetails?.copy;
    this.cardDetails = undefined;
    this.capture = null;
    this.panel = null;
    this.pendingRestore = null;
    if (this.dialog.open) this.dialog.close();
    this.dialog.replaceChildren();
    if (copy) this.screenRoot.querySelector<HTMLElement>(copySelector(copy))?.focus({ preventScroll: true });
    this.updateHud();
    this.updateMusic();
  }

  private backPanel() {
    if (this.panel === 'settings') this.pause();
    else if (this.panel === 'result') this.exitBattle();
    else this.hidePanel();
  }

  private pause() {
    if (!this.isBattleActive()) return;
    this.showPanel('pause', '일시정지', `<nav class="pause-menu" aria-label="일시정지 메뉴">
      <button type="button" class="button primary" data-action="resume">${icon('play')} 계속하기</button>
      <button type="button" class="button" data-action="pause-settings">${icon('settings')} 설정</button>
      <button type="button" class="button" data-action="exit" aria-describedby="battle-exit-note">${icon('exit')} 챕터 지도로 나가기</button>
    </nav><p id="battle-exit-note" class="panel-note">다시 입장하면 1스테이지부터 시작합니다.</p>`, true, 'pause');
  }

  private wantErase() {
    if (this.screen !== 'settings' || this.panel) return;
    this.showPanel('erase', '모든 데이터를 삭제할까요?', `<p class="panel-note">이 브라우저에 저장된 진행 기록, 해금, 연구와 설정이 모두 초기화됩니다.</p>
      <div class="panel-actions">${iconButton('panel-back', 'back', '취소')}
      <button type="button" class="button danger-button" data-action="erase-save">${icon('erase')} 모든 데이터 삭제</button></div>`);
  }

  private eraseProgress() {
    if (this.screen !== 'settings' || this.panel !== 'erase') return;
    if (!clearSave()) {
      this.notify('이 브라우저에서 저장 데이터를 삭제할 수 없습니다.');
      return;
    }
    this.applySave(newSave());
    this.notify('모든 데이터를 초기화했습니다.');
  }

  private toggleSpeed() {
    if (!this.battle || this.panel || !this.isBattleActive()) return;
    this.speed = this.speed % 4 + 1;
    this.audio.play('click');
    this.updateHud();
  }

  private inspectSlot(slot: number | null) {
    this.inspected = slot;
    this.salePending = null;
    this.towerPanel = null;
    this.actionPreview = null;
  }

  private inspectEnemy(id: number | null): boolean {
    if (!this.boardReady || this.battle?.mode !== 'wave' || this.panel || this.tutorial?.active || this.snackPanel === 'target') return false;
    if (this.selectedEnemy !== id) {
      this.selectedEnemy = id;
      this.updateHud();
    }
    return id !== null;
  }

  private showTowerPanel(panel: TowerPanel, focus?: string) {
    if (!this.isBattleActive() || this.inspected === null || this.panel) return;
    this.towerPanel = panel;
    this.salePending = null;
    this.actionPreview = null;
    this.updateHud();
    this.hud?.focusTowerMenu(focus);
  }

  private chooseSlot(slot: number, keyboard: boolean) {
    if (!this.battle || !this.boardReady || !this.isBattleActive() || this.panel || !mapOfChapter(this.battle.chapter, this.battle.wave).positions[slot]) return;
    const used = this.battle.students.find((unit) => unit.slot === slot);
    if (this.snackPanel === 'target') {
      if (used) this.castSnackSkill('notes', slot);
      return;
    }
    if (!used && !deploymentSlotAllowed(this.battle, slot)) return;
    this.selectedEnemy = null;
    this.audio.play('click');
    if (used) {
      this.closePlacement();
      this.inspectSlot(this.inspected === slot ? null : slot);
      this.updateHud();
      if (keyboard && this.inspected !== null && !this.tutorial?.active) this.hud?.focusTowerMenu();
    } else if (this.placementSlot === slot) {
      this.closePlacement(true);
    } else {
      this.inspectSlot(null);
      this.placementSlot = slot;
      this.hoveredChoice = null;
      this.chosenPlacement = null;
      this.updateHud();
      if (keyboard && !this.tutorial?.active) this.hud?.focusPlacement();
    }
  }

  private closePlacement(restoreFocus = false) {
    const slot = this.placementSlot;
    if (slot === null) return;
    this.placementSlot = null;
    this.hoveredChoice = null;
    this.chosenPlacement = null;
    this.updateHud();
    if (restoreFocus && !this.tutorial?.active) this.hud?.focusSlot(slot);
  }

  private choosePlacement(kind: StudentId, touch: boolean) {
    if (!this.isBattleActive() || this.placementSlot === null || this.panel || !BASE_STUDENT_IDS.includes(kind)) return;
    if (!touch) {
      this.placeStudent(kind);
      return;
    }
    this.hoveredChoice = null;
    this.chosenPlacement = kind;
    this.audio.play('click');
    this.updateHud();
  }

  private placeStudent(kind: StudentId) {
    const { battle, placementSlot: slot } = this;
    if (!battle || slot === null || this.panel || !deploy(battle, kind, slot)) return;
    this.audio.play('place');
    this.clearToast();
    this.closePlacement(true);
  }

  private modifyUnit(action: 'upgrade' | 'sell' | 'promote', kind?: StudentId) {
    const battle = this.battle;
    if (!battle || this.inspected === null || this.panel || !this.isBattleActive()) return;
    const change = action === 'promote' ? kind && promote(battle, this.inspected, kind, this.save)
      : (action === 'upgrade' ? upgrade : sell)(battle, this.inspected);
    if (!change) return;
    const slot = this.inspected;
    if (action === 'sell') this.inspectSlot(null);
    else this.hud?.flashUpgrade(slot);
    this.salePending = null;
    this.towerPanel = null;
    this.actionPreview = null;
    this.audio.play(action === 'sell' ? 'click' : 'upgrade');
    this.updateHud();
    if (action === 'sell') this.hud?.focusSlot(slot);
  }

  private chooseSale() {
    if (!this.battle || !this.isBattleActive() || this.panel || this.towerPanel) return;
    const unit = this.battle.students.find((student) => student.slot === this.inspected);
    if (!unit) return;
    if (this.salePending === unit) {
      this.modifyUnit('sell');
      return;
    }
    this.salePending = unit;
    this.audio.play('click');
    this.updateHud();
  }

  private setSnackPanel(panel: SnackPanel, focusToggle = false) {
    this.snackPanel = panel;
    this.actionPreview = null;
    if (panel) this.selectedEnemy = null;
    this.updateHud();
    if (focusToggle) this.hud?.focusSnacks();
  }

  private captureBattlePress(button: HTMLButtonElement | null): BattlePress | undefined {
    const battle = this.battle;
    if (!battle || !button || !trackedActions.includes(button.dataset.action ?? '')) return;
    let intent: BattlePress['intent'];
    switch (button.dataset.action) {
      case 'choose-lunch': intent = this.lunchTouch; break;
      case 'place': intent = this.placementSlot; break;
      case 'confirm-placement': intent = `${this.placementSlot}:${this.chosenPlacement}`; break;
      case 'sell': intent = this.salePending; break;
    }
    return { button, battle, wave: battle.wave, mode: battle.mode, intent };
  }

  private checkPointerMovement(event: PointerEvent) {
    const press = this.pointerPress;
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) press.cancelled = true;
  }

  private battleActivation(event: MouseEvent, button: HTMLButtonElement | null) {
    const pointerType = event instanceof PointerEvent ? event.pointerType : '';
    const keyboard = event.detail === 0 && !pointerType;
    const pointer = keyboard ? undefined : this.pointerPress;
    const press = keyboard ? this.keyPress : pointer;
    if (keyboard) this.keyPress = undefined;
    else this.pointerPress = undefined;
    const current = this.captureBattlePress(button);
    if (pointer?.cancelled || (current && (!event.isTrusted || (!keyboard && !pointer)))) return;
    if (press && (!current || press.button !== current.button || press.battle !== current.battle
      || press.wave !== current.wave || press.mode !== current.mode || press.intent !== current.intent)) return;
    return { keyboard, touch: (pointer?.type || pointerType) === 'touch' };
  }

  private chooseMeal(button: HTMLButtonElement, touch: boolean) {
    const kind = button.dataset.menu as LunchMenuId;
    const battle = this.battle;
    if (!battle?.lunch || battle.lunch.menu || battle.mode !== 'ready' || this.panel || !LUNCH_MENU_IDS.includes(kind)) return;
    if (touch && this.lunchTouch !== kind) {
      this.lunchHover = null;
      this.lunchTouch = kind;
      button.focus({ preventScroll: true });
      this.audio.play('click');
      this.updateHud();
      return;
    }
    if (!chooseLunch(battle, kind)) return;
    this.audio.play('click');
    this.updateHud();
    this.screenRoot.querySelector<HTMLButtonElement>('#prep-countdown')?.focus({ preventScroll: true });
  }

  private chooseSnackSkill(id: SnackSkillId) {
    if (!this.battle || this.panel || this.snackPanel !== 'open'
      || !SNACK_SKILL_IDS.includes(id) || snackSkillUnavailable(this.battle, id)) return;
    if (id === 'notes') {
      this.inspectSlot(null);
      this.setSnackPanel('target');
      this.hud?.focusSlot(this.battle.students[0].slot);
    } else {
      this.castSnackSkill(id);
    }
  }

  private castSnackSkill(id: SnackSkillId, slot?: number) {
    if (!this.battle || !useSnackSkill(this.battle, id, slot)) return;
    this.audio.play('upgrade');
    if (id === 'notes') this.setSnackPanel(null, true);
    else this.updateHud();
  }

  private enterTripLeg(battle: Battle) {
    const leg = tripLegAt(battle.chapter, battle.wave);
    if (!leg) return;
    // Let the old Phaser frame complete before disposing its canvas.
    queueMicrotask(() => {
      if (this.battle !== battle) return;
      this.releaseBoard();
      this.battle = battle;
      this.placementSlot = this.hovered = null;
      this.hoveredChoice = this.chosenPlacement = null;
      this.snackPanel = null;
      this.inspectSlot(null);
      this.renderScreen(false);
      this.showPanel('chapter', `${leg.index + 1} / ${leg.count} 구간 · ${leg.name}`,
        `<p class="panel-note">${TRIP_RULE}</p>
         <p class="panel-note">가져온 전투 코인 ${battle.coins - (battle.lunch ? LUNCH_BONUS.coins : 0)}${battle.lunch ? ` · 점심시간 보상 +${LUNCH_BONUS.coins}` : ''}</p>
         <div class="panel-actions">${iconButton('resume', 'play', '배치 준비', 'primary')}</div>`);
      this.mountBoard(battle);
    });
  }

  private battleEvents(events: BattleEvent[]) {
    if (events.some(({ type }) => type === 'class-start' || type === 'clear')) {
      // A touch preview from the previous phase must be confirmed in the new phase.
      const preview = this.actionPreview;
      if (preview?.touch && preview.button.dataset.action === 'snack-skill') this.actionPreview = { ...preview, touch: false };
      if (this.snackPanel === 'target' && this.battle?.mode === 'ready') this.setSnackPanel('open', true);
    }
    let progressChanged = false;
    if (!this.save.midtermCleared && this.battle && passedMidterm(this.battle)) {
      this.save.midtermCleared = true;
      progressChanged = true;
    }
    let lastLeak: MoraleLeak | undefined;
    for (const event of events) {
      switch (event.type) {
        case 'spawn':
          if (!this.save.seen.includes(event.kind)) {
            this.save.seen.push(event.kind);
            progressChanged = true;
          }
          if (isExam(event.kind)) {
            this.audio.play('paper-tear');
            this.hud?.showBossEntrance();
          }
          break;
        case 'shot':
          if (event.kind !== 'prankMaster') this.audio.play('hit');
          break;
        case 'ink':
        case 'splash':
          this.audio.play('hit');
          break;
        case 'leak':
          lastLeak = event;
          this.audio.play('leak');
          break;
        case 'boss':
          this.audio.play('boss');
          break;
        case 'class-start':
          if (document.activeElement?.matches('#prep-countdown, #lunch-choices button')) {
            this.screenRoot.querySelector<HTMLElement>('[data-screen-title]')?.focus({ preventScroll: true });
          }
          this.audio.play('bell');
          break;
        case 'clear':
          if (this.tutorial && this.battle?.mode === 'ready' && !this.battle.tutorialSkipped) {
            this.placementSlot = this.hovered = null;
            this.hoveredChoice = this.chosenPlacement = null;
            this.inspectSlot(null);
          }
          this.audio.play('clear');
          break;
        case 'emergency-heal':
          this.notify(`비상 회복 · HP +${event.amount}`);
          break;
        case 'trip-leg':
          this.audio.play('clear');
          break;
        case 'finish':
          this.finish(event.victory, lastLeak);
          break;
      }
    }
    if (progressChanged) this.persist();
    if (this.battle && events.some(({ type }) => type === 'trip-leg')) {
      this.enterTripLeg(this.battle);
      return;
    }
    this.updateHud();
    this.updateMusic();
  }

  private finish(victory: boolean, lastLeak?: MoraleLeak) {
    const battle = this.battle!;
    const id = battle.chapter;
    const chapter = chapterOf(id);
    const record = { morale: battle.hp, maxMorale: maxBattleHp(battle.cards), leaks: battle.leaks };
    const moraleRatio = record.morale / record.maxMorale;
    const previousRecord = typeof id === 'number' ? this.save.chapterRecords[id] : this.save.branches[id]?.record;
    const previousRatio = previousRecord ? previousRecord.morale / previousRecord.maxMorale : 0;
    const recordImproved = victory && (!previousRecord || moraleRatio > previousRatio
      || (moraleRatio === previousRatio && record.leaks < previousRecord.leaks));
    const stars = victory ? defenseStars(record.morale, record.maxMorale) : 0;
    let credits = 0;
    let reward = 0;
    let lastClear = false;
    let unlockedBranch: string | undefined;
    if (typeof id === 'number') {
      credits = Math.max(0, stars - this.save.stars[id]);
      if (victory) this.save.stars[id] += credits;
      if (recordImproved) this.save.chapterRecords[id] = record;
      if (!this.replaying) {
        const next = victory && id + 1 < CHAPTERS.length ? id + 1 : null;
        lastClear = victory && next === null;
        if (victory && this.save.cleared <= id) {
          reward = chapter.reward;
          this.save.cleared = id + 1;
          if (next !== null) this.save.revealChapter = next;
          const branch = BRANCH_IDS.find((key) => branchParent(key) === id);
          if (branch) unlockedBranch = branchLabel(branch);
        }
      }
    } else {
      if (victory && !previousRecord) {
        reward = chapter.reward;
        const next = BRANCH_IDS.find((key) => branchParent(key) === id);
        if (next) unlockedBranch = branchLabel(next);
      }
      if (recordImproved) this.save.branches[id] = { record };
    }
    this.save.coins += reward;
    this.persist();
    if (victory) this.audio.play('page-turn');
    this.audio.play(victory ? 'win' : 'lose');
    const branch = typeof id === 'string';
    const title = victory ? (lastClear ? '최후의 종례' : branch ? '선택 챕터 클리어' : '종례가 울렸다') : '전투 패배';
    const note = victory ? (lastClear ? '모든 메인 챕터를 완료했습니다.' : '')
      : battle.loss === 'boss' ? '보스가 방어선에 도달했습니다.' : 'HP를 모두 잃었습니다.';
    const name = branch ? chapter.title : `${id + 1}챕터 · ${chapter.title}`;
    const entrance = lastLeak && mapPaths(mapOfChapter(battle.chapter, battle.wave)).length > 1 ? `입구 ${lastLeak.lane + 1} · ` : '';
    const cause = !victory && lastLeak ? `${entrance}${ENEMIES[lastLeak.kind].name} 통과 · HP ${lastLeak.moraleLost} 손실` : '';
    this.showPanel('result', title, `<div class="result-summary">
      ${!victory || branch ? `<p class="result-stage">${name}${victory ? '' : `<br>도달 스테이지 ${battle.wave + 1} / ${chapter.waves.length}`}</p>` : ''}
      ${note ? `<p class="panel-note">${note}</p>` : ''}
      ${cause ? `<p class="result-cause">${cause}</p>` : ''}
      ${unlockedBranch ? `<p class="panel-note">선택 챕터 ‘${unlockedBranch}’이 열렸습니다.</p>` : ''}
      ${victory ? `<div class="result-stars">${stageStars(stars)}</div>` : ''}
      <div class="result-rewards">
        ${reward > 0 ? `<span class="result-reward" title="상점 골드">${coin()}<span class="sr-only">상점 골드 </span><strong>+${reward}</strong></span>` : ''}
        ${credits > 0 ? `<span class="result-reward" title="학점">${icon('credit')}<span class="sr-only">학점 </span><strong>+${credits}</strong></span>` : ''}
      </div></div>
      <div class="panel-actions">
        <button type="button" class="button${victory ? ' primary' : ''}" data-action="exit">${icon('map')} ${branch ? '메인 줄기로' : '챕터 지도'}</button>
        <button type="button" class="button${victory ? '' : ' primary'}" data-action="retry">${icon('retry')} 다시 도전</button>
      </div>`, false, victory ? 'victory' : 'defeat');
    if (victory) this.dialog.classList.add('victory-page');
  }

  private toggleCard(button: HTMLButtonElement, id: string) {
    const next = !this.flipped.has(id);
    if (next) this.flipped.add(id);
    else this.flipped.delete(id);
    const name = button.querySelector('.card-name')!.textContent ?? '';
    button.setAttribute('aria-pressed', String(next));
    button.setAttribute('aria-label', `${name} ${next ? '앞면 보기' : '상세 보기'}`);
    button.setAttribute('aria-describedby', next ? `status-${id} stats-${id}` : `status-${id}`);
    button.querySelector('.card-front')!.setAttribute('aria-hidden', String(next));
    button.querySelector('.card-back')!.setAttribute('aria-hidden', String(!next));
    this.audio.play('flip');
  }

  private purchase(kind: StudentId) {
    const item = STUDENTS[kind];
    if (this.screen !== 'shop' || !SHOP_STUDENT_IDS.includes(kind) || studentUnlocked(kind, this.save.unlocked) || this.save.coins < item.unlock) return;
    if (!BASE_STUDENT_IDS.some((base) => promotionFor(base)?.options.includes(kind))) return;
    this.save.coins -= item.unlock;
    this.save.unlocked.push(kind);
    this.persist();
    this.audio.play('purchase');
    this.renderScreen(false);
    this.screenRoot.querySelector<HTMLElement>(`[data-action="flip"][data-card="${kind}"]`)?.focus({ preventScroll: true });
    this.notify(`${item.name} 전직이 해금됐습니다.`);
  }

  private refreshResearch(focus?: string) {
    this.renderScreen(false);
    if (focus) this.screenRoot.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  private expandResearch() {
    if (this.screen !== 'research' || this.updatingCards) return;
    const shown = this.screenRoot.querySelectorAll('[data-lab-copy]').length;
    this.researchDesk.expand();
    this.refreshResearch();
    this.screenRoot.querySelectorAll<HTMLElement>('[data-lab-copy]')[shown]?.focus();
  }

  private inspectCard(button: HTMLButtonElement) {
    if (this.screen !== 'research' || this.panel || this.updatingCards) return;
    const copy = readCardCopy(button);
    if (!copy || !this.researchDesk.has(copy)) return;
    this.audio.unlock();
    this.cardDetails = { copy };
    this.showPanel('research-card', cardName(copy), researchCardDetails(copy, availableCopies(this.save.deck, copy)));
  }

  private requestEquip(button: HTMLButtonElement) {
    const details = this.cardDetails;
    if (this.panel !== 'research-card' || !details) return;
    const slot = button.dataset.cardSlot === undefined ? undefined : Number(button.dataset.cardSlot);
    const previous = slot === undefined ? undefined : details.choices?.[slot];
    if (slot !== undefined && previous === undefined) return;
    this.updateCards({ kind: 'equip', card: details.copy, slot, previous }, button);
  }

  private updateCards(change: CardChange, button?: HTMLButtonElement) {
    if (this.screen !== 'research' || this.updatingCards) return;
    if (change.kind === 'draw') {
      const now = performance.now();
      if (now - this.lastCardDraw < CARD_INPUT_GAP) return;
      this.lastCardDraw = now;
    }
    this.updatingCards = true;
    button?.setAttribute('aria-busy', 'true');

    const commit = () => {
      if (this.screen !== 'research' || (change.kind === 'equip' && this.cardDetails?.copy !== change.card)) return;
      const current = loadSave();
      this.researchDesk.sync(current.deck);
      let deck: ResearchDeck | null = null;
      let coins = current.coins;
      let drawn: ResearchCard | null = null;
      let returned: ResearchCard | null = null;
      let message = '';
      let focus = '#lab-sockets-title';
      let animation: { copy: HTMLButtonElement; from: ReturnType<typeof cardPose>; slot: number } | undefined;

      switch (change.kind) {
        case 'draw':
          if (coins < DRAW_PRICE) {
            this.save = current;
            this.refreshResearch();
            this.notify(`상점 골드 ${DRAW_PRICE - coins} 부족`);
            return;
          }
          drawn = rollCard();
          deck = addCard(current.deck, drawn);
          coins -= DRAW_PRICE;
          message = `${cardName(drawn)} 획득`;
          focus = coins >= DRAW_PRICE ? '[data-action=card-draw]' : '#lab-draw-result';
          break;
        case 'merge': {
          const { source, target } = change;
          if (source.id !== target.id && sameCard(source, target)
            && this.researchDesk.has(source) && this.researchDesk.has(target)) {
            deck = mergeCards(current.deck, source);
          }
          const result = { type: source.type, rank: source.rank + 1 };
          message = `${cardName(result)} 합성 완료 · ${cardEffect(result)}`;
          break;
        }
        case 'equip': {
          const { card } = change;
          if (!this.researchDesk.has(card)) break;
          const slot = change.slot ?? current.deck.slots.indexOf(null);
          if (slot < 0) {
            this.cardDetails!.choices = current.deck.slots;
            this.showPanel('research-card', '교체할 슬롯 선택', researchReplacement(card, current.deck));
            return;
          }
          if (change.slot !== undefined && !sameCard(current.deck.slots[slot], change.previous ?? null)) {
            this.cardDetails!.choices = current.deck.slots;
            this.showPanel('research-card', '교체할 슬롯 선택', researchReplacement(card, current.deck));
            this.notify('장착 슬롯이 바뀌었습니다. 다시 선택하세요.');
            return;
          }
          deck = setCardSlot(current.deck, slot, card);
          returned = current.deck.slots[slot];
          message = `${slot + 1}번 슬롯 · ${cardName(card)} 장착`;
          focus = `[data-action=card-remove][data-card-slot="${slot}"]`;
          const copy = this.screenRoot.querySelector<HTMLButtonElement>(copySelector(card));
          if (copy) animation = { copy, from: cardPose(copy), slot };
          break;
        }
        case 'remove':
          if (sameCard(current.deck.slots[change.slot], change.previous)) deck = setCardSlot(current.deck, change.slot, null);
          message = `${change.slot + 1}번 슬롯 장착 해제`;
          returned = change.previous;
          break;
      }
      if (!deck) {
        this.save = current;
        this.refreshResearch();
        this.notify('현재 보유함에서 사용할 수 없는 카드입니다.');
        return;
      }
      const next = { ...current, coins, deck };
      if (!writeSave(next)) {
        this.notify('저장하지 못했습니다. 보유함과 골드는 그대로입니다.');
        return;
      }

      this.save = next;
      if (drawn) {
        this.lastDraw = drawn;
        this.researchDesk.add(drawn);
      }
      if (change.kind === 'merge') focus = copySelector(this.researchDesk.fuse(change.source, change.target));
      if (change.kind === 'equip') this.researchDesk.remove(change.card.id);
      if (returned) {
        const returnedCopy = this.researchDesk.add(returned);
        if (change.kind === 'remove') focus = copySelector(returnedCopy);
      }
      if (change.kind === 'equip') this.hidePanel();
      this.audio.play(change.kind === 'draw' || change.kind === 'merge' ? 'purchase' : 'click');
      this.refreshResearch(focus);
      if (animation) {
        const { copy, from, slot } = animation;
        const target = this.screenRoot.querySelector<HTMLElement>(`.lab-slot[data-card-slot="${slot}"] .lab-slot-token`);
        if (target) flyToSlot(copy, from, target);
      }
      this.notify(message);
    };
    // A waiting tab re-reads both the wallet and deck after getting the lock.
    const result = navigator.locks
      ? navigator.locks.request(SAVE_KEY, commit)
      : Promise.resolve().then(commit);
    void result.catch(() => this.notify('연구 카드를 처리하지 못했습니다. 다시 눌러 주세요.')).finally(() => {
      button?.removeAttribute('aria-busy');
      this.updatingCards = false;
    });
  }

  private toggleMute() {
    const options = this.save.options;
    options.muted = !options.muted;
    this.audio.apply(options);
    this.persist();
    const graphic = icon(options.muted ? 'mute' : 'volume');
    document.querySelectorAll<HTMLButtonElement>('[data-action="mute"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(options.muted));
      button.innerHTML = `${graphic}<span>음소거</span>`;
    });
    if (!options.muted) this.audio.play('click');
  }

  private exportSave() {
    if (this.screen !== 'settings' || this.panel) return;
    const file = new Blob([JSON.stringify(this.save)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jongrye-save.json';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private async readSaveFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file || this.screen !== 'settings' || this.panel) return;
    if (file.size > MAX_SAVE_FILE_BYTES) {
      input.value = '';
      this.notify('1MB 이하의 저장 파일을 선택해 주세요.');
      return;
    }
    const contents = await file.text().catch(() => '');
    if (!input.isConnected || input.files?.[0] !== file || this.screen !== 'settings' || this.panel) return;
    input.value = '';
    const incoming = parseSaveBackup(contents);
    if (!incoming) {
      this.notify('이 게임의 저장 파일을 읽을 수 없습니다.');
      return;
    }
    this.pendingRestore = incoming;
    this.showPanel('restore', '저장을 복원할까요?', saveRestorePanel(this.save, incoming));
  }

  private restoreSave() {
    const incoming = this.pendingRestore;
    if (this.screen !== 'settings' || this.panel !== 'restore' || !incoming) return;
    if (!writeSave(incoming)) {
      this.notify('복원할 수 없습니다. 현재 기록은 유지됩니다.');
      return;
    }
    this.applySave(incoming);
    this.notify('저장 파일을 복원했습니다.');
  }

  private applySave(save: Save) {
    this.save = save;
    this.lastDraw = null;
    this.researchDesk.reset();
    this.storageError = false;
    this.audio.apply(save.options);
    this.applyMotionPreference();
    this.hidePanel();
    this.navigate('home');
  }

  private onVolume(event: Event) {
    const element = event.target;
    if (!(element instanceof HTMLInputElement) || !element.dataset.volume) return;
    const kind = element.dataset.volume as Volume;
    this.save.options[kind] = element.valueAsNumber;
    element.parentElement?.querySelector('output')?.replaceChildren(`${element.value}%`);
    this.audio.unlock();
    this.audio.apply(this.save.options);
    this.persist();
  }

  private refreshBindings() {
    document.querySelectorAll<HTMLButtonElement>('[data-action="bind"]').forEach((button) => {
      const id = button.dataset.key as Shortcut;
      const taking = this.capture === id;
      button.textContent = taking ? '키 입력…' : keyLabel(this.save.options.keys[id]);
      button.setAttribute('aria-pressed', String(taking));
    });
  }

  private onHover(event: Event) {
    const target = event.target;
    const related = (event as PointerEvent | FocusEvent).relatedTarget;
    if (!(target instanceof Element)) return;
    if (event.type === 'focusin' && this.salePending && !target.closest('#tower-menu')) {
      this.salePending = null;
      this.updateHud();
    }
    const action = target.closest<HTMLButtonElement>('[data-action-preview]');
    if (action && !this.panel && !(related instanceof Node && action.contains(related))) {
      if (event instanceof PointerEvent && event.pointerType !== 'touch') {
        if (event.type === 'pointerover') this.actionPreview = { button: action, touch: false };
        else if (this.actionPreview?.button === action && !this.actionPreview.touch) this.actionPreview = null;
      }
      this.updateHud();
    }
    const option = target.closest<HTMLButtonElement>('.placement-option');
    if (option && this.placementSlot !== null && !(related instanceof Node && option.contains(related))) {
      if (event instanceof PointerEvent && event.pointerType !== 'touch') {
        this.hoveredChoice = event.type === 'pointerover' ? option.dataset.student as StudentId : null;
      } else if (event.type === 'focusin' && option.matches(':focus-visible')) {
        this.hoveredChoice = null;
        if (this.pointerPress?.type !== 'touch') {
          this.keyboardPreview = true;
          if (option.dataset.student !== this.chosenPlacement) this.chosenPlacement = null;
        }
      }
      this.updateHud();
    }
    const meal = target.closest<HTMLButtonElement>('.lunch-option');
    if (meal && !this.panel && !(related instanceof Node && meal.contains(related))) {
      const kind = meal.dataset.menu as LunchMenuId;
      if (event instanceof PointerEvent && event.pointerType !== 'touch') {
        this.lunchHover = event.type === 'pointerover' ? kind : null;
        if (this.lunchHover && this.lunchTouch !== kind) this.lunchTouch = null;
      } else if (event.type === 'focusin' && meal.matches(':focus-visible')) {
        this.lunchHover = null;
        if (this.pointerPress?.type !== 'touch') {
          this.keyboardPreview = true;
          if (this.lunchTouch !== kind) this.lunchTouch = null;
        }
      }
      this.updateHud();
    }
    const slot = target.closest<HTMLElement>('.board-slot');
    if (!slot || (related instanceof Node && slot.contains(related))) return;
    this.hovered = event.type === 'pointerover' || event.type === 'focusin' ? Number(slot.dataset.slot) : null;
    this.hud?.setRangePreview(this.rangePreview());
  }

  private onKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (this.screen === 'research' && !this.panel && this.researchInput.key(event)) return;
    const code = event.code || event.key;
    if (code === 'Enter' || code === 'Space') {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[data-action]') : null;
      const press = this.captureBattlePress(button);
      if (event.repeat && (press || CARD_ACTIONS.includes(button?.dataset.action ?? ''))) {
        event.preventDefault();
        return;
      }
      this.keyPress = press;
    }
    if (!event.repeat && code === 'Escape' && this.placementSlot !== null && !this.panel) {
      event.preventDefault();
      this.closePlacement(true);
      return;
    }
    if (this.tutorial?.active && !this.panel) {
      if (code === 'Tab') {
        event.preventDefault();
        this.tutorial.moveFocus(event.shiftKey);
      } else if (!event.repeat && (code === 'Escape' || (code === this.save.options.keys.pause && !this.isActivationKey(event)))) {
        event.preventDefault();
        this.audio.unlock();
        this.pause();
      }
      return;
    }
    if (event.repeat) return;
    if (code === 'Escape' && this.snackPanel && !this.panel) {
      event.preventDefault();
      this.setSnackPanel(null, true);
      return;
    }
    if (this.placementSlot !== null && !this.panel) {
      if (code === 'Tab' && this.hud?.movePlacementTab(event.shiftKey)) {
        event.preventDefault();
        this.hoveredChoice = null;
        this.updateHud();
        return;
      }
      if (this.hud?.movePlacementFocus(code)) {
        event.preventDefault();
        this.hoveredChoice = null;
        this.updateHud();
        return;
      }
    }
    if (code === 'Escape' && this.inspected !== null && !this.panel) {
      event.preventDefault();
      if (this.towerPanel) this.showTowerPanel(null, this.towerPanel === 'target' ? 'open-target' : 'open-promotion');
      else {
        const slot = this.inspected;
        this.inspectSlot(null);
        this.updateHud();
        this.hud?.focusSlot(slot);
      }
      return;
    }
    if (code === 'Escape' && this.selectedEnemy !== null && !this.panel) {
      event.preventDefault();
      this.inspectEnemy(null);
      return;
    }
    if (this.capture) {
      if (code === 'Tab') {
        this.capture = null;
        this.refreshBindings();
        return;
      }
      event.preventDefault();
      if (code !== 'Escape' && !canBind(code)) {
        this.notify('문자, 숫자, 방향키, Enter 또는 Space를 눌러 주세요.');
        return;
      }
      if (code !== 'Escape') {
        if (Object.entries(this.save.options.keys).some(([id, value]) => id !== this.capture && value === code)) {
          this.notify('이미 사용 중인 단축키입니다.');
          return;
        }
        this.save.options.keys[this.capture] = code;
        this.persist();
        this.audio.play('click');
      }
      this.capture = null;
      this.refreshBindings();
      return;
    }
    const keys = this.save.options.keys;
    if (code === 'Escape' || (this.screen === 'battle' && code === keys.pause)) {
      if (code !== 'Escape' && (event.target instanceof HTMLInputElement || this.isActivationKey(event))) return;
      event.preventDefault();
      this.audio.unlock();
      if (this.panel && code === 'Escape') this.backPanel();
      else if (this.panel === 'pause') this.hidePanel();
      else if (this.screen === 'battle' && !this.panel) this.pause();
      else if (!this.panel && this.screen !== 'home') this.navigate('home');
      return;
    }
    if (this.screen !== 'battle' || this.panel || this.isActivationKey(event)) return;
    if (code === keys.speed) {
      event.preventDefault();
      this.audio.unlock();
      this.toggleSpeed();
    }
  }

  private isActivationKey(event: KeyboardEvent) {
    return (event.code === 'Enter' || event.code === 'Space') && event.target instanceof Element
      && Boolean(event.target.closest('button, input, a'));
  }

  private onClick(event: MouseEvent) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-action]');
    const activation = this.battleActivation(event, button);
    if (!activation) return;
    if (this.tutorial?.active && !this.tutorial.allows(button)) return;
    const action = button?.dataset.action;
    if (event.detail > 1 && (action === 'sell' || (activation.touch && action === 'choose-lunch'))) return;
    if (action !== 'slot' && action !== 'skip-tutorial' && !event.target.closest('#placement-menu')) this.closePlacement();
    if (!this.panel && this.inspected !== null && action !== 'slot' && !event.target.closest('#tower-menu')) {
      this.inspectSlot(null);
      this.updateHud();
    }
    if (this.lunchTouch && !event.target.closest('#lunch-choices')) {
      this.lunchTouch = null;
      this.updateHud();
    }
    if (this.snackPanel === 'open' && action !== 'start-now' && action !== 'speed' && !event.target.closest('.snack-tools')) this.setSnackPanel(null);
    if (!button) return;
    const touchPreview = button.hasAttribute('data-action-preview') && activation.touch;
    if (touchPreview && !this.panel && this.isBattleActive()
      && (!this.actionPreview?.touch || this.actionPreview.button !== button)) {
      this.actionPreview = { button, touch: true };
      this.audio.unlock();
      this.audio.play('click');
      this.updateHud();
      return;
    }
    if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    if (touchPreview) this.actionPreview = null;
    this.audio.unlock();
    const card = button.dataset.card!;
    switch (action) {
      case 'select-chapter': this.audio.play('click'); this.selectChapter(Number(button.dataset.chapter)); break;
      case 'select-branch': this.audio.play('click'); this.selectBranch(button.dataset.branch); break;
      case 'home': case 'shop': case 'codex': case 'student-codex': case 'research': case 'settings':
        this.audio.play('click');
        this.navigate(action);
        break;
      case 'flip': this.toggleCard(button, card); break;
      case 'buy': this.purchase(card as StudentId); break;
      case 'card-open':
        if (event.isTrusted) this.inspectCard(button);
        break;
      case 'card-expand':
        if (event.isTrusted) this.expandResearch();
        break;
      case 'card-draw':
        if (event.isTrusted && event.detail <= 1) this.updateCards({ kind: 'draw' }, button);
        break;
      case 'card-equip':
        if (event.isTrusted) this.requestEquip(button);
        break;
      case 'card-remove': {
        const slot = Number(button.dataset.cardSlot);
        const previous = this.save.deck.slots[slot];
        if (event.isTrusted && previous) this.updateCards({ kind: 'remove', slot, previous }, button);
        break;
      }
      case 'mute': this.toggleMute(); break;
      case 'export-save': this.exportSave(); break;
      case 'choose-save-file':
        if (this.screen === 'settings' && !this.panel) {
          this.capture = null;
          this.refreshBindings();
          this.screenRoot.querySelector<HTMLInputElement>('#save-file')?.click();
        }
        break;
      case 'restore-save': this.restoreSave(); break;
      case 'confirm-erase': this.audio.play('click'); this.wantErase(); break;
      case 'erase-save': this.eraseProgress(); break;
      case 'bind':
        this.capture = button.dataset.key as keyof typeof SHORTCUTS;
        this.refreshBindings();
        this.audio.play('click');
        break;
      case 'reset-keys':
        this.save.options.keys = defaultKeys();
        this.capture = null;
        this.refreshBindings();
        this.persist();
        this.audio.play('click');
        break;
      case 'place': this.choosePlacement(button.dataset.student as StudentId, activation.touch); break;
      case 'confirm-placement':
        if (this.chosenPlacement === this.placementChoice() && this.chosenPlacement) this.placeStudent(this.chosenPlacement);
        break;
      case 'cancel-placement': this.audio.play('click'); this.closePlacement(true); break;
      case 'slot': this.chooseSlot(Number(button.dataset.slot), activation.keyboard); break;
      case 'upgrade': this.modifyUnit(action); break;
      case 'sell': this.chooseSale(); break;
      case 'promote': this.modifyUnit(action, button.dataset.student as StudentId); break;
      case 'open-target': this.audio.play('click'); this.showTowerPanel('target'); break;
      case 'open-promotion': this.audio.play('click'); this.showTowerPanel('promotion'); break;
      case 'tower-back':
        this.audio.play('click');
        this.showTowerPanel(null, this.towerPanel === 'target' ? 'open-target' : 'open-promotion');
        break;
      case 'target-priority':
        if (!this.battle || this.inspected === null || this.panel || this.towerPanel !== 'target' || !this.isBattleActive()) break;
        this.audio.play('click');
        setTargetPriority(this.battle, this.inspected, button.dataset.priority);
        this.showTowerPanel(null, 'open-target');
        break;
      case 'snacks':
        if (this.isBattleActive() && !this.panel) {
          this.audio.play('click');
          this.inspectSlot(null);
          this.setSnackPanel(this.snackPanel ? null : 'open', true);
        }
        break;
      case 'snack-skill': this.chooseSnackSkill(button.dataset.skill as SnackSkillId); break;
      case 'close-enemy': this.inspectEnemy(null); break;
      case 'skip-tutorial':
        if (this.battle && this.tutorial?.active) {
          this.tutorial.focusTarget();
          this.battle.tutorialSkipped = true;
          this.updateHud();
        }
        break;
      case 'start-now':
        if (this.battle && this.boardReady && !this.panel && this.battle.mode === 'ready') {
          this.battleEvents(startWave(this.battle));
        }
        break;
      case 'choose-lunch': this.chooseMeal(button, activation.touch); break;
      case 'choose-vacation':
        if (this.battle && !this.panel && chooseVacation(this.battle, button.dataset.plan as VacationPlanId)) {
          this.audio.play('click');
          this.updateHud();
          this.screenRoot.querySelector<HTMLButtonElement>('#prep-countdown')?.focus({ preventScroll: true });
        }
        break;
      case 'speed': this.toggleSpeed(); break;
      case 'pause': this.audio.play('click'); this.pause(); break;
      case 'resume': this.audio.play('click'); this.hidePanel(); break;
      case 'panel-back': this.audio.play('click'); this.backPanel(); break;
      case 'pause-settings':
        this.audio.play('click');
        this.showPanel('settings', '설정', settingsFields(this.save.options, 'drawer', null), true);
        break;
      case 'exit': this.audio.play('click'); this.exitBattle(); break;
      case 'retry':
        if (this.panel === 'result' && this.battle) {
          const replaying = this.replaying || this.battle.mode === 'victory';
          this.begin(this.battle.chapter, replaying);
        }
        break;
    }
  }
}

new GameApp(document.querySelector<HTMLElement>('#app')!);
