import { art, DAMAGE_LABELS, damageTypeOf, ENEMIES, isExam, isFinaleBoss, mapOfChapter, mapPaths, MAX_UNIT_LEVEL, promotionFor, CHAPTERS, STUDENTS, studentTexture, type EnemyId, type Point, type StudentId } from '../data';
import { breadGuardStats, currentWave, deploymentPrice, deploymentSlotAllowed, FINAL_EXAM_PHASES, finalExamWarning, hasScheduleWarning, isVacationStage, LUNCH_BONUS, LUNCH_MENUS, MIDTERM_PHASES, pathLength, pointOnPath, promotionRequirement, sellValue, snackProfile, snackSkillUnavailable, studentKind, studentStats, SYNERGIES, synergyApplies, synergyBonus, synergyLinks, TARGET_PRIORITY_LABELS, upgradeCost, VACATION_PLANS, waitingForTutorialPlacement, waveIntel, type Battle, type PromotionProgress, type Student } from './battle';
import { keyLabel, type Options } from '../save';
import { coin } from '../views';
import { isOnBoard, screenPoint, withinView, type BoardLayout } from './layout';
import { SCHOOL_EVENTS } from './school-events';
import { TIMED_SNACK_SKILLS, type SnackSkillId } from './snack-skills';

export type SnackPanel = 'open' | 'target' | null;

const TUTORIAL_GUIDES = [
  '빈 자리의 +를 눌러 학생을 배치하세요. 적이 사거리에 들어오면 자동으로 공격합니다.',
  '배치한 학생을 눌러 사거리를 보고, 전투 코인으로 강화하세요.',
  '학생을 더 배치하거나 강화해 마지막 무리를 막으세요.',
];

interface Controls {
  ready: boolean;
  placementSlot: number | null;
  inspected: number | null;
  snackPanel: SnackPanel;
  speed: number;
  options: Options;
  progress: PromotionProgress;
  seen: readonly EnemyId[];
}

const placementDirections: Readonly<Record<string, readonly number[]>> = {
  ArrowUp: [0, 0, 1, 0, 5, 0],
  ArrowRight: [1, 1, 2, 2, 3, 0],
  ArrowDown: [3, 2, 3, 3, 3, 4],
  ArrowLeft: [5, 0, 3, 4, 4, 5],
};

function towerStats(unit: Student, canUpgrade: boolean) {
  const current = studentStats(unit);
  const upgraded = canUpgrade ? { ...unit, level: unit.level + 1 } : undefined;
  const next = upgraded && studentStats(upgraded);
  const guards = breadGuardStats(unit);
  const nextGuards = upgraded && breadGuardStats(upgraded);
  const attacksPerSecond = (interval: number) => `${(1 / interval).toFixed(2)}회/초`;
  const rows = [
    [guards ? '병사 공격력' : '공격력', current.damage, next?.damage],
    ['사거리', current.range, next?.range],
    ['공격 속도', attacksPerSecond(current.interval), next && attacksPerSecond(next.interval)],
  ];
  if (guards) rows.push(['빵 전사 최대 수', guards.count, nextGuards?.count], ['빵 전사 최대 체력', guards.hp, nextGuards?.hp],
    ['빵 전사 공격력', guards.damage, nextGuards?.damage]);
  return `<table class="tower-stats">
    <caption class="sr-only">공격 능력치</caption>
    ${next ? '<thead><tr><td></td><th scope="col">현재</th><th scope="col">강화 후</th></tr></thead>' : ''}
    <tbody><tr><th scope="row">피해 유형</th><td colspan="${next ? 2 : 1}">${DAMAGE_LABELS[damageTypeOf(studentKind(unit))]}</td></tr>${rows.map(([label, value, improved]) => `
      <tr><th scope="row">${label}</th><td>${value}</td>${improved === undefined ? '' : `<td class="tower-stat-next">${improved}</td>`}</tr>`).join('')}
    </tbody>
  </table>`;
}

