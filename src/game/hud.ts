import { ENEMIES, isExam, mapOfStage, MAX_UNIT_LEVEL, promotionFor, STAGES, STUDENTS, studentUnlocked, type Point, type StudentId } from '../data';
import { MIDTERM_PHASES, sellValue, studentKind, studentStats, upgradeCost, type Battle, type Student } from './battle';
import { keyLabel, type Options } from '../save';
import { coin } from '../views';
import { screenPoint, type BoardLayout } from './layout';

interface Controls {
  ready: boolean;
  selection: StudentId;
  inspected: number | null;
  speed: number;
  options: Options;
  unlocked: readonly StudentId[];
}

function towerStats(unit: Student, canUpgrade: boolean) {
  const current = studentStats(unit);
  const next = canUpgrade ? studentStats({ ...unit, level: unit.level + 1 }) : undefined;
  const attacksPerSecond = (interval: number) => `${(1 / interval).toFixed(2)}회/초`;
  const rows = [
    ['공격력', current.damage, next?.damage],
    ['사거리', current.range, next?.range],
    ['공격 속도', attacksPerSecond(current.interval), next && attacksPerSecond(next.interval)],
  ];
  return `<table class="tower-stats">
    <caption class="sr-only">공격 능력치</caption>
    ${next ? '<thead><tr><td></td><th scope="col">현재</th><th scope="col">강화 후</th></tr></thead>' : ''}
    <tbody>${rows.map(([label, value, improved]) => `
      <tr><th scope="row">${label}</th><td>${value}</td>${improved === undefined ? '' : `<td class="tower-stat-next">${improved}</td>`}</tr>`).join('')}
    </tbody>
  </table>`;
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
  private readonly deck: HTMLElement;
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
    this.deck = find('.battle-deck');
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
    this.boss.classList.toggle('midterm-warning', exam?.kind === 'exam' && exam.phase === 3);
    if (exam) {
      this.bossHealth.value = exam.hp / exam.maxHp;
      const name = ENEMIES[exam.kind].name;
      const label = exam.kind === 'exam' ? `${name} · ${MIDTERM_PHASES[exam.phase - 1].name}` : name;
      if (this.bossName.textContent !== label) {
        this.bossName.textContent = label;
        this.bossHealth.setAttribute('aria-label', `${label} 체력`);
      }
    }
    this.updateDetail(battle, controls);
    if (bossVisibilityChanged) this.positionTowerMenu();
  }

  private updateDetail(battle: Battle, controls: Controls) {
    const unit = battle.students.find((entry) => entry.slot === controls.inspected);
    const previous = this.detailSlot;
    this.detailSlot = unit?.slot ?? null;
    const key = unit ? `${unit.slot}:${unit.kind}:${unit.level}:${unit.specialization ?? ''}` : '';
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
      const actions = canUpgrade
        ? `<button type="button" class="button primary" data-action="upgrade">강화 ${coin()} ${cost}<span class="sr-only"> 전투 코인</span></button>`
        : promotion?.options.filter((kind) => studentUnlocked(kind, controls.unlocked)).map((kind) => `
          <button type="button" class="button promotion" data-action="promote" data-student="${kind}" aria-label="${STUDENTS[kind].name} 전직, ${STUDENTS[kind].role}, ${promotion.cost} 전투 코인">
            <span>${STUDENTS[kind].name}</span><small class="promotion-role">${STUDENTS[kind].role}</small><small>${coin()} ${promotion.cost}</small>
          </button>`).join('') ?? '';
      this.detail.innerHTML = `
        <p class="tower-name" id="tower-name"><strong>${name}</strong> <small>${level}</small></p>
        ${towerStats(unit, canUpgrade)}
        <div class="tower-actions">${actions}<button type="button" class="text-button" data-action="sell">판매 +${sellValue(unit)}</button></div>`;
    }
    if (cost !== undefined) {
      for (const button of this.detail.querySelectorAll<HTMLButtonElement>('[data-action="upgrade"], [data-action="promote"]')) {
        button.disabled = battle.coins < cost;
      }
    }
    if (changed) {
      this.positionTowerMenu();
      if (wasFocused) this.focusTowerMenu();
    }
  }

  private positionTowerMenu() {
    const layout = this.layout;
    if (!layout || this.detailSlot === null) return;
    const point = screenPoint(this.positions[this.detailSlot], layout);
    const width = this.detail.offsetWidth;
    const radius = Math.max(24, 30 * Math.min(layout.scaleX, layout.scaleY));
    const left = Math.max(6, Math.min(point.x - width / 2, layout.width - width - 6));
    const bossLeft = (layout.width - this.boss.offsetWidth) / 2;
    const sharesBossColumn = !this.boss.hidden && left < layout.width - bossLeft && left + width > bossLeft;
    const topLimit = sharesBossColumn ? Math.max(layout.top, this.boss.offsetTop + this.boss.offsetHeight + 6) : layout.top;
    const bottomLimit = this.deck.offsetTop - 6;
    const height = this.detail.offsetHeight;
    const above = point.y - radius - 6 * layout.scaleY - 8;
    const below = point.y + radius + 8;
    const placeBelow = above - height < topLimit && bottomLimit - below > above - topLimit;
    const top = Math.max(topLimit, Math.min(placeBelow ? below : above - height, bottomLimit - height));
    this.detail.classList.toggle('below', placeBelow);
    this.detail.style.left = `${left}px`;
    this.detail.style.top = `${top}px`;
    this.detail.style.setProperty('--tail-x', `${Math.max(9, Math.min(point.x - left, width - 9))}px`);
  }
}
