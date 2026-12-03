import { art, chapterOf, DAMAGE_LABELS, damageTypeOf, ENEMIES, enemyDefense, isExam, isFinaleBoss, mapOfChapter, mapPaths, MAX_UNIT_LEVEL, promotionFor, STUDENTS, studentTexture, type ChapterId, type Point, type StudentId } from '../data';
import { breadGuardStats, currentPlan, currentWave, deploymentPrice, deploymentSlotAllowed, FINAL_EXAM_PHASES, finalExamWarning, hasRevisedFormation, hasScheduleWarning, isVacationStage, LUNCH_BONUS, LUNCH_MENUS, MIDTERM_PHASES, pathLength, pointOnPath, promotionRequirement, remainingLatches, sellValue, snackSkillUnavailable, studentKind, studentStats, TARGET_PRIORITY_LABELS, upgradeCost, VACATION_PLANS, waitingForTutorialPlacement, type Battle, type Enemy, type LunchMenuId, type PromotionProgress, type Student, type TargetPriority } from './battle';
import { lunchChoiceText } from './lunch';
import { keyLabel, type Options } from '../save';
import { coin, formatRange, icon, iconButton, type Icon } from '../ui';
import { screenPoint, withinView, type BoardLayout } from './layout';
import { SCHOOL_EVENTS } from './school-events';
import { SNACK_SKILLS, TIMED_SNACK_SKILLS, type SnackSkillId } from './snack-skills';

export type SnackPanel = 'open' | 'target' | null;
export type ActionPreview = { button: HTMLButtonElement; touch: boolean };
type RangePreview = { point: Point; range: number };

const TUTORIAL_GUIDES = [
  '빈 자리를 눌러 학생을 배치하세요.',
  '학생을 눌러 강화 메뉴를 여세요.',
  '학생을 추가하거나 강화하세요.',
];

interface Controls {
  ready: boolean;
  placementSlot: number | null;
  placementChoice?: StudentId;
  chosenPlacement: StudentId | null;
  lunchPreview: LunchMenuId | null;
  lunchTouch: LunchMenuId | null;
  salePending: Student | null;
  inspected: number | null;
  enemy?: Enemy;
  actionPreview: ActionPreview | null;
  snackPanel: SnackPanel;
  speed: number;
  options: Options;
  progress: PromotionProgress;
  towerPanel: 'target' | 'promotion' | null;
}

const placementDirections: Readonly<Record<string, readonly number[]>> = {
  ArrowUp: [0, 0, 1, 0, 5, 0],
  ArrowRight: [1, 1, 2, 2, 3, 0],
  ArrowDown: [3, 2, 3, 3, 3, 4],
  ArrowLeft: [5, 0, 3, 4, 4, 5],
};

const towerAngles = [-90, 30, 150];
const actionPreviewGap = 9;
const actionPreviewMinSide = 205;
const visibleEvents = ['nightStudy', 'groupProject', 'seatSwap', 'examSeason'];
const initialStageFill = 0.18;

function towerAction(action: string, graphic: Icon, label: string, angle: number, price?: number) {
  const promotionLabel = action === 'open-promotion' && price !== undefined ? '<small class="tower-action-label">전직</small>' : '';
  return `<button type="button" class="tower-action" data-action="${action}" aria-label="${label}" title="${label}" style="--angle: ${angle}deg">
    ${icon(graphic)}${promotionLabel}${price === undefined ? '' : `<small>${coin()}${price}</small>`}</button>`;
}

function previewMarkup({ name, titleId, role, description, stats, cost, note, unavailable }: {
  name: string; titleId?: string; role?: string; description: string; stats?: string; cost?: string; note?: string; unavailable?: boolean;
}) {
  return `<div class="battle-preview-title"><strong${titleId ? ` id="${titleId}"` : ''}>${name}</strong>${role ? `<span>${role}</span>` : ''}</div>
    <p>${description}</p>
    ${stats ? `<p class="battle-preview-stats">${stats}</p>` : ''}
    ${cost ? `<div class="battle-preview-footer"><strong>${cost}</strong>
      ${note ? `<span${unavailable ? ' class="unavailable"' : ''}>${note}</span>` : ''}
    </div>` : ''}`;
}

function enemyStat(graphic: Icon, label: string, value: string | number) {
  return `<div><dt>${icon(graphic)}${label}</dt><dd>${value}</dd></div>`;
}

export class BattleHud {
  private readonly board: HTMLElement;
  private readonly rangeIndicator: HTMLElement;
  private readonly morale: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly period: HTMLElement;
  private readonly periodNumber: HTMLElement;
  private readonly waveBriefing: HTMLElement;
  private readonly waveEntrances: HTMLElement;
  private readonly eventCues: HTMLElement;
  private readonly waveOpening: HTMLElement;
  private readonly waveBoss: HTMLElement;
  private readonly countdown: HTMLButtonElement;
  private readonly seconds: HTMLElement;
  private readonly dots: HTMLElement[];
  private readonly periodAlert: HTMLElement;
  private readonly eventBox: HTMLElement;

  private readonly breakBox: HTMLElement;
  private readonly breakEmblem: HTMLElement;
  private readonly breakStatus: HTMLElement;
  private readonly lunchChoices: HTMLElement;
  private readonly lunchOptions: HTMLButtonElement[];
  private readonly lunchDetails: HTMLElement[];
  private readonly lunchPreview: HTMLElement;
  private readonly lunchTapHint: HTMLElement;
  private readonly iceCreamSummary: HTMLElement;
  private readonly iceCreamDetail: HTMLElement;
  private readonly vacationChoices: HTMLElement;
  private readonly snackToggle: HTMLButtonElement;