export class BattleHud {
  private readonly board: HTMLElement;
  private readonly morale: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly period: HTMLElement;
  private readonly countdown: HTMLButtonElement;
  private readonly seconds: HTMLElement;
  private readonly dots: HTMLElement[];
  private readonly preview: HTMLElement;
  private readonly waveNames: HTMLElement;
  private readonly waveNotice: HTMLElement;
  private readonly eventBox: HTMLElement;
  private readonly eventName: HTMLElement;
  private readonly eventRule: HTMLElement;
  private readonly breakBox: HTMLElement;
  private readonly breakTitle: HTMLElement;
  private readonly breakStatus: HTMLElement;
  private readonly lunchChoices: HTMLElement;
  private readonly vacationChoices: HTMLElement;
  private readonly snackToggle: HTMLButtonElement;
  private readonly snackLabel: HTMLElement;
  private readonly snackCount: HTMLElement;
  private readonly snackOptions: HTMLElement;
  private readonly snackTarget: HTMLElement;
  private readonly skillButtons: HTMLButtonElement[];
  private readonly speed: HTMLButtonElement;
  private readonly pauseKey: HTMLElement;
  private readonly slots: HTMLButtonElement[];
  private readonly placement: HTMLElement;
  private readonly options: HTMLButtonElement[];
  private readonly detail: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly bossHealth: HTMLProgressElement;
  private readonly bossName: HTMLElement;
  private readonly positions: readonly Point[];
  private readonly mapMarkers: { element: HTMLElement; point: Point }[];
  private placementSlot: number | null = null;
  private detailSlot: number | null = null;
  private detailKey = '';
  private layout?: BoardLayout;

