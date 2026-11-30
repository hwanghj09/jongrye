import { ENEMIES, isExam, mapOfStage, MAX_UNIT_LEVEL, promotionFor, STAGES, STUDENTS, type Point, type StudentId } from '../data';
import { sellValue, studentKind, upgradeCost, type Battle } from './battle';
import { keyLabel, type Options } from '../save';
import { coin } from '../views';
import { isOnBoard, screenPoint, type BoardLayout } from './layout';

interface Controls {
  ready: boolean;
  selection: StudentId;
  inspected: number | null;
  speed: number;
  options: Options;
}

export class BattleHud {
  private readonly morale: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly period: HTMLElement;
  private readonly countdown: HTMLButtonElement;
  private readonly seconds: HTMLElement;
  private readonly dots: HTMLElement[];
  private readonly speed: HTMLButtonElement;
  private readonly pauseKey: HTMLElement;
  private readonly slots: HTMLButtonElement[];
  private readonly units: HTMLButtonElement[];
  private readonly detail: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly bossHealth: HTMLProgressElement;
  private readonly bossName: HTMLElement;
  private readonly positions: readonly Point[];
  private detailSlot: number | null = null;
  private detailKey = '';
  private layout?: BoardLayout;

  constructor(root: HTMLElement, stage: number) {
    this.positions = mapOfStage(stage).positions;
    const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    this.morale = find('#morale');
    this.coins = find('#field-coins');
    this.period = find('#period-number');
    this.countdown = find('#prep-countdown');
    this.seconds = find('#prep-countdown strong');
    this.dots = [...root.querySelectorAll<HTMLElement>('#period-track i')];
    this.speed = find('#speed-button');
    this.pauseKey = find('.pause-button kbd');
    this.slots = [...root.querySelectorAll<HTMLButtonElement>('.board-slot')];
    this.units = [...root.querySelectorAll<HTMLButtonElement>('.unit-button')];
    this.detail = find('#tower-menu');
    this.boss = find('#boss-meter');
    this.bossHealth = find('#boss-meter progress');
    this.bossName = find('#boss-meter span');
  }

  resize(layout: BoardLayout) {
    this.layout = layout;
    const diameter = 60 * Math.min(layout.scaleX, layout.scaleY);
    this.slots.forEach((slot, index) => {
      const point = screenPoint(this.positions[index], layout);
      slot.style.setProperty('--x', `${point.x}px`);
      slot.style.setProperty('--y', `${point.y}px`);
      slot.style.setProperty('--tower-hit', `${Math.max(30, diameter)}px`);
      slot.style.setProperty('--sprite-rise', `${6 * layout.scaleY}px`);
      slot.tabIndex = isOnBoard(point.x, point.y, layout) ? 0 : -1;
    });
    this.positionTowerMenu();
  }

