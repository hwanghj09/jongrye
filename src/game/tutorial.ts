import { STUDENTS } from '../data';
import { deploymentPrice, studentKind, upgradeCost, type Battle } from './battle';

const placements = [
  { slot: 0, kind: 'standard' },
  { slot: 1, kind: 'honor' },
  { slot: 9, kind: 'specialist' },
] as const;

interface Step {
  target: HTMLButtonElement;
  title: string;
  message: string;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export class BattleTutorial {
  private readonly board: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly card: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly title: HTMLElement;
  private readonly message: HTMLElement;
  private readonly skip: HTMLButtonElement;
  private readonly pause: HTMLButtonElement;
  private readonly slots: HTMLButtonElement[];
  private target: HTMLButtonElement | null = null;
  private previousDescription: string | null = null;

  constructor(root: HTMLElement) {
    this.board = root.querySelector('.board')!;
    this.overlay = this.board.querySelector('#battle-tutorial')!;
    this.card = this.overlay.querySelector('.tutorial-card')!;
    this.stage = this.overlay.querySelector('.tutorial-stage')!;
    this.title = this.overlay.querySelector('#tutorial-title')!;
    this.message = this.overlay.querySelector('#tutorial-message')!;
    this.skip = this.overlay.querySelector('[data-action="skip-tutorial"]')!;
    this.pause = this.board.querySelector('.pause-button')!;
    this.slots = [...this.board.querySelectorAll<HTMLButtonElement>('.board-slot')];
    this.overlay.addEventListener('pointerdown', (event) => {
      if (event.target instanceof Node && !this.skip.contains(event.target)) event.preventDefault();
    });
  }

  get active() {
    return this.target !== null;
  }

  allows(button: HTMLButtonElement | null) {
    return button === this.target || button === this.skip || button === this.pause
      || (button?.dataset.action === 'cancel-placement' && Boolean(this.target?.closest('#placement-menu')));
  }

  focusTarget() {
    this.target?.focus({ preventScroll: true });
  }

  moveFocus(backward: boolean) {
    if (!this.target) return;
    const order = [this.target, this.skip, this.pause];
    const current = order.findIndex((button) => button === document.activeElement);
    const step = backward ? order.length - 1 : 1;
    const next = current < 0 ? (backward ? order.length - 1 : 0) : (current + step) % order.length;
    order[next].focus({ preventScroll: true });
  }

  clear() {
    if (!this.target) return;
    this.target.removeAttribute('data-tutorial-target');
    if (this.previousDescription === null) this.target.removeAttribute('aria-describedby');
    else this.target.setAttribute('aria-describedby', this.previousDescription);
    this.target = null;
    this.overlay.hidden = true;
  }

  update(battle: Battle, enabled: boolean, inspected: number | null) {
    const step = enabled && battle.mode === 'ready' && !battle.tutorialSkipped ? this.nextStep(battle, inspected) : undefined;
    if (!step) {
      this.clear();
      return;
    }

    const changed = step.target !== this.target;
    if (changed) {
      this.clear();
      this.target = step.target;
      this.previousDescription = step.target.getAttribute('aria-describedby');
      step.target.setAttribute('aria-describedby', [this.previousDescription, 'tutorial-title tutorial-message'].filter(Boolean).join(' '));
      step.target.setAttribute('data-tutorial-target', '');
      this.stage.textContent = `${battle.wave + 1}스테이지 안내`;
      this.title.textContent = step.title;
      this.message.textContent = step.message;
      this.overlay.hidden = false;
    }
    this.position(step.target);
    if (changed) this.focusTarget();
  }

  private nextStep(battle: Battle, inspected: number | null): Step | undefined {
    const count = battle.students.length;
    const goal = [2, 1, 3][battle.wave];
    if (count < goal) {
      const placement = this.placementStep(battle, count);
      if (placement) return placement;
    }

    if (battle.wave === 1 && battle.students.every(({ level }) => level === 1)) {
      const unit = battle.students.find((student) => battle.coins >= upgradeCost(student, battle.research));
      if (unit) {
        if (inspected === unit.slot) {
          const target = this.board.querySelector<HTMLButtonElement>('#tower-menu [data-action="upgrade"]:not(:disabled)');
          if (target) return {
            target, title: '강화 버튼을 누르세요',
            message: `전투 코인 ${upgradeCost(unit, battle.research)}개를 써서 학생을 2단계로 강화하세요.`,
          };
        }
        const target = this.slots[unit.slot];
        if (target.hidden) return this.mapStep();
        return {
          target, title: '배치한 학생을 누르세요',
          message: `밝게 표시된 ${STUDENTS[studentKind(unit)].name}의 사거리와 강화 메뉴를 열어 보세요.`,
        };
      }
    }

    const target = this.board.querySelector<HTMLButtonElement>('#prep-countdown:not([hidden]):not(:disabled)');
    if (target) return {
      target, title: `${battle.wave + 1}스테이지를 시작하세요`,
      message: battle.wave === 0
        ? '상단의 ▶ 버튼을 누르세요. 학생은 사거리에 들어온 적을 자동으로 공격해요.'
        : '상단의 ▶ 버튼을 눌러 다음 적 무리를 막아 보세요.',
    };
  }

  private placementStep(battle: Battle, count: number): Step | undefined {
    const kind = placements.slice(0, count + 1).reverse().find(({ kind }) => battle.coins >= deploymentPrice(kind, battle.research))?.kind;
    if (!kind) return;
    const confirm = this.board.querySelector<HTMLButtonElement>('#placement-confirm:not([hidden]):not(:disabled)');
    if (confirm) return {
      target: confirm, title: `${STUDENTS[kind].name} 배치`,
      message: `지도에 표시된 사거리를 확인한 뒤 배치 버튼을 누르세요. 전투 코인 ${deploymentPrice(kind, battle.research)}개를 사용합니다.`,
    };
    const card = this.board.querySelector<HTMLButtonElement>(`#placement-menu:not([hidden]) [data-student="${kind}"]:not([data-unaffordable])`);
    if (card) return {
      target: card, title: `${STUDENTS[kind].name} 선택`,
      message: '마우스나 키보드로 선택하면 바로 배치해요. 터치할 때는 그림을 탭하고 설명 아래의 배치 버튼을 누르세요.',
    };

    const empty = (slot: HTMLButtonElement) => !slot.disabled && !slot.classList.contains('occupied');
    const preferred = this.slots[placements[count].slot];
    if (empty(preferred) && preferred.hidden) return this.mapStep();
    const target = empty(preferred) ? preferred : this.slots.find((slot) => empty(slot) && !slot.hidden);
    if (!target) return this.mapStep();
    return {
      target, title: '표시된 +를 누르세요',
      message: count === 0 ? '적이 지나가는 길 옆에 첫 학생을 배치해요.' : '이 빈 자리에 학생을 한 명 더 배치해요.',
    };
  }

  private mapStep(): Step | undefined {
    const target = this.board.querySelector<HTMLButtonElement>('.map-zoom [data-map-zoom="reset"]:not(:disabled)');
    if (target) return {
      target, title: '지도를 전체 보기로 바꾸세요',
      message: '오른쪽 아래의 지도 전체 보기 버튼을 누르면 안내할 자리가 화면에 들어와요.',
    };
  }

  private position(target: HTMLButtonElement) {
    const bounds = this.overlay.getBoundingClientRect();
    const wheel = target.closest('#placement-menu');
    const preview = target.closest('#placement-preview');
    const rect = (preview ?? wheel ?? target).getBoundingClientRect();
    const pad = 6;
    const left = Math.max(0, rect.left - bounds.left - pad);
    const top = Math.max(0, rect.top - bounds.top - pad);
    const right = Math.min(bounds.width, rect.right - bounds.left + pad);
    const bottom = Math.min(bounds.height, rect.bottom - bounds.top + pad);
    this.overlay.style.setProperty('--tutorial-left', `${left}px`);
    this.overlay.style.setProperty('--tutorial-top', `${top}px`);
    this.overlay.style.setProperty('--tutorial-right', `${right}px`);
    this.overlay.style.setProperty('--tutorial-bottom', `${bottom}px`);

    const margin = 12;
    const gap = 14;
    const maxHeight = bounds.height - 2 * margin;
    this.card.style.setProperty('--tutorial-card-room', `${maxHeight}px`);
    const width = this.card.offsetWidth;
    const height = this.card.offsetHeight;
    const below = bounds.height - bottom - gap - margin;
    const above = top - gap - margin;
    const roomLeft = left - gap - margin;
    const roomRight = bounds.width - right - gap - margin;
    const centerX = (left + right) / 2;
    const centerY = (top + bottom) / 2;
    const preferAbove = wheel && target.getBoundingClientRect().top < rect.top + rect.height / 2;

    if (below >= height || above >= height || Math.max(roomLeft, roomRight) < width) {
      const showBelow = above < height ? below >= above : below >= height && !preferAbove;
      const available = Math.max(0, showBelow ? below : above);
      this.card.style.setProperty('--tutorial-card-room', `${available}px`);
      const x = clamp(centerX - width / 2, margin, bounds.width - width - margin);
      const y = showBelow ? bottom + gap : top - gap - this.card.offsetHeight;
      this.placeCard(x, y, showBelow ? 'below' : 'above', clamp(centerX - x, 17, width - 17));
      return;
    }

    const showRight = roomRight >= width;
    const x = showRight ? right + gap : left - gap - width;
    const y = clamp(centerY - height / 2, margin, bounds.height - height - margin);
    this.placeCard(x, y, showRight ? 'right' : 'left', clamp(centerY - y, 17, height - 17));
  }

  private placeCard(x: number, y: number, side: 'below' | 'above' | 'right' | 'left', arrow: number) {
    this.card.dataset.side = side;
    this.card.style.left = `${x}px`;
    this.card.style.top = `${y}px`;
    this.card.style.setProperty('--tutorial-arrow', `${arrow}px`);
  }
}