  private readonly snackCount: HTMLElement;
  private readonly snackOptions: HTMLElement;
  private readonly snackTarget: HTMLElement;
  private readonly skillButtons: HTMLButtonElement[];
  private readonly speed: HTMLButtonElement;
  private readonly pause: HTMLButtonElement;
  private readonly slots: HTMLButtonElement[];
  private readonly placement: HTMLElement;
  private readonly placementConfirm: HTMLButtonElement;
  private readonly placementCancel: HTMLButtonElement;
  private readonly placementPreview: HTMLElement;
  private readonly placementInfo: HTMLElement;
  private readonly actionPreview: HTMLElement;
  private readonly enemyDetails: HTMLElement;
  private readonly enemyInfo: HTMLElement;
  private readonly options: HTMLButtonElement[];
  private readonly detail: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly bossHealth: HTMLProgressElement;
  private readonly bossPhases: HTMLElement;
  private bossPhaseKey = "";
  private progressWave = -1;
  private stageFill = initialStageFill;
  private readonly positions: readonly Point[];
  private readonly mapMarkers: { element: HTMLElement; point: Point }[];
  private placementSlot: number | null = null;
  private placementPreviewKey = '';
  private actionPreviewMarkup = '';
  private previewAnchor?: HTMLButtonElement;
  private enemyDetailKey = '';
  private rangePreview: RangePreview | null = null;
  private detailSlot: number | null = null;
  private detailKey = '';
  private layout?: BoardLayout;

  constructor(root: HTMLElement, chapter: ChapterId, wave = 0) {
    const map = mapOfChapter(chapter, wave);
    this.positions = map.positions;
    const markerPoints = mapPaths(map).map((_, lane) => pointOnPath(chapter, 67, lane, wave));
    markerPoints.push(pointOnPath(chapter, pathLength(chapter, 0, wave) - 71, 0, wave));
    this.mapMarkers = [...root.querySelectorAll<HTMLElement>('[data-map-marker]')]
      .map((element, index) => ({ element, point: markerPoints[index] }));
    const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    this.board = find('.board');
    this.rangeIndicator = find('#range-preview');
    this.morale = find('#morale');
    this.coins = find('#field-coins');
    this.period = find('#period');
    this.periodNumber = find('#period-number');
    this.waveBriefing = find('#wave-briefing');
    this.eventCues = find('#wave-event-cues');
    this.waveEntrances = find('#wave-entrances');
    this.waveOpening = find('#wave-opening');
    this.waveBoss = find('#wave-boss');
    this.countdown = find('#prep-countdown');
    this.seconds = find('#prep-countdown strong');
    this.dots = [...root.querySelectorAll<HTMLElement>('#period-track i')];
    this.periodAlert = find('#period-alert');
    this.eventBox = find('#school-event');
    this.breakBox = find('#break-box');
    this.breakEmblem = find('#break-emblem');
    this.breakStatus = find('#break-status');
    this.lunchChoices = find('#lunch-choices');
    this.lunchOptions = [...this.lunchChoices.querySelectorAll<HTMLButtonElement>('.lunch-option')];
    this.lunchDetails = [...this.lunchChoices.querySelectorAll<HTMLElement>('[data-lunch-detail]')];
    this.lunchPreview = find('#lunch-preview');
    this.lunchTapHint = find('#lunch-tap-hint');
    this.iceCreamSummary = find('#lunch-summary-iceCream');
    this.iceCreamDetail = find('#lunch-detail-iceCream .lunch-effect');
    this.vacationChoices = find('#vacation-choices');
    this.snackToggle = find('#snack-toggle');
    this.snackCount = find('#snack-count');
    this.snackOptions = find('#snack-options');
    this.snackTarget = find('#snack-target');
    this.skillButtons = [...this.snackOptions.querySelectorAll<HTMLButtonElement>('.snack-skill')];
    this.speed = find('#speed-button');
    this.pause = find('.pause-button');
    this.slots = [...root.querySelectorAll<HTMLButtonElement>('.board-slot')];
    this.placement = find('#placement-menu');
    this.placementConfirm = find('#placement-confirm');
    this.placementCancel = find('.placement-cancel');
    this.placementPreview = find('#placement-preview');
    this.placementInfo = find('#placement-info');
    this.actionPreview = find('#action-preview');
    this.enemyDetails = find('#enemy-details');
    this.enemyInfo = find('#enemy-info');
    this.options = [...this.placement.querySelectorAll<HTMLButtonElement>('.placement-option')];
    this.detail = find('#tower-menu');
    this.boss = find('#boss-meter');
    this.bossHealth = find('#boss-meter progress');
    this.bossPhases = find('.boss-phases');
  }

  resize(layout: BoardLayout) {
    this.layout = layout;
    for (const { element, point } of this.mapMarkers) {
      const screen = screenPoint(point, layout);
      element.hidden = !withinView(screen, layout);
      if (element.hidden) continue;
      const half = element.offsetWidth / 2 + 5;
      const x = Math.max(half, Math.min(screen.x, layout.width - half));
      element.style.setProperty('--x', `${x}px`);
      element.style.setProperty('--y', `${screen.y}px`);
    }
    const diameter = 60 * Math.min(layout.scaleX, layout.scaleY);
    this.slots.forEach((slot, index) => {
      const point = screenPoint(this.positions[index], layout);
      slot.hidden = !withinView(point, layout);
      slot.style.setProperty('--x', `${point.x}px`);
      slot.style.setProperty('--y', `${point.y}px`);
      slot.style.setProperty('--tower-hit', `${Math.max(30, diameter)}px`);
      slot.style.setProperty('--sprite-rise', `${6 * layout.scaleY}px`);
      slot.tabIndex = slot.hidden ? -1 : 0;
    });
    this.positionPlacement();
    this.positionTowerMenu();
    this.positionRangePreview();
    this.positionActionPreview();
  }

  setRangePreview(preview: RangePreview | null) {
    if (preview?.point === this.rangePreview?.point && preview?.range === this.rangePreview?.range) return;
    this.rangePreview = preview;
    this.positionRangePreview();
  }

