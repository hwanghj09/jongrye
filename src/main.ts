import './styles.css';
import { GameAudio } from './audio';
import { mountChapterRoute } from './chapter-route';
import { BASE_STUDENT_IDS, ENEMIES, enemyDefense, isExam, mapOfChapter, promotionFor, SHOP_STUDENT_IDS, CHAPTERS, STUDENTS, studentUnlocked, type StudentId } from './data';
import { chooseLunch, chooseVacation, deploy, deploymentSlotAllowed, newBattle, passedMidterm, promote, sell, setTargetPriority, snackProfile, snackSkillUnavailable, startWave, studentStats, upgrade, useSnackSkill, type Battle, type BattleEvent, type LunchMenuId, type VacationPlanId } from './game/battle';
import { BattleHud, type SnackPanel } from './game/hud';
import { availableCredits, defenseStars, maxMorale, nextResearchCost, RESEARCH, RESEARCH_IDS, researchUnlock, type ResearchId } from './game/research';
import { SNACK_SKILL_IDS, SNACK_SKILLS, type SnackSkillId } from './game/snack-skills';
import { canBind, defaultKeys, keyLabel, loadSave, parseSaveBackup, SHORTCUTS, writeSave, type Save, type Shortcut, type Volume } from './save';
import { battlePage, catalog, chapterRecordStats, chapterSelect, coin, home, icon, researchPage, saveRestorePanel, settingsFields, settingsPage, stageStars, studentCodex } from './views';