  focusTowerMenu() {
    this.detail.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  update(battle: Battle, controls: Controls) {
    const total = STAGES[battle.stage].waves.length;
    this.morale.textContent = String(battle.hp);
    this.coins.textContent = battle.coins.toLocaleString('ko-KR');
    this.period.textContent = `${battle.wave + 1}교시 / ${total}`;
    this.dots.forEach((dot, index) => {
      dot.classList.toggle('done', index < battle.wave || battle.mode === 'victory');
      dot.classList.toggle('current', index === battle.wave && battle.mode !== 'victory');
    });
    this.countdown.hidden = battle.mode !== 'ready';
    this.countdown.disabled = !controls.ready || this.countdown.hidden;
    if (!this.countdown.hidden) this.seconds.textContent = `${Math.ceil(battle.preparation)}초`;
    const pauseCode = keyLabel(controls.options.keys.pause);
    this.pauseKey.textContent = pauseCode;
    this.speed.querySelector('span')!.textContent = `${controls.speed}×`;
    this.speed.title = `배속 변경 · ${keyLabel(controls.options.keys.speed)}`;
    this.speed.setAttribute('aria-label', `배속 변경, 현재 ${controls.speed}배`);

    const bySlot = new Map(battle.students.map((unit) => [unit.slot, unit]));
    this.slots.forEach((slot, index) => {
      const unit = bySlot.get(index);
      slot.disabled = !controls.ready;
      slot.classList.toggle('occupied', Boolean(unit));
      const inspected = controls.inspected === index;
      slot.classList.toggle('inspected', inspected);
      if (unit) {
        slot.setAttribute('aria-expanded', String(inspected));
        slot.setAttribute('aria-controls', 'tower-menu');
      } else {
        slot.removeAttribute('aria-expanded');
        slot.removeAttribute('aria-controls');
      }
      slot.setAttribute('aria-label', unit
        ? `${STUDENTS[studentKind(unit)].name} ${unit.level}단계, ${index + 1}번 지점`
        : `배치 지점 ${index + 1}`);
    });
    for (const element of this.units) {
      const kind = element.dataset.student as StudentId;
      element.setAttribute('aria-pressed', String(kind === controls.selection && controls.inspected === null));
      element.classList.toggle('unaffordable', battle.coins < STUDENTS[kind].price);
    }

    const exam = battle.enemies.find((entry) => isExam(entry.kind) && entry.hp > 0);
    const bossHidden = !exam || battle.mode !== 'wave';
    const bossVisibilityChanged = this.boss.hidden !== bossHidden;
    this.boss.hidden = bossHidden;
    if (exam) {
      this.bossHealth.value = exam.hp / exam.maxHp;
      const name = ENEMIES[exam.kind].name;
      if (this.bossName.textContent !== name) {
        this.bossName.textContent = name;
        this.bossHealth.setAttribute('aria-label', `${name} 체력`);
      }
    }
    this.updateDetail(battle, controls);
    if (bossVisibilityChanged) this.positionTowerMenu();
  }

  private updateDetail(battle: Battle, controls: Controls) {
    const unit = battle.students.find((entry) => entry.slot === controls.inspected);
    const previous = this.detailSlot;
    this.detailSlot = unit?.slot ?? null;
    const promotion = unit?.level === MAX_UNIT_LEVEL && !unit.specialization ? promotionFor(unit.kind) : undefined;
    const key = unit ? `${unit.slot}:${unit.kind}:${unit.level}:${unit.specialization ?? ''}` : '';
    const changed = key !== this.detailKey;
    const wasFocused = changed && this.detail.contains(document.activeElement);
    let positionChanged = changed;
    if (changed) {
      this.detailKey = key;
      this.detail.hidden = !unit;
      if (unit) {
        const name = STUDENTS[studentKind(unit)].name;
        const actions = promotion ? promotion.options.map((kind) => `
          <button type="button" class="button promotion" data-action="promote" data-student="${kind}">
            <span>${STUDENTS[kind].name}</span><small>${coin()} ${promotion.cost}</small>
          </button>`).join('') : '<button type="button" class="button" data-action="upgrade"></button>';
        this.detail.innerHTML = actions + '<button type="button" class="text-button" data-action="sell"></button>';
        this.detail.setAttribute('aria-label', `${name} ${promotion ? '전직' : '관리'}`);
      } else {
        this.detail.innerHTML = '';
        if (wasFocused && previous !== null) this.slots[previous].focus({ preventScroll: true });
      }
    }
    if (!unit) return;
    const improve = this.detail.querySelector<HTMLButtonElement>('[data-action="upgrade"]');
    const remove = this.detail.querySelector<HTMLButtonElement>('[data-action="sell"]')!;
    if (improve) {
      const cost = upgradeCost(unit);
      improve.disabled = unit.level >= MAX_UNIT_LEVEL || battle.coins < cost;
      const upgradeLabel = unit.specialization ? STUDENTS[unit.specialization].name
        : unit.level >= MAX_UNIT_LEVEL ? '최대 강화' : `강화 ${coin()} ${cost}`;
      if (improve.dataset.label !== upgradeLabel) {
        improve.innerHTML = upgradeLabel;
        improve.dataset.label = upgradeLabel;
        positionChanged = true;
      }
    }
    if (promotion) {
      for (const button of this.detail.querySelectorAll<HTMLButtonElement>('[data-action="promote"]')) {
        button.disabled = battle.coins < promotion.cost;
      }
    }
    const sellLabel = `판매 +${sellValue(unit)}`;
    if (remove.textContent !== sellLabel) {
      remove.textContent = sellLabel;
      positionChanged = true;
    }
    if (positionChanged) this.positionTowerMenu();
    if (wasFocused) this.focusTowerMenu();
  }

  private positionTowerMenu() {
    const layout = this.layout;
    if (!layout || this.detailSlot === null) return;
    const point = screenPoint(this.positions[this.detailSlot], layout);
    const visible = isOnBoard(point.x, point.y, layout);
    this.detail.style.visibility = visible ? '' : 'hidden';
    if (!visible) return;
    const width = this.detail.offsetWidth;
    const height = this.detail.offsetHeight;
    const radius = Math.max(24, 30 * Math.min(layout.scaleX, layout.scaleY));
    const left = Math.max(6, Math.min(point.x - width / 2, layout.width - width - 6));
    const bossLeft = (layout.width - this.boss.offsetWidth) / 2;
    const sharesBossColumn = !this.boss.hidden && left < layout.width - bossLeft && left + width > bossLeft;
    const topLimit = sharesBossColumn ? Math.max(layout.top, this.boss.offsetTop + this.boss.offsetHeight + 6) : layout.top;
    const above = point.y - radius - 6 * layout.scaleY - 8;
    const below = above - height < topLimit;
    this.detail.classList.toggle('below', below);
    this.detail.style.left = `${left}px`;
    const bottomLimit = layout.top + layout.playHeight - height;
    this.detail.style.top = `${below ? Math.max(topLimit, Math.min(point.y + radius + 8, bottomLimit)) : above}px`;
    this.detail.style.setProperty('--tail-x', `${Math.max(9, Math.min(point.x - left, width - 9))}px`);
  }
}