  private positionRangePreview() {
    const { rangePreview: preview, layout, rangeIndicator } = this;
    if (!preview || !layout) {
      rangeIndicator.hidden = true;
      return;
    }

    const center = screenPoint(preview.point, layout);
    rangeIndicator.hidden = !withinView(center, layout);
    if (rangeIndicator.hidden) return;

    rangeIndicator.style.left = `${center.x}px`;
    rangeIndicator.style.top = `${center.y}px`;
    rangeIndicator.style.width = `${2 * preview.range * layout.scaleX}px`;
    rangeIndicator.style.height = `${2 * preview.range * layout.scaleY}px`;
  }

  focusSlot(slot: number) {
    this.slots[slot].focus({ preventScroll: true });
  }

  showBossEntrance() {
    this.animatePaper(this.board, 'boss-paper-tear');
  }

  flashUpgrade(slot: number) {
    this.animatePaper(this.slots[slot], 'upgrade-ink');
  }

  private animatePaper(parent: HTMLElement, className: string) {
    if (document.documentElement.hasAttribute('data-reduced-motion')) return;
    parent.querySelector(`.${className}`)?.remove();
    const effect = document.createElement('span');
    effect.className = className;
    effect.setAttribute('aria-hidden', 'true');
    effect.addEventListener('animationend', () => effect.remove(), { once: true });
    parent.append(effect);
  }

  focusPlacement() {
    this.options[0].focus({ preventScroll: true });
  }

  focusedPlacement(): StudentId | undefined {
    return this.options.find((button) => button.matches(':focus-visible'))?.dataset.student as StudentId | undefined;
  }

  movePlacementFocus(code: string): boolean {
    const direction = placementDirections[code];
    if (!direction) return false;
    const focused = this.options.findIndex((button) => button === document.activeElement);
    this.options[direction[focused] ?? 0].focus({ preventScroll: true });
    return true;
  }

  movePlacementTab(backward: boolean): boolean {
    if (this.placement.hidden) return false;
    const order = [...this.options, this.placementCancel];
    if (!this.placementConfirm.hidden && !this.placementConfirm.disabled) order.push(this.placementConfirm);
    const focused = order.findIndex((button) => button === document.activeElement);
    const step = backward ? -1 : 1;
    const next = focused < 0 ? (backward ? order.length - 1 : 0) : (focused + order.length + step) % order.length;
    order[next].focus({ preventScroll: true });
    return true;
  }

  focusTowerMenu(action?: string) {
    const preferred = action ? this.detail.querySelector<HTMLButtonElement>(`[data-action="${action}"]`) : null;
    const first = this.detail.querySelector<HTMLButtonElement>('button[aria-pressed="true"], button.tower-action:not([aria-disabled="true"])');
    (preferred ?? first)?.focus({ preventScroll: true });
  }

  focusedLunch(): LunchMenuId | undefined {
    return this.lunchOptions.find((option) => option.matches(':focus-visible'))?.dataset.menu as LunchMenuId | undefined;
  }

  private updateLunchChoices(battle: Battle, { lunchPreview, lunchTouch }: Controls) {
    const iceCream = lunchChoiceText(battle, 'iceCream');
    if (this.iceCreamSummary.textContent !== iceCream.summary) this.iceCreamSummary.textContent = iceCream.summary;
    if (this.iceCreamDetail.textContent !== iceCream.detail) this.iceCreamDetail.textContent = iceCream.detail;
    const showHint = lunchPreview !== null && lunchPreview === lunchTouch;
    this.lunchPreview.hidden = lunchPreview === null;
    this.lunchTapHint.hidden = !showHint;
    for (const [index, option] of this.lunchOptions.entries()) {
      const active = option.dataset.menu === lunchPreview;
      option.classList.toggle('is-previewed', active);
      option.setAttribute('aria-describedby', `lunch-detail-${option.dataset.menu}${active && showHint ? ' lunch-tap-hint' : ''}`);
      if (active) this.lunchPreview.style.setProperty('--preview-tip', `${(index + 0.5) / this.lunchOptions.length * 100}%`);
    }
    for (const description of this.lunchDetails) description.hidden = description.dataset.lunchDetail !== lunchPreview;
  }

  focusSnacks() {
    this.snackToggle.focus({ preventScroll: true });
  }

  private updateSnacks(battle: Battle, controls: Controls) {
    const open = controls.snackPanel === 'open';
    const targeting = controls.snackPanel === 'target';
    this.snackToggle.disabled = !controls.ready;
    this.snackToggle.setAttribute('aria-expanded', String(open));
    const label = targeting ? '대상 선택 취소' : `간식 스킬, ${battle.snacks.count}개 보유`;
    this.snackToggle.setAttribute('aria-label', label);
    this.snackToggle.title = label;
    this.snackToggle.classList.toggle('is-targeting', targeting);
    this.snackCount.hidden = targeting;
    this.snackCount.textContent = String(battle.snacks.count);
    this.snackOptions.hidden = !open;
    this.snackTarget.hidden = !targeting;
    if (!open) return;
    for (const button of this.skillButtons) {
      const id = button.dataset.skill as SnackSkillId;
      const unavailable = snackSkillUnavailable(battle, id);
      const status = button.querySelector<HTMLElement>('.snack-skill-state')!;
      const label = unavailable ?? '사용 가능';
      if (status.textContent !== label) status.textContent = label;
      button.setAttribute('aria-disabled', String(Boolean(unavailable)));
    }
  }