  constructor(root: HTMLElement, chapter: number) {
    const map = mapOfChapter(chapter);
    this.positions = map.positions;
    const markerPoints = mapPaths(map).map((_, lane) => pointOnPath(chapter, 67, lane));
    markerPoints.push(pointOnPath(chapter, pathLength(chapter) - 71));
    this.mapMarkers = [...root.querySelectorAll<HTMLElement>('[data-map-marker]')]
      .map((element, index) => ({ element, point: markerPoints[index] }));
    const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    this.board = find('.board');
    this.morale = find('#morale');
    this.coins = find('#field-coins');
    this.period = find('#period-number');
    this.countdown = find('#prep-countdown');
    this.seconds = find('#prep-countdown strong');
    this.dots = [...root.querySelectorAll<HTMLElement>('#period-track i')];
    this.preview = find('#wave-preview');
    this.waveNames = find('#wave-names');
    this.waveNotice = find('#wave-notice');
    this.eventBox = find('#school-event');
    this.eventName = find('#school-event strong');
    this.eventRule = find('#school-event span');
    this.breakBox = find('#break-box');
    this.breakTitle = find('#break-title');
    this.breakStatus = find('#break-status');
    this.lunchChoices = find('#lunch-choices');
    this.vacationChoices = find('#vacation-choices');
    this.snackToggle = find('#snack-toggle');
    this.snackLabel = find('#snack-toggle-label');
    this.snackCount = find('#snack-count');
    this.snackOptions = find('#snack-options');
    this.snackTarget = find('#snack-target');
    this.skillButtons = [...this.snackOptions.querySelectorAll<HTMLButtonElement>('.snack-skill')];
    this.speed = find('#speed-button');
    this.pauseKey = find('.pause-button kbd');
    this.slots = [...root.querySelectorAll<HTMLButtonElement>('.board-slot')];
    this.placement = find('#placement-menu');
    this.options = [...this.placement.querySelectorAll<HTMLButtonElement>('.placement-option')];
    this.detail = find('#tower-menu');
    this.boss = find('#boss-meter');
    this.bossHealth = find('#boss-meter progress');
    this.bossName = find('#boss-meter span');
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
      slot.tabIndex = isOnBoard(point.x, point.y, layout) ? 0 : -1;
    });
    this.positionPlacement();
    this.positionTowerMenu();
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
    return this.options.find((button) => button === document.activeElement)?.dataset.student as StudentId | undefined;
  }

  movePlacementFocus(code: string): boolean {
    const direction = placementDirections[code];
    if (!direction) return false;
    const focused = this.options.findIndex((button) => button === document.activeElement);
    this.options[direction[focused] ?? 0].focus({ preventScroll: true });
    return true;
  }

  focusTowerMenu() {
    this.detail.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  focusSnacks() {
    this.snackToggle.focus({ preventScroll: true });
  }

  private updateSnacks(battle: Battle, controls: Controls) {
    const open = controls.snackPanel === 'open';
    const targeting = controls.snackPanel === 'target';
    this.snackToggle.disabled = !controls.ready;
    this.snackToggle.setAttribute('aria-expanded', String(open));
    this.snackLabel.textContent = targeting ? '선택 취소' : '간식';
    this.snackCount.hidden = targeting;
    this.snackCount.textContent = String(battle.snacks.count);
    this.snackOptions.hidden = !open;
    this.snackTarget.hidden = !targeting;
    if (!open) return;
    for (const button of this.skillButtons) {
      const id = button.dataset.skill as SnackSkillId;
      const unavailable = snackSkillUnavailable(battle, id);
      const duration = TIMED_SNACK_SKILLS.find((skill) => skill === id);
      const remaining = duration ? battle.snacks.active[duration] : undefined;
      const status = button.querySelector<HTMLElement>('.snack-skill-state')!;
      const label = [remaining ? `효과 ${Math.ceil(remaining)}초` : '', unavailable ?? '사용 가능'].filter(Boolean).join(' · ');
      if (status.textContent !== label) status.textContent = label;
      button.setAttribute('aria-disabled', String(Boolean(unavailable)));
    }
  }

  update(battle: Battle, controls: Controls) {
    const total = CHAPTERS[battle.chapter].waves.length;
    this.morale.textContent = String(battle.hp);
    this.coins.textContent = battle.coins.toLocaleString('ko-KR');
    this.period.textContent = `${battle.wave + 1}스테이지 / ${total}`;
    const bossWarning = finalExamWarning(battle);
    const disrupted = hasScheduleWarning(battle) || Boolean(bossWarning);
    this.dots.forEach((dot, index) => {
      dot.classList.toggle('done', index < battle.wave || battle.mode === 'victory');
      dot.classList.toggle('current', index === battle.wave && battle.mode !== 'victory');
      dot.classList.toggle('is-warning', disrupted && index === battle.wave);
    });
    const { kinds: planned, hidden } = waveIntel(battle);
    const names = planned.map((kind) => ENEMIES[kind].name).join(' · ');
    const first = planned.filter((kind) => !controls.seen.includes(kind));
    const notice = bossWarning ?? (disrupted ? '시간표 교란 예고' : hidden ? '미공개 1종' : first.length ? `첫 등장 ${first.length}종` : '');
    if (this.waveNames.textContent !== names) this.waveNames.textContent = names;
    if (this.waveNotice.textContent !== notice) this.waveNotice.textContent = notice;
    const details = planned.map((kind) => `${ENEMIES[kind].name}${first.includes(kind) ? ' · 첫 등장' : ''}`)
      .concat(hidden ? ['미공개 1종'] : []).join('\n');
    if (this.preview.title !== details) this.preview.title = details;
    this.preview.classList.toggle('is-warning', disrupted);
    const eventId = currentWave(battle).schoolEvent;
    this.eventBox.hidden = !eventId;
    if (eventId && this.eventName.textContent !== SCHOOL_EVENTS[eventId].name) {
      this.eventName.textContent = SCHOOL_EVENTS[eventId].name;
      this.eventRule.textContent = SCHOOL_EVENTS[eventId].rule;
    }
    this.countdown.hidden = battle.mode !== 'ready';
    const waiting = waitingForTutorialPlacement(battle);
    this.countdown.disabled = !controls.ready || this.countdown.hidden || waiting;
    if (!this.countdown.hidden) this.seconds.textContent = waiting ? '배치 대기' : `${Math.ceil(battle.preparation)}초`;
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
    if (!this.breakBox.hidden) {
      const title = tutorial ? `튜토리얼 ${battle.wave + 1}/${total}` : vacation ? '여름방학' : lunch ? '점심시간' : '급식 효과';
      const lunchStatus = menu ? `${LUNCH_MENUS[menu].name} · ${LUNCH_MENUS[menu].effect}`
        : `코인 +${LUNCH_BONUS.coins} · 메뉴 선택`;
      const vacationStatus = plan ? `${VACATION_PLANS[plan].name} · ${VACATION_PLANS[plan].effect}` : '방학 계획 하나를 선택하세요.';
      const status = tutorial ?? (vacation ? vacationStatus : lunchStatus);
      if (this.breakTitle.textContent !== title) this.breakTitle.textContent = title;
      if (this.breakStatus.textContent !== status) this.breakStatus.textContent = status;
    }
    const pauseCode = keyLabel(controls.options.keys.pause);
    this.pauseKey.textContent = pauseCode;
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
    if (this.placementSlot !== null) {
      for (const button of this.options) {
        const kind = button.dataset.student as StudentId;
        const unaffordable = battle.coins < deploymentPrice(kind, battle.research);
        button.setAttribute('aria-disabled', String(unaffordable));
        button.title = unaffordable ? '전투 코인 부족' : '';
      }
    }

    const exam = battle.enemies.find((entry) => isExam(entry.kind) && entry.hp > 0);
    const bossHidden = !exam || battle.mode !== 'wave';
    let bossLayoutChanged = this.boss.hidden !== bossHidden;
    this.boss.hidden = bossHidden;
    this.boss.classList.toggle('boss-warning', Boolean(bossWarning) || exam?.phase === 4 || (exam?.kind === 'exam' && exam.phase === 3));
    if (exam) {
      this.bossHealth.value = exam.hp / exam.maxHp;
      const name = ENEMIES[exam.kind].name;
      const phase = exam.kind === 'exam' ? MIDTERM_PHASES[exam.phase - 1]
        : isFinaleBoss(battle.chapter, battle.wave, exam.kind) ? FINAL_EXAM_PHASES[exam.phase - 1] : undefined;
      const label = phase ? `${name} · ${phase.name}` : name;
      if (this.bossName.textContent !== label) {
        this.bossName.textContent = label;
        this.bossHealth.setAttribute('aria-label', `${label} 체력`);
        bossLayoutChanged = true;
      }
    }
    this.updateDetail(battle, controls);
    if (placementChanged || bossLayoutChanged) this.positionPlacement();
    if (bossLayoutChanged) this.positionTowerMenu();
  }

  private updateDetail(battle: Battle, controls: Controls) {
    const unit = battle.students.find((entry) => entry.slot === controls.inspected);
    const effects = unit ? [...new Set(synergyLinks(battle).filter((link) => synergyApplies(link, unit.slot, this.positions)).map((link) => link.id))] : [];
    const previous = this.detailSlot;
    this.detailSlot = unit?.slot ?? null;
    const key = unit ? `${unit.slot}:${unit.kind}:${unit.level}:${unit.specialization ?? ''}:${effects.map((id) => `${id}+${synergyBonus(id, battle)}`).join(',')}` : '';
    const changed = key !== this.detailKey;
    const wasFocused = changed && this.detail.contains(document.activeElement);
    if (changed) {
      this.detailKey = key;
      this.detail.hidden = !unit;
      if (!unit) {
        this.detail.replaceChildren();
        if (wasFocused && previous !== null) this.slots[previous].focus({ preventScroll: true });
      }
    }
    if (!unit) return;
    const canUpgrade = unit.level < MAX_UNIT_LEVEL;
    const promotion = canUpgrade || unit.specialization ? undefined : promotionFor(unit.kind);
    const cost = canUpgrade ? upgradeCost(unit) : promotion?.cost;
    if (changed) {
      const name = STUDENTS[studentKind(unit)].name;
      const level = unit.specialization ? '전직 완료' : `${unit.level}단계`;
      const upgradeAction = canUpgrade
        ? `<button type="button" class="button primary" data-action="upgrade">강화 ${coin()} ${cost}<span class="sr-only"> 전투 코인</span></button>` : '';
      const priorityChoices = snackProfile(studentKind(unit)) ? '' : `<fieldset class="target-priority">
        <legend>공격 우선순위</legend>
        <div class="target-priority-options">${Object.entries(TARGET_PRIORITY_LABELS).map(([priority, label]) =>
          `<button type="button" class="button" data-action="target-priority" data-priority="${priority}" aria-pressed="${priority === unit.targetPriority}">${label}</button>`).join('')}</div>
      </fieldset>`;
      const promotionActions = promotion?.options.map((kind, index) => {
        const option = STUDENTS[kind];
        const effect = `${DAMAGE_LABELS[damageTypeOf(kind)]} · ${option.role}`;
        const path = ['A', 'B', 'C'][index];
        return `<button type="button" class="button promotion" data-action="promote" data-student="${kind}" aria-label="${path} 경로, ${option.name} 전직, ${effect}, ${promotion.cost} 전투 코인" aria-describedby="promotion-${kind}-requirement">
          <img src="${art(studentTexture(kind, MAX_UNIT_LEVEL))}" alt="">
          <span><strong>${path} · ${option.name}</strong><small class="promotion-role">${effect}</small><small id="promotion-${kind}-requirement" class="promotion-requirement" hidden></small></span>
          <small class="promotion-price">${coin()} ${promotion.cost}</small>
        </button>`;
      }).join('');
      this.detail.innerHTML = `
        <p class="tower-name" id="tower-name"><strong>${name}</strong> <small>${level}</small></p>
        ${towerStats(unit, canUpgrade)}
        ${effects.map((id) => `<p class="tower-synergy"><strong>${SYNERGIES[id].name}</strong> · ${SYNERGIES[id].effect} +${synergyBonus(id, battle)}%</p>`).join('')}
        ${promotionActions ? `<div class="tower-promotions">${promotionActions}</div>` : ''}
        <div class="tower-actions">${upgradeAction}<button type="button" class="text-button" data-action="sell">판매 +${sellValue(unit, battle.research)}</button></div>
        ${priorityChoices}`;
    }
    const selectedPriority = this.detail.querySelector('[data-priority][aria-pressed="true"]');
    if (selectedPriority && selectedPriority.getAttribute('data-priority') !== unit.targetPriority) {
      selectedPriority.setAttribute('aria-pressed', 'false');
      this.detail.querySelector(`[data-priority="${unit.targetPriority}"]`)?.setAttribute('aria-pressed', 'true');
    }
    let requirementsChanged = false;
    if (cost !== undefined) {
      for (const button of this.detail.querySelectorAll<HTMLButtonElement>('[data-action="upgrade"], [data-action="promote"]')) {
        const kind = button.dataset.student as StudentId | undefined;
        const requirement = kind && promotionRequirement(battle, unit.slot, kind, controls.progress);
        const reason = requirement ?? (battle.coins < cost ? '전투 코인 부족' : '');
        button.disabled = Boolean(reason);
        button.title = reason;
        const hint = button.querySelector<HTMLElement>('.promotion-requirement');
        if (hint && hint.textContent !== reason) {
          hint.textContent = reason;
          hint.hidden = !reason;
          requirementsChanged = true;
        }
      }
    }
    if (changed || requirementsChanged) this.positionTowerMenu();
    if (changed && wasFocused) this.focusTowerMenu();
  }

  private positionPlacement() {
    const layout = this.layout;
    if (!layout || this.placementSlot === null) return;
    const point = screenPoint(this.positions[this.placementSlot], layout);
    const topLimit = this.boss.hidden ? layout.top : Math.max(layout.top, this.boss.offsetTop + this.boss.offsetHeight + 6);
    const bottomLimit = layout.height - layout.bottom;
    this.placement.style.setProperty('--wheel-room', `${bottomLimit - topLimit}px`);
    const width = this.placement.offsetWidth;
    const height = this.placement.offsetHeight;
    const boardStyle = getComputedStyle(this.placement.parentElement!);
    const leftLimit = Math.max(8, Number.parseFloat(boardStyle.paddingLeft));
    const rightLimit = layout.width - Math.max(8, Number.parseFloat(boardStyle.paddingRight));
    this.placement.style.left = `${Math.max(leftLimit, Math.min(point.x - width / 2, rightLimit - width))}px`;
    const highestTop = Math.min(topLimit, Math.max(6, bottomLimit - height));
    this.placement.style.top = `${Math.max(highestTop, Math.min(point.y - height / 2, bottomLimit - height))}px`;
  }

  private positionTowerMenu() {
    const layout = this.layout;
    if (!layout || this.detailSlot === null) return;
    const point = screenPoint(this.positions[this.detailSlot], layout);
    const visible = isOnBoard(point.x, point.y, layout);
    this.detail.style.visibility = visible ? '' : 'hidden';
    if (!visible) return;
    const width = this.detail.offsetWidth;
    const radius = Math.max(24, 30 * Math.min(layout.scaleX, layout.scaleY));
    const left = Math.max(6, Math.min(point.x - width / 2, layout.width - width - 6));
    const bossLeft = (layout.width - this.boss.offsetWidth) / 2;
    const sharesBossColumn = !this.boss.hidden && left < layout.width - bossLeft && left + width > bossLeft;
    const topLimit = sharesBossColumn ? Math.max(layout.top, this.boss.offsetTop + this.boss.offsetHeight + 6) : layout.top;
    const bottomLimit = layout.height - layout.bottom - 6;
    const height = this.detail.offsetHeight;
    const above = point.y - radius - 6 * layout.scaleY - 8;
    const below = point.y + radius + 8;
    const placeBelow = above - height < topLimit && bottomLimit - below > above - topLimit;
    const highestTop = Math.min(topLimit, Math.max(6, bottomLimit - height));
    const top = Math.max(highestTop, Math.min(placeBelow ? below : above - height, bottomLimit - height));
    this.detail.classList.toggle('below', placeBelow);
    this.detail.style.left = `${left}px`;
    this.detail.style.top = `${top}px`;
    this.detail.style.setProperty('--tail-x', `${Math.max(9, Math.min(point.x - left, width - 9))}px`);
  }
}