type ScreenEntry = 'forward' | 'back' | 'battle';
type Screen = 'home' | 'chapters' | 'shop' | 'codex' | 'student-codex' | 'research' | 'settings' | 'battle';
type Panel = 'pause' | 'settings' | 'restart' | 'result' | 'chapter' | 'restore';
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
  private disposeBoard?: () => void;
  private disposeChapterRoute?: () => void;
  private boardReady = false;
  private replaying = false;
  private speed = 1;
  private placementSlot: number | null = null;
  private hoveredChoice: StudentId | null = null;
  private inspected: number | null = null;
  private hovered: number | null = null;
  private snackPanel: SnackPanel = null;
  private toastTimer = 0;
  private storageError = false;

  constructor(root: HTMLElement) {
    root.innerHTML = '<div id="screen"></div><dialog id="panel" aria-labelledby="dialog-title"></dialog><div id="announcement" class="announcement" role="status" aria-live="polite"></div>';
    this.screenRoot = root.querySelector('#screen')!;
    this.dialog = root.querySelector('#panel')!;
    this.announcement = root.querySelector('#announcement')!;
    this.applyMotionPreference();
    this.renderScreen(false);

    root.addEventListener('click', (event) => this.onClick(event));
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
    document.addEventListener('visibilitychange', () => {
      this.audio.visibility(document.hidden);
      if (document.hidden && this.isBattleActive()) this.persist();
    });
    window.addEventListener('pagehide', () => {
      if (this.isBattleActive()) this.persist();
    });
    window.setInterval(() => {
      if (this.boardReady && this.isBattleActive() && !this.panel && !document.hidden) this.persist();
    }, 1250);
  }

  private applyMotionPreference() {
    document.documentElement.toggleAttribute('data-reduced-motion', this.save.options.reduceMotion || this.motionPreference.matches);
  }

  private renderScreen(focus = true, entry?: ScreenEntry) {
    this.disposeChapterRoute?.();
    this.disposeChapterRoute = undefined;
    if (this.screen === 'home') this.screenRoot.innerHTML = home(this.save);
    if (this.screen === 'chapters') {
      this.screenRoot.innerHTML = chapterSelect(this.save);
      this.disposeChapterRoute = mountChapterRoute(this.screenRoot);
    }
    if (this.screen === 'shop' || this.screen === 'codex') this.screenRoot.innerHTML = catalog(this.screen, this.save, this.flipped);
    if (this.screen === 'student-codex') this.screenRoot.innerHTML = studentCodex(this.save, this.flipped);
    if (this.screen === 'research') this.screenRoot.innerHTML = researchPage(this.save);
    if (this.screen === 'settings') this.screenRoot.innerHTML = settingsPage(this.save.options, this.capture);
    if (this.screen === 'battle' && this.battle) {
      this.screenRoot.innerHTML = battlePage(this.battle, this.save.options);
      this.hud = new BattleHud(this.screenRoot, this.battle.chapter);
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
    this.battle = undefined;
    this.boardReady = false;
  }

  private begin(chapter: number, previous?: Battle | null, replaying = false) {
    this.releaseBoard();
    this.hidePanel();
    const battle = previous ?? newBattle(chapter, 0, this.save.research);
    this.battle = battle;
    this.replaying = replaying;
    if (!replaying) this.save.resume = { chapter, battle };
    this.speed = 1;
    this.placementSlot = null;
    this.hoveredChoice = null;
    this.inspected = null;
    this.hovered = null;
    this.snackPanel = null;
    this.screen = 'battle';
    this.renderScreen(true, 'battle');
    this.persist();
    this.updateMusic();
    window.scrollTo(0, 0);

    if (!previous && !replaying) {
      const entry = CHAPTERS[chapter];
      this.showPanel('chapter', `${chapter + 1}챕터 · ${entry.title}`, `<p class="panel-note">${entry.story}</p>
        <div class="panel-actions"><button type="button" class="button primary" data-action="resume">방어 시작</button></div>`);
    }

    const canvas = this.screenRoot.querySelector<HTMLElement>('#game-canvas')!;
    void import('./game/scene').then(({ mountBattle }) => {
      if (this.battle !== battle) return;
      this.disposeBoard = mountBattle(canvas, battle, {
        active: () => this.battle === battle && this.isBattleActive() && !this.panel && !document.hidden,
        speed: () => this.speed,
        reducedMotion: () => document.documentElement.hasAttribute('data-reduced-motion'),
        highlight: () => this.highlight(),
        layout: (layout) => {
          if (this.battle === battle) this.hud?.resize(layout);
        },
        ready: () => {
          if (this.battle !== battle) return;
          this.boardReady = true;
          this.screenRoot.querySelector('#board-loading')?.remove();
          this.updateHud();
        },
        events: (events) => {
          if (this.battle === battle) this.battleEvents(events);
        },
      });
    }).catch(() => {
      if (this.battle !== battle) return;
      const loading = this.screenRoot.querySelector('#board-loading');
      if (loading) loading.textContent = '지도를 불러오지 못했습니다. 메뉴로 나갔다가 다시 열어 주세요.';
    });
  }

  private selectChapter(chapter: number) {
    if (this.screen !== 'chapters' || this.panel || !Number.isInteger(chapter) || !CHAPTERS[chapter] || chapter > this.save.cleared) return;
    if (this.save.resume?.chapter === chapter) {
      this.begin(chapter, this.save.resume.battle);
    } else if (chapter < this.save.cleared) {
      this.begin(chapter, undefined, true);
    } else if (this.save.resume?.battle) {
      this.showPanel('restart', '이 챕터를 시작할까요?', `<p class="panel-note">이어하기에 저장된 전투를 새 챕터로 바꿉니다.</p>
        <div class="panel-actions"><button type="button" class="button" data-action="panel-back">취소</button>
        <button type="button" class="button primary" data-action="confirm-chapter" data-chapter="${chapter}">시작</button></div>`);
    } else {
      this.begin(chapter);
    }
  }

  private exitBattle(toChapterList = false) {
    if (this.isBattleActive()) this.persist();
    this.releaseBoard();
    this.hidePanel();
    this.navigate(toChapterList ? 'chapters' : 'home');
  }

  private updateHud() {
    if (!this.battle || !this.hud) return;
    if (this.inspected !== null && !this.battle.students.some((unit) => unit.slot === this.inspected)) this.inspected = null;
    this.hud.update(this.battle, {
      ready: this.boardReady, placementSlot: this.placementSlot, inspected: this.inspected, snackPanel: this.snackPanel,
      speed: this.speed, options: this.save.options, progress: this.save, seen: this.save.seen,
    });
  }

  private highlight() {
    if (!this.battle || this.panel) return null;
    const slot = this.placementSlot ?? this.hovered ?? this.inspected;
    if (slot === null) return null;
    const point = mapOfChapter(this.battle.chapter).positions[slot];
    if (!point) return null;
    if (this.snackPanel === 'target') return { point, range: SNACK_SKILLS.notes.range };
    if (this.placementSlot !== null) {
      const kind = this.hoveredChoice ?? this.hud?.focusedPlacement();
      return kind ? { point, range: STUDENTS[kind].range } : null;
    }
    const unit = this.battle.students.find((entry) => entry.slot === slot);
    return unit ? { point, range: studentStats(unit).range } : null;
  }

  private updateMusic() {
    const battle = this.battle;
    const boss = battle?.enemies.find((enemy) => enemy.hp > 0 && isExam(enemy.kind));
    const track = !battle ? 'title' : battle.mode === 'ready' ? 'ready' : battle.mode !== 'wave' ? null
      : boss?.kind === 'finalExam' ? 'finale' : boss ? 'midterm' : 'battle';
    this.audio.setMusic(track, this.panel !== null);
  }

  private showPanel(kind: Panel, title: string, content: string, drawer = false) {
    this.closePlacement();
    if (this.snackPanel) this.setSnackPanel(null);
    this.capture = null;
    this.panel = kind;
    this.dialog.className = drawer ? 'panel drawer' : 'panel sheet';
    this.dialog.innerHTML = `<div class="panel-content"><div class="panel-top"><h2 id="dialog-title" tabindex="-1">${title}</h2>
      <button type="button" class="icon-button" data-action="panel-back" aria-label="닫기">${icon('close')}</button></div>${content}<p class="panel-feedback" role="status" aria-live="polite"></p></div>`;
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>('#dialog-title')?.focus({ preventScroll: true });
    this.updateMusic();
  }

  private hidePanel() {
    this.capture = null;
    this.panel = null;
    this.pendingRestore = null;
    if (this.dialog.open) this.dialog.close();
    this.dialog.replaceChildren();
    this.updateHud();
    this.updateMusic();
  }

  private backPanel() {
    if (this.panel === 'settings') this.pause();
    else if (this.panel === 'result') this.exitBattle(this.replaying);
    else this.hidePanel();
  }

  private pause() {
    if (!this.isBattleActive()) return;
    this.persist();
    const exitHint = this.replaying ? '재도전을 종료하고 메인 메뉴로 이동' : '전투를 저장하고 메인 메뉴로 이동';
    this.showPanel('pause', '일시정지', `<nav class="pause-menu" aria-label="일시정지 메뉴">
      <button type="button" class="menu-button primary" data-action="resume">${icon('play')}<span>계속하기</span>${icon('next', 'menu-end')}</button>
      <button type="button" class="menu-button" data-action="pause-settings">${icon('settings')}<span>설정</span>${icon('next', 'menu-end')}</button>
      <button type="button" class="menu-button" data-action="exit" title="${exitHint}">${icon('exit')}<span>나가기</span>${icon('next', 'menu-end')}</button>
    </nav>`, true);
  }

  private wantStart() {
    if (!this.save.resume) {
      this.begin(0);
      return;
    }
    this.showPanel('restart', '새로 시작할까요?', `<p class="panel-note">진행 중인 전투를 덮어씁니다. 구매한 학생과 도감은 유지됩니다.</p>
      <div class="panel-actions"><button type="button" class="button" data-action="panel-back">취소</button>
      <button type="button" class="button primary" data-action="start-fresh">새로 시작</button></div>`);
  }

  private toggleSpeed() {
    if (!this.battle || this.panel || !this.isBattleActive()) return;
    this.speed = this.speed % 4 + 1;
    this.audio.play('click');
    this.updateHud();
  }

  private chooseSlot(slot: number, keyboard: boolean) {
    if (!this.battle || !this.boardReady || !this.isBattleActive() || this.panel || !mapOfChapter(this.battle.chapter).positions[slot]) return;
    const used = this.battle.students.find((unit) => unit.slot === slot);
    if (this.snackPanel === 'target') {
      if (used) this.castSnackSkill('notes', slot);
      return;
    }
    if (!used && !deploymentSlotAllowed(this.battle, slot)) return;
    this.audio.play('click');
    if (used) {
      this.closePlacement();
      this.inspected = this.inspected === slot ? null : slot;
      this.updateHud();
      if (keyboard && this.inspected !== null) this.hud?.focusTowerMenu();
    } else if (this.placementSlot === slot) {
      this.closePlacement(true);
    } else {
      this.inspected = null;
      this.placementSlot = slot;
      this.hoveredChoice = null;
      this.updateHud();
      this.hud?.focusPlacement();
    }
  }

  private closePlacement(restoreFocus = false) {
    const slot = this.placementSlot;
    if (slot === null) return;
    this.placementSlot = null;
    this.hoveredChoice = null;
    this.updateHud();
    if (restoreFocus) this.hud?.focusSlot(slot);
  }

  private placeTower(kind: StudentId) {
    if (!this.battle || this.placementSlot === null || this.panel) return;
    if (!deploy(this.battle, kind, this.placementSlot)) return;
    this.audio.play('place');
    this.clearToast();
    this.persist();
    this.closePlacement(true);
  }

  private modifyUnit(action: 'upgrade' | 'sell' | 'promote', kind?: StudentId) {
    const battle = this.battle;
    if (!battle || this.inspected === null || this.panel || !this.isBattleActive()) return;
    const change = action === 'promote' ? kind && promote(battle, this.inspected, kind, this.save)
      : (action === 'upgrade' ? upgrade : sell)(battle, this.inspected);
    if (!change) return;
    if (action === 'sell') this.inspected = null;
    else this.hud?.flashUpgrade(this.inspected);
    this.audio.play(action === 'sell' ? 'click' : 'upgrade');
    this.persist();
    this.updateHud();
  }

  private setSnackPanel(panel: SnackPanel, focusToggle = false) {
    this.snackPanel = panel;
    this.updateHud();
    if (focusToggle) this.hud?.focusSnacks();
  }

  private chooseSnackSkill(id: SnackSkillId) {
    if (!this.battle || this.panel || this.snackPanel !== 'open'
      || !SNACK_SKILL_IDS.includes(id) || snackSkillUnavailable(this.battle, id)) return;
    if (id === 'notes') {
      this.inspected = null;
      this.setSnackPanel('target');
      this.hud?.focusSlot(this.battle.students[0].slot);
    } else {
      this.castSnackSkill(id);
    }
  }

  private castSnackSkill(id: SnackSkillId, slot?: number) {
    if (!this.battle || !useSnackSkill(this.battle, id, slot)) return;
    this.audio.play('upgrade');
    this.persist();
    if (id === 'notes') this.setSnackPanel(null, true);
    else this.updateHud();
  }

  private battleEvents(events: BattleEvent[]) {
    if (this.snackPanel === 'target' && this.battle?.mode !== 'wave') this.setSnackPanel(null, true);
    if (this.battle && passedMidterm(this.battle)) this.save.midtermCleared = true;
    let discovery = false;
    for (const event of events) {
      switch (event.type) {
        case 'spawn':
          if (!this.save.seen.includes(event.kind)) {
            this.save.seen.push(event.kind);
            discovery = true;
            const { name, trait } = ENEMIES[event.kind];
            const { armor, magicResistance } = enemyDefense(event.kind);
            if (event.kind === 'brash' || event.kind === 'record' || event.kind === 'schedule'
              || event.kind === 'answerStack' || event.kind === 'filmFolder' || event.kind === 'chalkEraser') {
              this.notify(`${name} 등장 · ${trait}`);
            } else if (armor || magicResistance) {
              this.notify(`${name} 등장 · 방어력 ${armor} · 마법 저항 ${Math.round(magicResistance * 100)}%`);
            }
          }
          if (isExam(event.kind)) {
            this.audio.play('paper-tear');
            this.hud?.showBossEntrance();
          }
          break;
        case 'shot':
          if (snackProfile(event.kind)) this.audio.play('summon');
          else if (event.kind !== 'prankMaster') this.audio.play('hit');
          break;
        case 'snack-strike':
        case 'ink':
        case 'splash':
          this.audio.play('hit');
          break;
        case 'leak':
          this.audio.play('leak');
          break;
        case 'boss':
          this.audio.play('boss');
          break;
        case 'class-start':
          this.audio.play('bell');
          this.persist();
          break;
        case 'clear':
          this.audio.play('clear');
          this.persist();
          break;
        case 'finish':
          this.finish(event.victory);
          break;
      }
    }
    if (discovery) this.persist();
    this.updateHud();
    this.updateMusic();
  }

  private finish(victory: boolean) {
    const battle = this.battle!;
    const chapter = CHAPTERS[battle.chapter];
    const next = victory && battle.chapter + 1 < CHAPTERS.length ? battle.chapter + 1 : null;
    const record = { morale: battle.hp, maxMorale: maxMorale(battle.research), leaks: battle.leaks };
    const moraleRatio = record.morale / record.maxMorale;
    const previousRecord = this.save.chapterRecords[battle.chapter];
    const previousRatio = previousRecord ? previousRecord.morale / previousRecord.maxMorale : 0;
    const recordImproved = victory && (!previousRecord || moraleRatio > previousRatio
      || (moraleRatio === previousRatio && record.leaks < previousRecord.leaks));
    const stars = victory ? defenseStars(record.morale, record.maxMorale) : 0;
    const previousStars = this.save.stars[battle.chapter];
    const credits = Math.max(0, stars - previousStars);
    if (victory) this.save.stars[battle.chapter] = previousStars + credits;
    if (recordImproved) this.save.chapterRecords[battle.chapter] = record;
    let reward = 0;
    if (!this.replaying) {
      if (victory && this.save.cleared <= battle.chapter) {
        reward = chapter.reward;
        this.save.coins += reward;
        this.save.cleared = battle.chapter + 1;
      }
      this.save.resume = victory ? (next === null ? null : { chapter: next, battle: null }) : { chapter: battle.chapter, battle: null };
    }
    this.persist();
    if (victory) this.audio.play('page-turn');
    this.audio.play(victory ? 'win' : 'lose');
    const canAdvance = !this.replaying && next !== null && this.save.resume?.chapter === next;
    const lastClear = victory && next === null && !this.replaying;
    const title = victory ? (lastClear ? '최후의 종례' : '종례가 울렸다') : '전투 패배';
    const note = victory
      ? (lastClear ? '모든 챕터를 완료했습니다.' : `${chapter.title} 완료`)
      : battle.loss === 'boss' ? '시험지가 교실 끝에 도달했습니다.' : '정신력을 모두 잃었습니다.';
    this.showPanel('result', title, `<p class="panel-note">${note}</p>
      ${victory ? `<p class="result-stars">${stageStars(stars)}</p>
        <div class="result-record"><strong>${recordImproved ? '개인 최고 기록' : '이번 방어 기록'}</strong>${chapterRecordStats(record)}</div>` : ''}
      ${reward > 0 ? `<p class="result-reward">${coin()} 상점 코인 <strong>+${reward}</strong></p>` : ''}
      ${credits > 0 ? `<p class="result-reward">학점 <strong>+${credits}</strong></p>` : ''}
      <div class="panel-actions">
        ${this.replaying ? '<button type="button" class="button" data-action="exit-chapter-list">챕터 선택</button>' : '<button type="button" class="button" data-action="exit">메인 메뉴</button>'}
        <button type="button" class="button${canAdvance ? '' : ' primary'}" data-action="retry">다시 도전</button>
        ${canAdvance ? '<button type="button" class="button primary" data-action="next-chapter">다음 챕터</button>' : ''}
      </div>`);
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

  private learn(id: ResearchId) {
    if (this.screen !== 'research' || !RESEARCH_IDS.includes(id)) return;
    const { research, stars, unlocked } = this.save;
    const cost = nextResearchCost(id, research, unlocked);
    if (cost === undefined || cost > availableCredits(stars, research)) return;
    research[id] = (research[id] ?? 0) + 1;
    const student = researchUnlock(id);
    if (student) unlocked.push(student);
    this.persist();
    this.audio.play('purchase');
    this.renderScreen(false);
    this.screenRoot.querySelector<HTMLElement>(`#research-${id}`)?.focus({ preventScroll: true });
    this.notify(`${RESEARCH[id].name} 완료`);
  }

  private toggleMute() {
    const options = this.save.options;
    options.muted = !options.muted;
    this.audio.apply(options);
    this.persist();
    const label = options.muted ? '음소거 해제' : '음소거';
    const graphic = icon(options.muted ? 'mute' : 'sound');
    document.querySelectorAll<HTMLButtonElement>('[data-action="mute"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(options.muted));
      if (button.classList.contains('sound-toggle')) {
        button.setAttribute('aria-label', label);
        button.title = label;
        button.innerHTML = graphic;
      } else {
        button.innerHTML = `${graphic}<span>${label}</span>`;
      }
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
    this.save = incoming;
    this.storageError = false;
    this.audio.apply(incoming.options);
    this.applyMotionPreference();
    this.hidePanel();
    this.navigate('home');
    this.notify('저장 파일을 복원했습니다.');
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
    const option = target.closest<HTMLButtonElement>('.placement-option');
    if (option && !(related instanceof Node && option.contains(related))) {
      if (event.type === 'pointerover') this.hoveredChoice = option.dataset.student as StudentId;
      if (event.type === 'pointerout') this.hoveredChoice = null;
    }
    const slot = target.closest<HTMLElement>('.board-slot');
    if (!slot || (related instanceof Node && slot.contains(related))) return;
    this.hovered = event.type === 'pointerover' || event.type === 'focusin' ? Number(slot.dataset.slot) : null;
  }

  private onKey(event: KeyboardEvent) {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const code = event.code || event.key;
    if (code === 'Escape' && this.snackPanel && !this.panel) {
      event.preventDefault();
      this.setSnackPanel(null, true);
      return;
    }
    if (this.placementSlot !== null && !this.panel) {
      if (code === 'Escape' || code === 'Tab') {
        if (code === 'Escape') event.preventDefault();
        this.closePlacement(true);
        return;
      }
      if (this.hud?.movePlacementFocus(code)) {
        event.preventDefault();
        this.hoveredChoice = null;
        return;
      }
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
    if (button?.dataset.action !== 'slot' && !event.target.closest('#placement-menu')) this.closePlacement();
    if (this.snackPanel === 'open' && !event.target.closest('.snack-tools')) this.setSnackPanel(null);
    if (!button) {
      if (this.inspected !== null && event.target.closest('#game-canvas')) {
        this.inspected = null;
        this.updateHud();
      }
      return;
    }
    if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    this.audio.unlock();
    const action = button.dataset.action;
    const card = button.dataset.card!;
    switch (action) {
      case 'new': this.audio.play('click'); this.wantStart(); break;
      case 'chapters': this.audio.play('click'); this.navigate('chapters'); break;
      case 'select-chapter': this.audio.play('click'); this.selectChapter(Number(button.dataset.chapter)); break;
      case 'confirm-chapter': {
        const chapter = Number(button.dataset.chapter);
        if (this.screen === 'chapters' && this.panel === 'restart' && chapter === this.save.cleared && CHAPTERS[chapter]) this.begin(chapter);
        break;
      }
      case 'start-fresh': this.audio.play('click'); this.begin(0); break;
      case 'continue':
        if (this.save.resume) {
          this.audio.play('click');
          this.begin(this.save.resume.chapter, this.save.resume.battle);
        }
        break;
      case 'home': case 'shop': case 'codex': case 'student-codex': case 'research': case 'settings':
        this.audio.play('click');
        this.navigate(action);
        break;
      case 'flip': this.toggleCard(button, card); break;
      case 'buy': this.purchase(card as StudentId); break;
      case 'learn': this.learn(button.dataset.research as ResearchId); break;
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
      case 'place': this.placeTower(button.dataset.student as StudentId); break;
      case 'cancel-placement': this.audio.play('click'); this.closePlacement(true); break;
      case 'slot': this.chooseSlot(Number(button.dataset.slot), event.detail === 0); break;
      case 'upgrade': case 'sell': this.modifyUnit(action); break;
      case 'promote': this.modifyUnit(action, button.dataset.student as StudentId); break;
      case 'target-priority':
        if (this.battle && this.inspected !== null && !this.panel
          && setTargetPriority(this.battle, this.inspected, button.dataset.priority)) {
          this.audio.play('click');
          this.persist();
          this.updateHud();
        }
        break;
      case 'snacks':
        if (this.isBattleActive() && !this.panel) {
          this.audio.play('click');
          this.inspected = null;
          this.setSnackPanel(this.snackPanel ? null : 'open', true);
        }
        break;
      case 'snack-skill': this.chooseSnackSkill(button.dataset.skill as SnackSkillId); break;
      case 'start-now':
        if (this.battle && this.boardReady && !this.panel && this.battle.mode === 'ready') {
          const wasFocused = document.activeElement === button;
          this.battleEvents(startWave(this.battle));
          if (wasFocused) {
            this.screenRoot.querySelector<HTMLElement>('[data-screen-title]')?.focus({ preventScroll: true });
          }
        }
        break;
      case 'choose-lunch': case 'choose-vacation':
        if (this.battle && !this.panel) {
          const chosen = action === 'choose-lunch' ? chooseLunch(this.battle, button.dataset.menu as LunchMenuId)
            : chooseVacation(this.battle, button.dataset.plan as VacationPlanId);
          if (!chosen) break;
          this.audio.play('click');
          this.persist();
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
      case 'exit-chapter-list': this.audio.play('click'); this.exitBattle(true); break;
      case 'next-chapter':
        if (this.panel === 'result' && this.battle?.mode === 'victory' && this.save.resume?.chapter === this.battle.chapter + 1) {
          this.begin(this.save.resume.chapter, this.save.resume.battle);
        }
        break;
      case 'retry':
        if (this.panel === 'result' && this.battle) {
          const replaying = this.replaying || this.battle.mode === 'victory';
          this.begin(this.battle.chapter, undefined, replaying);
        }
        break;
    }
  }
}

new GameApp(document.querySelector<HTMLElement>('#app')!);