  private updateWaveBriefing(battle: Battle) {
    const plan = currentPlan(battle);
    const opening = plan[0];
    const first = opening.lane;
    const lanes = new Set(plan.map(({ lane }) => lane));
    const numbers = [...lanes].sort((a, b) => a - b).map((lane) => lane + 1);
    const labels = mapOfChapter(battle.chapter, battle.wave).laneNames;
    const counts = plan.reduce((tally, { lane }) => tally.set(lane, (tally.get(lane) ?? 0) + 1), new Map<number, number>());
    const primary = [...lanes].reduce((most, lane) => counts.get(lane)! > counts.get(most)! ? lane : most, first);
    this.waveEntrances.textContent = labels
      ? (battle.chapter === 'presentation-contest' ? `주 진입 · ${primary + 1}번 ${labels[primary]}`
        : lanes.size > 1 ? `입구 ${numbers.join('·')} · ${first + 1}번 ${labels[first]}부터` : `입구 · ${labels[first]}`)
      : lanes.size > 1 ? `입구 ${numbers.join('·')} · ${first + 1}번부터` : `입구 ${first + 1} 사용`;
    const following = (labels || hasRevisedFormation(battle)) && plan.find(({ kind, lane }) => kind !== opening.kind || lane !== first);
    this.waveOpening.hidden = !following;
    const enemyWithEntrance = ({ kind, lane }: typeof opening) => `${lanes.size > 1 ? `${lane + 1}번 ` : ''}${ENEMIES[kind].name}`;
    this.waveOpening.textContent = following ? `${enemyWithEntrance(opening)} → ${enemyWithEntrance(following)}` : '';
    const cues = [...new Set(plan.map(({ kind }) => kind))].flatMap((kind) => {
      const enemy = ENEMIES[kind];
      return 'cue' in enemy ? [`<span><b>${enemy.name}</b> · ${enemy.cue}</span>`] : [];
    });
    this.eventCues.hidden = cues.length === 0;
    this.eventCues.innerHTML = cues.join('');
    const boss = plan.find(({ kind }) => isExam(kind));
    this.waveBoss.hidden = !boss;
    this.waveBoss.textContent = boss ? `보스 ${ENEMIES[boss.kind].name} · 입구 ${boss.lane + 1}` : '';
    for (const [lane, { element }] of this.mapMarkers.entries()) {
      if (element.classList.contains('map-exit')) continue;
      const state = lane === first ? 'first' : lanes.has(lane) ? 'active' : 'idle';
      element.dataset.incoming = state;
      element.setAttribute('aria-label', `적 입구 ${lane + 1}${labels ? ` ${labels[lane]}` : ''} · ${state === 'first' ? '첫 출현' : state === 'active' ? '사용' : '이번 스테이지 미사용'}`);
    }
  }

