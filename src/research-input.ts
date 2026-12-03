import { cardEffect, cardName, isCardRank, isCardType } from './game/research-cards';
import type { CardCopy, ResearchDesk } from './research-desk';

export function readCardCopy(button: HTMLButtonElement): CardCopy | null {
  const { cardType, cardRank, labCopy } = button.dataset;
  const rank = Number(cardRank);
  const id = Number(labCopy);
  return isCardType(cardType) && isCardRank(rank) && Number.isSafeInteger(id) && id > 0
    ? { type: cardType, rank, id } : null;
}

export function copySelector({ id }: CardCopy) {
  return `[data-lab-copy="${id}"]`;
}

function cardAt(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLButtonElement>('button[data-lab-copy]') : null;
}

export function cardPose(button: HTMLButtonElement) {
  const rect = button.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
    width: button.offsetWidth, height: button.offsetHeight, tilt: Number(button.dataset.tilt),
  };
}
type CardPose = ReturnType<typeof cardPose>;

function showCopy(button: HTMLButtonElement, pose: CardPose, className: string) {
  const ghost = document.createElement('div');
  ghost.className = `lab-card ${className}`;
  ghost.dataset.rank = button.dataset.rank;
  ghost.dataset.cardType = button.dataset.cardType;
  ghost.innerHTML = button.innerHTML;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    left: `${pose.x - pose.width / 2}px`, top: `${pose.y - pose.height / 2}px`,
    width: `${pose.width}px`, height: `${pose.height}px`,
  });
  document.body.append(ghost);
  return ghost;
}

export function flyToSlot(copy: HTMLButtonElement, from: CardPose, slot: HTMLElement) {
  if (document.documentElement.hasAttribute('data-reduced-motion') || !copy.animate) return;
  const goal = slot.getBoundingClientRect();
  const dx = goal.left + goal.width / 2 - from.x;
  const dy = goal.top + goal.height / 2 - from.y;
  const scale = Math.min(.77, goal.width / from.width, goal.height / from.height);
  const flying = showCopy(copy, from, 'lab-card-flight');
  slot.setAttribute('data-equipping', '');
  const animation = flying.animate([
    { transform: `rotate(${from.tilt}deg)`, opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: .8 },
  ], { duration: 240, easing: 'cubic-bezier(.2,.69,.3,1)' });
  const cleanUp = () => {
    flying.remove();
    slot.removeAttribute('data-equipping');
  };
  void animation.finished.then(cleanUp, cleanUp);
}

const DRAG_THRESHOLD = 9;
const ARROW_MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -14], ArrowDown: [0, 14], ArrowLeft: [-14, 0], ArrowRight: [14, 0],
};
type Drag = { ghost: HTMLElement; pose: CardPose; x: number; y: number };
type Press = {
  node: HTMLButtonElement;
  id: number;
  x: number;
  y: number;
  verticalDrag: boolean;
  drag?: Drag;
};

