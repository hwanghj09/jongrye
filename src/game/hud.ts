import { mapOfStage, MAX_UNIT_LEVEL, STAGES, STUDENTS, type Point, type StudentId } from '../data';
import { upgradeCost, sellValue, type Battle } from './battle';
import { keyLabel, type Options } from '../save';
import { coin } from '../views';
import { screenPoint, type BoardLayout } from './layout';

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
  private readonly positions: readonly Point[];
  private detailSlot: number | null = null;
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
        ? `${STUDENTS[unit.kind].name} ${unit.level}단계, ${index + 1}번 지점`
        : `배치 지점 ${index + 1}`);
    });
    for (const element of this.units) {
      const kind = element.dataset.student as StudentId;
      element.setAttribute('aria-pressed', String(kind === controls.selection && controls.inspected === null));
      element.classList.toggle('unaffordable', battle.coins < STUDENTS[kind].price);
    }

    const exam = battle.enemies.find((entry) => entry.kind === 'exam' && entry.hp > 0);
    this.boss.hidden = !exam || battle.mode !== 'wave';
    if (exam) this.bossHealth.value = exam.hp / exam.maxHp;
    this.updateDetail(battle, controls);
  }

  private updateDetail(battle: Battle, controls: Controls) {
    const unit = battle.students.find((entry) => entry.slot === controls.inspected);
    const previous = this.detailSlot;
    this.detailSlot = unit?.slot ?? null;
    let positionChanged = previous !== this.detailSlot;
    if (positionChanged) {
      const wasFocused = this.detail.contains(document.activeElement);
      this.detail.hidden = !unit;
      this.detail.innerHTML = unit
        ? '<button type="button" class="button" data-action="upgrade"></button><button type="button" class="text-button" data-action="sell"></button>'
        : '';
      if (unit) this.detail.setAttribute('aria-label', `${STUDENTS[unit.kind].name} 관리`);
      else if (wasFocused && previous !== null) this.slots[previous].focus({ preventScroll: true });
    }
    if (!unit) return;
    const improve = this.detail.querySelector<HTMLButtonElement>('[data-action="upgrade"]')!;
    const remove = this.detail.querySelector<HTMLButtonElement>('[data-action="sell"]')!;
    const cost = upgradeCost(unit);
    improve.disabled = unit.level >= MAX_UNIT_LEVEL || battle.coins < cost;
    const upgradeLabel = unit.level >= MAX_UNIT_LEVEL ? '최대 강화' : `강화 ${coin()} ${cost}`;
    if (improve.dataset.label !== upgradeLabel) {
      improve.innerHTML = upgradeLabel;
      improve.dataset.label = upgradeLabel;
      positionChanged = true;
    }
    const sellLabel = `판매 +${sellValue(unit)}`;
    if (remove.textContent !== sellLabel) {
      remove.textContent = sellLabel;
      positionChanged = true;
    }
    if (positionChanged) this.positionTowerMenu();
  }

  private positionTowerMenu() {
    const layout = this.layout;
    if (!layout || this.detailSlot === null) return;
    const point = screenPoint(this.positions[this.detailSlot], layout);
    const width = this.detail.offsetWidth;
    const gap = Math.max(24, 30 * Math.min(layout.scaleX, layout.scaleY)) + 6 * layout.scaleY + 8;
    const left = Math.max(6, Math.min(point.x - width / 2, layout.width - width - 6));
    const bottom = Math.max(this.detail.offsetHeight + 6, point.y - gap);
    this.detail.style.left = `${left}px`;
    this.detail.style.top = `${bottom}px`;
    this.detail.style.setProperty('--tail-x', `${Math.max(9, Math.min(point.x - left, width - 9))}px`);
  }
}