  update(battle: Battle, controls: Controls) {
    const total = chapterOf(battle.chapter).waves.length;
    this.morale.textContent = String(battle.hp);
    this.coins.textContent = battle.coins.toLocaleString('ko-KR');
    this.period.setAttribute('aria-valuenow', String(battle.wave + 1));
    this.period.setAttribute('aria-valuetext', `${total}개 중 ${battle.wave + 1}번째 스테이지`);
    this.waveBriefing.hidden = battle.mode !== 'ready';
    const bossWarning = finalExamWarning(battle);
    const disrupted = hasScheduleWarning(battle) || Boolean(bossWarning);
    this.period.classList.toggle('is-warning', disrupted);
    this.periodAlert.hidden = !disrupted;
    this.periodAlert.title = bossWarning ? '보스 페이즈 전환' : '전투 흐름 교란';
    if (this.progressWave !== battle.wave) {
      this.progressWave = battle.wave;
      this.stageFill = initialStageFill;
      this.periodNumber.textContent = `${battle.wave + 1} / ${total}`;
      this.updateWaveBriefing(battle);
    }
    if (battle.mode === 'wave') {
      // Reinforcements can increase the live enemy count after the bar has advanced.
      const stageProgress = (battle.spawnIndex - battle.enemies.length) / currentPlan(battle).length;
      this.stageFill = Math.max(this.stageFill, Math.min(0.98, stageProgress));
    }
    this.dots.forEach((dot, index) => {
      const done = index < battle.wave || battle.mode === 'victory';
      const current = index === battle.wave && battle.mode !== 'victory';
      dot.classList.toggle('current', current);
      dot.style.setProperty('--fill', String(done ? 1 : current ? this.stageFill : 0));
    });
    const eventId = currentWave(battle).schoolEvent;
    this.eventBox.hidden = !eventId || !visibleEvents.includes(eventId);
    if (!this.eventBox.hidden && eventId && this.eventBox.dataset.event !== eventId) {
      this.eventBox.dataset.event = eventId;
      this.eventBox.innerHTML = `${icon(`event-${eventId}`)}<span>${SCHOOL_EVENTS[eventId].rule}</span>`;
      this.eventBox.title = SCHOOL_EVENTS[eventId].name;
    }
    this.countdown.hidden = battle.mode !== 'ready';
    const waiting = waitingForTutorialPlacement(battle);
    this.countdown.disabled = !controls.ready || this.countdown.hidden || waiting;
    if (!this.countdown.hidden) {
      const remaining = Math.ceil(battle.preparation);
      this.seconds.textContent = waiting ? '' : `${remaining}초`;
      this.countdown.setAttribute('aria-label', waiting ? '학생을 배치하면 시작됩니다' : `${remaining}초 후 시작, 지금 시작`);
      this.countdown.title = waiting ? '학생을 배치하면 시작됩니다' : '지금 시작';
    }
    const tutorial = battle.chapter === 0 && battle.mode === 'ready' ? TUTORIAL_GUIDES[battle.wave] : undefined;
    const lunch = battle.mode === 'ready' && Boolean(battle.lunch);
    const menu = battle.lunch?.menu;
    const lunchEffect = battle.mode === 'wave' && (menu === 'chicken' || menu === 'curry' || menu === 'milk');
    const plan = battle.vacation;
    const vacation = isVacationStage(battle.chapter, battle.wave)
      && (battle.mode === 'ready' || (battle.mode === 'wave' && plan === 'rest'));
    this.breakBox.hidden = !tutorial && !lunch && !lunchEffect && !vacation;
    this.lunchChoices.hidden = vacation || !lunch || Boolean(menu);
    this.vacationChoices.hidden = !vacation || battle.mode !== 'ready' || Boolean(plan);
    if (!this.lunchChoices.hidden) this.updateLunchChoices(battle, controls);
    if (!this.breakBox.hidden) {
      const emblem = tutorial ? 'tutorial' : vacation ? 'vacation' : 'lunch';
      const lunchStatus = !menu ? `점심시간 · 전투 코인 +${LUNCH_BONUS.coins}`
        : lunchEffect ? `${LUNCH_MENUS[menu].name} · ${lunchChoiceText(battle, menu).summary}` : `${LUNCH_MENUS[menu].name} 선택 완료`;
      const status = tutorial ?? (vacation
        ? plan ? VACATION_PLANS[plan].effect : '방학 계획을 고르세요.'
        : lunchStatus);
      if (this.breakEmblem.dataset.icon !== emblem) {
        this.breakEmblem.dataset.icon = emblem;
        this.breakEmblem.innerHTML = icon(emblem);
      }
      if (this.breakStatus.textContent !== status) this.breakStatus.textContent = status;
    }
    this.pause.title = `일시정지 · ${keyLabel(controls.options.keys.pause)}`;
    this.speed.querySelector('span')!.textContent = `${controls.speed}×`;
    this.speed.title = `배속 변경 · ${keyLabel(controls.options.keys.speed)}`;
    this.speed.setAttribute('aria-label', `배속 변경, 현재 ${controls.speed}배`);
    this.updateSnacks(battle, controls);

    const bySlot = new Map(battle.students.map((unit) => [unit.slot, unit]));
    this.slots.forEach((slot, index) => {
      const unit = bySlot.get(index);
      const placing = controls.placementSlot === index;
      const restricted = controls.ready && !unit && !deploymentSlotAllowed(battle, index);
      const targeting = controls.snackPanel === 'target';
      slot.disabled = !controls.ready || restricted || (targeting && !unit);
      slot.classList.toggle('restricted', restricted);
      slot.classList.toggle('skill-target', targeting && Boolean(unit));
      slot.classList.toggle('occupied', Boolean(unit));
      slot.classList.toggle('placing', placing);
      const inspected = controls.inspected === index;
      slot.classList.toggle('inspected', inspected);
      if (unit && targeting) {
        slot.removeAttribute('aria-expanded');
        slot.removeAttribute('aria-controls');
      } else if (unit) {
        slot.setAttribute('aria-expanded', String(inspected));
        slot.setAttribute('aria-controls', 'tower-menu');
      } else {
        slot.setAttribute('aria-expanded', String(placing));
        slot.setAttribute('aria-controls', 'placement-menu');
      }
      slot.setAttribute('aria-label', unit
        ? `${targeting ? '필기 공유 대상, ' : ''}${STUDENTS[studentKind(unit)].name} ${unit.level}단계, ${index + 1}번 지점`
        : `배치 지점 ${index + 1}${restricted ? ' 사용 불가' : ''}`);
    });
    const placementChanged = this.placementSlot !== controls.placementSlot;
    this.placementSlot = controls.placementSlot;
    this.placement.hidden = this.placementSlot === null;
    const selected = controls.chosenPlacement;
    const availableSlot = this.placementSlot !== null && !bySlot.has(this.placementSlot) && deploymentSlotAllowed(battle, this.placementSlot);
    const confirmable = selected !== null && controls.placementChoice === selected && !this.placement.hidden;
    this.placementConfirm.hidden = !confirmable;
    this.placementConfirm.disabled = !confirmable || !availableSlot || battle.coins < deploymentPrice(selected);
    if (selected) {
      this.placementConfirm.setAttribute('aria-label', `${STUDENTS[selected].name} 배치, 전투 코인 ${deploymentPrice(selected)}`);
    }
    if (this.placementSlot !== null) {
      for (const button of this.options) {
        const kind = button.dataset.student as StudentId;
        const price = deploymentPrice(kind);
        const unaffordable = battle.coins < price;
        button.toggleAttribute('data-unaffordable', unaffordable);
        button.setAttribute('aria-label', `${STUDENTS[kind].name}, 전투 코인 ${price}${unaffordable ? ', 코인 부족' : ''}`);
        button.toggleAttribute('data-touch-preview', kind === selected);
        button.classList.toggle('is-previewed', kind === controls.placementChoice);
      }
    }
    const previewChanged = this.updatePlacementPreview(battle, controls.placementChoice, selected, availableSlot);

    const exam = battle.enemies.find((entry) => isExam(entry.kind) && entry.hp > 0);
    const bossHidden = !exam || battle.mode !== 'wave';
    this.boss.hidden = bossHidden;
    this.boss.classList.toggle('boss-warning', Boolean(bossWarning) || exam?.phase === 4 || (exam?.kind === 'exam' && exam.phase === 3));
    if (exam) {
      this.bossHealth.value = exam.hp / exam.maxHp;
      const name = ENEMIES[exam.kind].name;
      const phases = exam.kind === 'exam' ? MIDTERM_PHASES
        : isFinaleBoss(battle.chapter, battle.wave, exam.kind) ? FINAL_EXAM_PHASES : undefined;
      const label = phases?.[exam.phase - 1] ? `${name} · ${phases[exam.phase - 1].name}` : name;
      if (this.bossPhaseKey !== label) {
        this.bossPhaseKey = label;
        this.bossHealth.setAttribute('aria-label', `${label} 체력`);
        this.bossPhases.innerHTML = phases?.map((_, index) => `<i${index < exam.phase ? ' class="active"' : ''}></i>`).join('') ?? '';
      }
    }
    this.updateDetail(battle, controls);
    if (placementChanged || previewChanged) this.positionPlacement();
    this.updateActionPreview(battle, controls);
    this.updateEnemyDetails(controls.enemy);
  }

