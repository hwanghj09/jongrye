import { ENEMIES, MAX_UNIT_LEVEL, STAGES, STUDENTS, type StudentId } from '../data';
import { studentStats, upgradeCost, sellValue, type Battle } from './battle';
import { keyLabel, type Options } from '../save';
import { coin, icon } from '../views';

interface Controls {
  ready: boolean;
  selection: StudentId | null;
  inspected: number | null;
  speed: number;
  options: Options;
}

export class BattleHud {
  private readonly morale: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly period: HTMLElement;
  private readonly preview: HTMLElement;
  private readonly dots: HTMLElement[];
  private readonly speed: HTMLButtonElement;
  private readonly start: HTMLButtonElement;
  private readonly pauseKey: HTMLElement;
  private readonly slots: HTMLButtonElement[];
  private readonly units: HTMLButtonElement[];
  private readonly detail: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly bossHealth: HTMLProgressElement;
  private detailKey = '';

  constructor(root: HTMLElement) {
    const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    this.morale = find('#morale');
    this.coins = find('#field-coins');
    this.period = find('#period-number');
    this.preview = find('#period-preview');
    this.dots = [...root.querySelectorAll<HTMLElement>('#period-track i')];
    this.speed = find('#speed-button');
    this.start = find('#wave-button');
    this.pauseKey = find('.pause-button kbd');
    this.slots = [...root.querySelectorAll<HTMLButtonElement>('.board-slot')];
    this.units = [...root.querySelectorAll<HTMLButtonElement>('.unit-button')];
    this.detail = find('#deck-detail');
    this.boss = find('#boss-meter');
    this.bossHealth = find('#boss-meter progress');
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
    if (battle.mode === 'ready') {
      const groups = STAGES[battle.stage].waves[battle.wave].groups;
      const visible = groups.slice(0, 2).map(([id, count]) => `${ENEMIES[id].name} ${count}`);
      this.preview.textContent = visible.join(' · ') + (groups.length > 2 ? ` 외 ${groups.length - 2}종` : '');
    } else {
      this.preview.textContent = battle.mode === 'wave' ? '전투 중' : '';
    }
    const pauseCode = keyLabel(controls.options.keys.pause);
    this.pauseKey.textContent = pauseCode;
    this.speed.querySelector('span')!.textContent = `${controls.speed}×`;
    this.speed.title = `배속 변경 · ${keyLabel(controls.options.keys.speed)}`;
    this.speed.setAttribute('aria-label', `배속 변경, 현재 ${controls.speed}배`);
    this.start.disabled = !controls.ready || battle.mode !== 'ready';
    this.start.title = `수업 시작 · ${keyLabel(controls.options.keys.start)}`;
    this.start.querySelector('span')!.textContent = battle.mode === 'wave' ? '수업 중' : '수업 시작';

    const bySlot = new Map(battle.students.map((unit) => [unit.slot, unit]));
    this.slots.forEach((slot, index) => {
      const unit = bySlot.get(index);
      slot.disabled = !controls.ready;
      slot.classList.toggle('occupied', Boolean(unit));
      slot.classList.toggle('inspected', controls.inspected === index);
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
    const kind = unit?.kind ?? controls.selection;
    const key = unit ? `${unit.slot}:${unit.kind}` : `idle:${kind}`;
    if (key !== this.detailKey) {
      const wasFocused = this.detail.contains(document.activeElement);
      this.detailKey = key;
      this.detail.innerHTML = unit
        ? `<div class="unit-info"><strong>${STUDENTS[unit.kind].name} <span data-unit-level></span></strong><small>HP <span data-unit-hp></span></small></div>
           <button type="button" class="button" data-action="upgrade"></button><button type="button" class="text-button" data-action="sell"></button>`
        : `<div class="placement-note">${icon('pencil')}<span>${kind ? '빈 자리를 눌러 학생을 배치하세요.' : '배치할 학생을 선택하세요.'}</span></div>`;
      if (wasFocused && !unit) this.units.find((item) => item.dataset.student === kind)?.focus();
    }
    if (!unit) return;
    this.detail.querySelector('[data-unit-level]')!.textContent = `Lv. ${unit.level}`;
    this.detail.querySelector('[data-unit-hp]')!.textContent = `${unit.hp} / ${studentStats(unit).hp}`;
    const improve = this.detail.querySelector<HTMLButtonElement>('[data-action="upgrade"]')!;
    const remove = this.detail.querySelector<HTMLButtonElement>('[data-action="sell"]')!;
    const cost = upgradeCost(unit);
    improve.disabled = unit.level >= MAX_UNIT_LEVEL || battle.coins < cost;
    const upgradeLabel = unit.level >= MAX_UNIT_LEVEL ? '최대 강화' : `강화 ${coin()} ${cost}`;
    if (improve.dataset.label !== upgradeLabel) {
      improve.innerHTML = upgradeLabel;
      improve.dataset.label = upgradeLabel;
    }
    remove.textContent = `판매 +${sellValue(unit)}`;
  }
}