export class ResearchInput {
  private press?: Press;
  private keyboardCard?: HTMLButtonElement;
  private target?: HTMLButtonElement;
  private preview?: HTMLElement;
  private scrollFrame = 0;
  private blockClick = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly desk: ResearchDesk,
    private readonly merge: (source: CardCopy, target: CardCopy) => void,
    private readonly announce: (text: string) => void,
    private readonly inspect: (card: HTMLButtonElement) => void,
  ) {
    document.addEventListener('pointerdown', (event) => this.pointerDown(event));
    document.addEventListener('pointermove', (event) => this.pointerMove(event), { passive: true });
    document.addEventListener('pointerup', (event) => this.pointerUp(event));
    document.addEventListener('pointercancel', (event) => {
      if (this.press?.id === event.pointerId) this.cancel(true);
    });
    root.addEventListener('lostpointercapture', (event) => {
      // Touch can initially capture a child. Starting the drag transfers capture to the card.
      if (this.press?.id === event.pointerId && event.target === this.press.node) this.cancel(true);
    });
    document.addEventListener('click', (event) => {
      if (!this.blockClick || !(event.detail || (event instanceof PointerEvent && event.pointerType))) return;
      event.preventDefault();
      event.stopPropagation();
      this.blockClick = false;
    }, true);
    root.addEventListener('focusin', (event) => {
      if (this.keyboardCard) {
        const result = this.previewAt(this.keyboardCard, cardAt(event.target));
        if (result) this.announce(`${cardName(result)} 합성 · ${cardEffect(result)}`);
      }
    });
    window.addEventListener('wheel', () => { if (this.press) this.cancel(true); }, { passive: true });
    window.addEventListener('scroll', () => this.positionPreview(), { passive: true });
    window.addEventListener('resize', () => this.cancel(true));
    window.addEventListener('blur', () => this.cancel(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancel(true); });
  }

  cancel(blockClick = false) {
    const press = this.press;
    const source = press?.node ?? this.keyboardCard;
    this.press = undefined;
    this.keyboardCard = undefined;
    this.clearPreview();
    source?.removeAttribute('data-held');
    source?.removeAttribute('data-dragging');
    cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = 0;
    if (press) {
      this.blockClick ||= blockClick || !!press.drag;
      press.drag?.ghost.remove();
      if (press.drag && press.node.hasPointerCapture(press.id)) press.node.releasePointerCapture(press.id);
    }
  }

  key(event: KeyboardEvent) {
    if (event.code === 'Escape' && (this.keyboardCard || this.press)) {
      event.preventDefault();
      this.cancel(true);
      this.announce('카드 이동을 취소했습니다.');
      return true;
    }
    const target = cardAt(event.target);
    if (event.code === 'KeyM' && target?.hasAttribute('data-fuse') && this.root.contains(target)) {
      event.preventDefault();
      if (!event.repeat) {
        this.cancel();
        this.keyboardCard = target;
        target.setAttribute('data-held', '');
        this.announce('같은 종류와 단계의 다른 카드로 이동해 Enter를 누르세요.');
      }
      return true;
    }
    const step = ARROW_MOVE[event.code];
    if (step && target && !this.keyboardCard && !this.press && this.root.contains(target)) {
      event.preventDefault();
      const { x, y } = cardPose(target);
      this.desk.move(target, x + step[0], y + step[1]);
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return true;
    }
    if (!this.keyboardCard || (event.code !== 'Enter' && event.code !== 'Space')) return false;
    event.preventDefault();
    if (!event.repeat) {
      const pair = this.pair(this.keyboardCard, target);
      this.cancel();
      if (pair) this.merge(...pair);
      else this.announce('같은 종류와 단계의 다른 미장착 카드가 필요합니다.');
    }
    return true;
  }

  private pointerDown(event: PointerEvent) {
    if (!event.isTrusted) return;
    if (!event.isPrimary || (this.press && event.pointerId !== this.press.id)) {
      if (this.press) this.cancel(true);
      return;
    }
    this.cancel();
    this.blockClick = false;
    const target = cardAt(event.target);
    if (!target || !this.root.contains(target) || event.button !== 0) return;
    const onHandle = event.target instanceof Element && Boolean(event.target.closest('.lab-grab'));
    this.press = {
      node: target, id: event.pointerId, x: event.clientX, y: event.clientY,
      verticalDrag: event.pointerType !== 'touch' || onHandle,
    };
  }

  private pointerMove(event: PointerEvent) {
    const press = this.press;
    if (!event.isTrusted || !press || event.pointerId !== press.id) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (!press.drag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (!press.verticalDrag && Math.abs(dy) >= Math.abs(dx)) {
        this.cancel(true);
        return;
      }
      const pose = cardPose(press.node);
      press.drag = { ghost: showCopy(press.node, pose, 'lab-card-drag'), pose, x: event.clientX, y: event.clientY };
      press.node.setAttribute('data-dragging', '');
      press.node.setPointerCapture(press.id);
    }
    const drag = press.drag;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.ghost.style.transform = `translate(${dx}px, ${dy}px) rotate(${drag.pose.tilt}deg)`;
    this.checkDrop(press, drag);
    if (!this.scrollFrame && this.scrollAmount(press, drag)) this.scrollFrame = requestAnimationFrame(this.scrollDesk);
  }

  private pointerUp(event: PointerEvent) {
    const press = this.press;
    if (!event.isTrusted || !press || press.id !== event.pointerId) return;
    const drag = press.drag;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const displaced = Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_THRESHOLD;
    const tap = !drag && !displaced && event.pointerType === 'touch' && cardAt(hit) === press.node;
    if (drag) {
      drag.x = event.clientX;
      drag.y = event.clientY;
      const drop = this.dropPoint(press, drag, hit);
      const pair = drop && this.pair(press.node, drop.target);
      this.cancel();
      if (pair) this.merge(...pair);
      else if (drop) this.desk.move(press.node, drop.x, drop.y);
    } else {
      this.cancel(tap || displaced);
      if (tap) this.inspect(press.node);
    }
  }

  private dropPoint(press: Press, drag: Drag, hit = document.elementFromPoint(drag.x, drag.y)) {
    const board = press.node.closest('.lab-desk');
    if (!board || hit?.closest('.lab-desk') !== board) return;
    const { pose } = drag;
    const x = pose.x + drag.x - press.x;
    const y = pose.y + drag.y - press.y;
    const end = cardAt(hit);
    if (end) {
      const rect = end.getBoundingClientRect();
      const overlapX = Math.min(rect.right, x + pose.width / 2) - Math.max(rect.left, x - pose.width / 2);
      const overlapY = Math.min(rect.bottom, y + pose.height / 2) - Math.max(rect.top, y - pose.height / 2);
      const overlaps = overlapX > 0 && overlapY > 0 && overlapX * overlapY >= pose.width * pose.height * .28;
      return { x, y, target: overlaps ? end : null };
    }
    return { x, y, target: cardAt(document.elementFromPoint(x, y)) };
  }

  private scrollAmount(press: Press, drag: Drag) {
    const board = press.node.closest('.lab-desk')?.getBoundingClientRect();
    if (!board || drag.x < board.left || drag.x > board.right) return 0;
    const upper = Math.max(0, this.root.querySelector('.lab-sockets')?.getBoundingClientRect().bottom ?? 0) + 39;
    const lower = window.innerHeight - 46;
    if (drag.y < upper && board.top < upper) return -Math.min(16, 1 + (upper - drag.y) / 4);
    if (drag.y > lower && board.bottom > lower) return Math.min(16, 1 + (drag.y - lower) / 4);
    return 0;
  }

  private scrollDesk = () => {
    this.scrollFrame = 0;
    const press = this.press;
    const drag = press?.drag;
    if (!press || !drag) return;
    const amount = this.scrollAmount(press, drag);
    if (!amount) return;
    const previous = window.scrollY;
    window.scrollBy(0, amount);
    this.checkDrop(press, drag);
    if (window.scrollY !== previous) this.scrollFrame = requestAnimationFrame(this.scrollDesk);
  };

  private checkDrop(press: Press, drag: Drag) {
    this.previewAt(press.node, this.dropPoint(press, drag)?.target ?? null);
    this.positionPreview();
  }

  private pair(source: HTMLButtonElement, target: HTMLButtonElement | null): [CardCopy, CardCopy] | undefined {
    if (!target || source === target || !this.root.contains(source) || !this.root.contains(target)
      || !source.hasAttribute('data-fuse') || !target.hasAttribute('data-fuse')) return;
    const a = readCardCopy(source);
    const b = readCardCopy(target);
    if (a && b && a.type === b.type && a.rank === b.rank && a.id !== b.id) return [a, b];
  }

  private clearPreview() {
    this.target?.removeAttribute('data-drop');
    this.target = undefined;
    this.preview?.remove();
    this.preview = undefined;
  }

  private previewAt(source: HTMLButtonElement, target: HTMLButtonElement | null) {
    if (this.target === target) return;
    this.clearPreview();
    const pair = this.pair(source, target);
    if (!pair || !target) return;
    const result = { type: pair[0].type, rank: pair[0].rank + 1 };
    this.target = target;
    target.setAttribute('data-drop', '');
    const hint = document.createElement('span');
    hint.className = 'lab-drop-preview';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = `${cardName(result)} · ${cardEffect(result)}`;
    document.body.append(hint);
    this.preview = hint;
    this.positionPreview();
    return result;
  }

  private positionPreview() {
    if (!this.preview || !this.target) return;
    const rect = this.target.getBoundingClientRect();
    const width = this.preview.offsetWidth;
    const height = this.preview.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + (rect.width - width) / 2));
    const sockets = this.root.querySelector('.lab-sockets')?.getBoundingClientRect().bottom ?? 0;
    const preferred = rect.top - height - 7;
    const top = preferred >= Math.max(8, sockets) ? preferred : rect.bottom + 7;
    this.preview.style.left = `${left}px`;
    this.preview.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
  }
}