  private updatePlacementPreview(battle: Battle, kind: StudentId | undefined, selected: StudentId | null, availableSlot: boolean): boolean {
    if (!kind) {
      this.placementPreview.hidden = true;
      this.placementPreviewKey = '';
      return false;
    }
    const { name, role, trait } = STUDENTS[kind];
    const price = deploymentPrice(kind);
    const shortfall = price - battle.coins;
    const unavailable = !availableSlot || shortfall > 0;
    const note = !availableSlot ? '이 자리에 배치할 수 없습니다.' : shortfall > 0 ? `전투 코인 ${shortfall}개 부족` : '';
    const key = `${kind}:${price}:${note}:${selected === kind}`;
    if (key === this.placementPreviewKey) return false;
    this.placementPreviewKey = key;
    this.placementPreview.hidden = false;
    const unit = { kind, level: 1 };
    const { damage, range, interval } = studentStats(unit, battle.cards);
    const guards = breadGuardStats(unit, battle.cards);
    const stats = guards ? `빵 전사 타격 ${guards.damage} · 길막 반경 ${formatRange(guards.range)}`
      : `${DAMAGE_LABELS[damageTypeOf(kind)]} ${damage} · 사거리 ${formatRange(range)} · ${interval.toFixed(2)}초 간격`;
    this.placementInfo.innerHTML = previewMarkup({
      name, role, description: trait, stats, cost: `${coin()} 전투 코인 ${price}`, note, unavailable,
    });
    return true;
  }

  clearActionPreview() {
    this.actionPreview.hidden = true;
    this.previewAnchor?.classList.remove('is-previewed');
    this.previewAnchor = undefined;
  }

  private updateActionPreview(battle: Battle, controls: Controls) {
    const button = controls.actionPreview?.button ?? this.board.querySelector<HTMLButtonElement>('[data-action-preview]:focus-visible');
    if (!button?.isConnected || button.closest('[hidden]')) {
      this.clearActionPreview();
      return;
    }
    const confirm = controls.actionPreview?.button === button && controls.actionPreview.touch;
    const unavailable = button.getAttribute('aria-disabled') === 'true';
    const student = button.dataset.student as StudentId | undefined;
    let markup: string;
    if (student) {
      const { name, trait } = STUDENTS[student];
      const reason = button.querySelector('.promotion-state')?.textContent ?? '';
      markup = previewMarkup({
        name, description: trait, cost: `${coin()} 전투 코인 ${button.dataset.price}`,
        note: reason || (confirm ? '다시 눌러 전직' : ''), unavailable,
      });
    } else {
      const id = button.dataset.skill as SnackSkillId;
      const { name, effect, cost, cooldown } = SNACK_SKILLS[id];
      const description = id === 'snackTime' ? `HP와 빵 전사의 체력을 각각 ${SNACK_SKILLS.snackTime.heal} 회복합니다.` : effect;
      const status = button.querySelector('.snack-skill-state')?.textContent ?? '';
      const duration = TIMED_SNACK_SKILLS.find((skill) => skill === id);
      const remaining = duration ? battle.snacks.active[duration] : undefined;
      markup = previewMarkup({
        name, description, cost: `${icon('snacks')} 간식 ${cost} · 재사용 ${cooldown}초`,
        note: confirm && !unavailable ? '다시 눌러 사용' : remaining ? `효과 ${Math.ceil(remaining)}초 · ${status}` : status, unavailable,
      });
    }
    if (this.previewAnchor === button && this.actionPreviewMarkup === markup) return;
    this.previewAnchor?.classList.remove('is-previewed');
    button.classList.add('is-previewed');
    this.previewAnchor = button;
    this.actionPreview.hidden = false;
    if (this.actionPreviewMarkup !== markup) {
      this.actionPreviewMarkup = markup;
      this.actionPreview.innerHTML = markup;
    }
    this.positionActionPreview();
  }

  private updateEnemyDetails(enemy?: Enemy) {
    this.enemyDetails.hidden = !enemy;
    if (!enemy) return;
    const { id, hp, maxHp, kind, phase } = enemy;
    const shield = Math.ceil(enemy.shield ?? 0);
    const { armor, magicResistance } = enemyDefense(kind, hp / maxHp, enemy.age);
    const latches = kind === 'pencilCase' ? remainingLatches(enemy) : undefined;
    const key = `${id}:${hp}:${phase}:${shield}:${armor}:${magicResistance}:${latches}:${enemy.lastDamageType}:${enemy.rewound}`;
    if (key === this.enemyDetailKey) return;
    this.enemyDetailKey = key;
    const { name, role, trait, damage, speed } = ENEMIES[kind];
    this.enemyInfo.innerHTML = `<div class="enemy-identity">
        <img src="${art(kind)}" alt=""><div><h2 id="enemy-name">${name}</h2>
          <span class="enemy-role">${role}${isExam(kind) ? ` · ${phase}페이즈` : ''}</span></div>
      </div>
      <div class="enemy-health"><span>체력</span><progress max="${maxHp}" value="${hp}" aria-label="적 체력"></progress>
        <strong>${Math.ceil(hp).toLocaleString('ko-KR')} / ${maxHp.toLocaleString('ko-KR')}</strong></div>
      <dl class="enemy-stats">
        ${enemyStat('damage', '통과 시 HP 피해', damage)}
        ${enemyStat('speed', '기본 속도', speed)}
        ${armor ? enemyStat('shield', '방어력', armor) : ''}
        ${magicResistance ? enemyStat('resistance', '마법 저항', `${Math.round(magicResistance * 100)}%`) : ''}
        ${shield ? enemyStat('shield', '보호막', shield) : ''}
        ${latches !== undefined ? enemyStat('shield', '남은 빗장', latches) : ''}
        ${enemy.lastDamageType ? enemyStat('resistance', `${DAMAGE_LABELS[enemy.lastDamageType]} 저항`, `${ENEMIES.gradingStamp.repeatResistance * 100}%`) : ''}
        ${kind === 'rewindStopwatch' ? enemyStat('clock', '되감기', enemy.rewound ? '사용함' : '준비') : ''}
      </dl>
      <p class="enemy-trait">${trait}</p>`;
  }

  private updateDetail(battle: Battle, controls: Controls) {
    const unit = battle.students.find((entry) => entry.slot === controls.inspected);
    this.detailSlot = unit?.slot ?? null;
    this.detail.hidden = !unit;
    if (!unit) {
      if (this.detailKey) this.detail.replaceChildren();
      this.detailKey = '';
      return;
    }
    const kind = studentKind(unit);
    const canUpgrade = unit.level < MAX_UNIT_LEVEL;
    const promotion = canUpgrade || unit.specialization ? undefined : promotionFor(unit.kind);
    const panel = controls.towerPanel;
    const cost = canUpgrade ? upgradeCost(unit, battle.cards) : promotion?.cost;
    const key = `${unit.slot}:${kind}:${unit.level}:${unit.targetPriority}:${panel}`;
    const changed = key !== this.detailKey;
    const wasFocused = changed && this.detail.contains(document.activeElement);
    const refund = sellValue(unit);
    const { name, role, trait } = STUDENTS[kind];
    const guards = breadGuardStats(unit, battle.cards);
    if (changed) {
      this.detailKey = key;
      this.detail.classList.toggle('is-promoting', panel === 'promotion');
      const { damage, range, interval } = studentStats(unit, battle.cards);
      const combat = guards
        ? `빵 전사 공격력 ${guards.damage} · 사거리 ${formatRange(guards.range)} (길막 반경) · 최대 ${guards.count}기`
        : `공격력 ${damage} · 사거리 ${formatRange(range)} · ${interval.toFixed(2)}초 간격`;
      this.detail.innerHTML = `<div class="battle-preview tower-info" id="tower-info"${panel ? ' hidden' : ''}>
        ${previewMarkup({ name, titleId: 'tower-name', role, description: trait, stats: `레벨 ${unit.level} · ${combat}` })}
        <p class="sell-description" id="sell-description" hidden>${name} 판매 · 전투 코인 ${refund}개 환급</p>
      </div>`;
      if (panel === 'target') {
        const priorities = Object.keys(TARGET_PRIORITY_LABELS) as TargetPriority[];
        this.detail.insertAdjacentHTML('beforeend', priorities.map((priority, index) =>
          iconButton('target-priority', `priority-${priority}`, TARGET_PRIORITY_LABELS[priority], 'tower-action',
            `data-priority="${priority}" aria-pressed="${priority === unit.targetPriority}" style="--angle: ${towerAngles[index]}deg"`),
        ).join(''));
      } else if (panel === 'promotion' && promotion) {
        this.detail.insertAdjacentHTML('beforeend', promotion.options.map((option, index) => {
          const student = STUDENTS[option];
          const description = `${student.name} 전직, ${DAMAGE_LABELS[damageTypeOf(option)]}, ${student.role}, 전투 코인 ${promotion.cost}`;
          return `<button type="button" class="tower-action promote-action" data-action="promote" data-student="${option}"
            data-action-preview data-price="${promotion.cost}" aria-label="${description}"
            aria-describedby="promotion-trait-${option} promotion-state-${option}" style="--angle: ${towerAngles[index]}deg">
            <img src="${art(studentTexture(option, MAX_UNIT_LEVEL))}" alt="" draggable="false"><small>${coin()}${promotion.cost}</small>
            <span class="sr-only" id="promotion-trait-${option}">${student.trait}</span>
            <span class="sr-only promotion-state" id="promotion-state-${option}"></span></button>`;
        }).join(''));
      } else {
        const enhancement = canUpgrade ? `강화, 전투 코인 ${cost}` : promotion ? `전직 선택, 전투 코인 ${cost}` : '최대 강화 완료';
        const targeting = guards ? '빵 전사는 길목에서 만난 적을 먼저 막습니다'
          : `공격 우선순위, 현재 ${TARGET_PRIORITY_LABELS[unit.targetPriority]}`;
        this.detail.insertAdjacentHTML('beforeend', [
          towerAction(canUpgrade ? 'upgrade' : 'open-promotion', 'upgrade', enhancement, towerAngles[0], cost),
          towerAction('open-target', 'target', targeting, towerAngles[1]),
          towerAction('sell', 'sell', `${name} 판매, 전투 코인 ${refund}개 환급`, towerAngles[2], refund),
        ].join(''));
        this.detail.querySelector('[data-action="open-target"]')?.setAttribute('aria-disabled', String(Boolean(guards)));
      }
      if (panel) this.detail.insertAdjacentHTML('beforeend', iconButton('tower-back', 'back', '타워 메뉴로 돌아가기', 'tower-return'));
      this.positionTowerMenu();
    }
    const saleButton = this.detail.querySelector<HTMLButtonElement>('[data-action="sell"]');
    const confirming = controls.salePending === unit;
    if (saleButton && confirming !== saleButton.hasAttribute('data-confirming')) {
      saleButton.toggleAttribute('data-confirming', confirming);
      saleButton.querySelector('img')!.src = art(confirming ? 'ui/check' : 'ui/sell');
      const description = `${name} 판매, 전투 코인 ${refund}개 환급`;
      saleButton.setAttribute('aria-label', confirming ? '판매 확정' : description);
      saleButton.title = confirming ? `판매 확정 · ${description}` : description;
      const note = this.detail.querySelector<HTMLElement>('#sell-description')!;
      note.hidden = !confirming;
      if (confirming) saleButton.setAttribute('aria-describedby', note.id);
      else saleButton.removeAttribute('aria-describedby');
      this.positionTowerMenu();
    }
    for (const button of this.detail.querySelectorAll<HTMLButtonElement>('[data-action="upgrade"], [data-action="open-promotion"], [data-action="promote"]')) {
      const option = button.dataset.student as StudentId | undefined;
      const lock = option && promotionRequirement(battle, unit.slot, option, controls.progress);
      const reason = lock ?? (cost !== undefined && battle.coins < cost ? '전투 코인 부족' : '');
      button.setAttribute('aria-disabled', String(cost === undefined || Boolean(reason) && button.dataset.action !== 'open-promotion'));
      const status = button.querySelector('.promotion-state');
      if (status) {
        if (status.textContent !== reason) status.textContent = reason;
      } else {
        const label = button.getAttribute('aria-label')!;
        button.title = reason ? `${label} · ${reason}` : label;
      }
    }
    if (changed && wasFocused && !panel) this.focusTowerMenu();
  }

  private positionPlacement() {
    const layout = this.layout;
    if (!layout || this.placementSlot === null) return;
    const point = screenPoint(this.positions[this.placementSlot], layout);
    this.placement.style.setProperty('--wheel-room', layout.playHeight + 'px');
    this.positionRadial(this.placement, this.placementPreview, point, layout);
  }

  private positionTowerMenu() {
    const layout = this.layout;
    if (!layout || this.detailSlot === null) return;
    const point = screenPoint(this.positions[this.detailSlot], layout);
    const scale = Math.min(layout.scaleX, layout.scaleY);
    const radius = Math.min(94, Math.max(31, (layout.playHeight - 64) / 2), Math.max(49, 29 * scale + 28));
    this.detail.style.setProperty('--orbit', radius + 'px');
    this.positionRadial(this.detail, this.detail.querySelector<HTMLElement>('#tower-info'), point, layout);
  }

  private positionRadial(menu: HTMLElement, preview: HTMLElement | null, point: Point, layout: BoardLayout) {
    const visible = withinView(point, layout);
    menu.style.visibility = visible ? '' : 'hidden';
    if (!visible) return;

    const { offsetWidth: width, offsetHeight: height } = menu;
    const style = getComputedStyle(this.board);
    const leftLimit = Math.max(8, Number.parseFloat(style.paddingLeft));
    const rightLimit = layout.width - Math.max(8, Number.parseFloat(style.paddingRight));
    const topLimit = layout.top;
    const bottomLimit = layout.height - layout.bottom;
    const gap = actionPreviewGap;
    const minSide = actionPreviewMinSide;
    let left = Math.max(leftLimit, Math.min(point.x - width / 2, rightLimit - width));
    if (layout.playHeight - height < 166 && rightLimit - leftLimit - width >= minSide + gap) {
      const rightPreview = rightLimit - width - gap - minSide;
      const leftPreview = leftLimit + gap + minSide;
      left = left + width / 2 <= layout.width / 2 ? Math.min(left, rightPreview) : Math.max(left, leftPreview);
    }
    const highestTop = Math.min(topLimit, Math.max(6, bottomLimit - height));
    const lowestTop = Math.max(highestTop, bottomLimit - height);
    let top = Math.max(highestTop, Math.min(point.y - height / 2, lowestTop));
    const roomLeft = left - leftLimit - gap;
    const roomRight = rightLimit - (left + width) - gap;
    const sideRoom = Math.max(roomLeft, roomRight);
    const beside = sideRoom >= minSide;
    const below = lowestTop - top >= top - highestTop;
    if (!beside) {
      // Reserve room before showing the details so the radial buttons do not move.
      const reserve = Math.min(menu === this.placement ? 180 : 162, lowestTop - highestTop);
      top = below ? Math.min(top, lowestTop - reserve) : Math.max(top, highestTop + reserve);
    }
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    if (!preview || preview.hidden) return;

    const previewWidth = Math.min(280, beside ? sideRoom : rightLimit - leftLimit);
    const availableHeight = beside ? bottomLimit - topLimit : below ? bottomLimit - top - height - gap : top - topLimit - gap;
    preview.style.width = previewWidth + 'px';
    preview.style.maxHeight = Math.max(44, availableHeight) + 'px';
    const previewHeight = preview.offsetHeight;
    const previewLeft = beside
      ? roomRight >= previewWidth ? left + width + gap : left - gap - previewWidth
      : Math.max(leftLimit, Math.min(left + (width - previewWidth) / 2, rightLimit - previewWidth));
    const preferredTop = beside ? top + (height - previewHeight) / 2
      : below ? top + height + gap : top - previewHeight - gap;
    const previewTop = Math.max(topLimit, Math.min(preferredTop, bottomLimit - previewHeight));
    preview.style.left = (previewLeft - left) + 'px';
    preview.style.top = (previewTop - top) + 'px';
  }

  private positionActionPreview() {
    const { layout, previewAnchor, actionPreview } = this;
    const group = previewAnchor?.closest<HTMLElement>('.tower-menu, .snack-options');
    if (!layout || !previewAnchor || !group) return;
    const visible = !group.hidden && group.style.visibility !== 'hidden';
    actionPreview.style.visibility = visible ? '' : 'hidden';
    if (!visible) return;

    const board = this.board.getBoundingClientRect();
    const menu = group.getBoundingClientRect();
    const button = previewAnchor.getBoundingClientRect();
    const style = getComputedStyle(this.board);
    const leftLimit = Math.max(8, Number.parseFloat(style.paddingLeft));
    const rightLimit = layout.width - Math.max(8, Number.parseFloat(style.paddingRight));
    const topLimit = layout.top;
    const bottomLimit = layout.height - layout.bottom;
    const gap = actionPreviewGap;
    const roomLeft = menu.left - board.left - leftLimit - gap;
    const roomRight = rightLimit - (menu.right - board.left) - gap;
    const sideRoom = Math.max(roomLeft, roomRight);
    const beside = sideRoom >= actionPreviewMinSide;
    const width = beside ? Math.min(280, sideRoom) : Math.min(312, rightLimit - leftLimit);
    actionPreview.style.width = `${width}px`;
    const height = actionPreview.offsetHeight;
    const roomAbove = menu.top - board.top - topLimit;
    const roomBelow = bottomLimit - (menu.bottom - board.top);
    const useRight = roomRight >= width;
    const x = beside ? useRight ? menu.right - board.left + gap : menu.left - board.left - width - gap
      : Math.max(leftLimit, Math.min(button.left - board.left + (button.width - width) / 2, rightLimit - width));
    const y = beside ? button.top - board.top + (button.height - height) / 2
      : roomBelow > roomAbove ? menu.bottom - board.top + gap : menu.top - board.top - height - gap;
    const highest = Math.min(topLimit, Math.max(8, bottomLimit - height));
    actionPreview.style.left = `${x}px`;
    actionPreview.style.top = `${Math.max(highest, Math.min(y, bottomLimit - height))}px`;
  }
}
