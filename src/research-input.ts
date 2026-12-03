import { cardEffect, cardName, isCardRank, isCardType, SLOT_COUNT, type ResearchCard } from './game/research-cards';
import type { CardCopy, ResearchDesk } from './research-desk';
import { cardGhost, cardPose, type CardPose } from './research-motion';

function readCard(element: HTMLElement) {
  const { cardType, cardRank } = element.dataset;
  const rank = Number(cardRank);
  return isCardType(cardType) && isCardRank(rank) ? { type: cardType, rank } : null;
}

export function readCardCopy(button: HTMLButtonElement): CardCopy | null {
  const card = readCard(button);
  const id = Number(button.dataset.labCopy);
  return card && Number.isSafeInteger(id) && id > 0 ? { ...card, id } : null;
}

export function copySelector({ id }: CardCopy) {
  return `[data-lab-copy="${id}"]`;
}

function cardAt(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLButtonElement>('button[data-lab-copy]') : null;
}

function slotAt(target: EventTarget | null) {
  return target instanceof Element && !target.closest('.lab-slot-remove') ? target.closest<HTMLElement>('[data-lab-slot]') : null;
}

export type SlotDrop = { slot: number; previous: ResearchCard | null };

function readSlot(target: HTMLElement | null): SlotDrop | null {
  if (!target) return null;
  const slot = Number(target.dataset.labSlot);
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return null;
  const card = target.querySelector<HTMLElement>('.lab-slot-card');
  const previous = card ? readCard(card) : null;
  return card && !previous ? null : { slot, previous };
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
  private target?: HTMLElement;
  private preview?: HTMLElement;
  private scrollFrame = 0;
  private blockClick = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly desk: ResearchDesk,
    private readonly merge: (source: CardCopy, target: CardCopy) => void,
    private readonly equip: (card: CardCopy, drop: SlotDrop, from: CardPose) => void,
    private readonly announce: (text: string) => void,
    private readonly activate: (button: HTMLButtonElement) => void,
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
        const message = this.previewAt(this.keyboardCard, slotAt(event.target) ?? cardAt(event.target));
        if (message) this.announce(message);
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
    this.root.removeAttribute('data-lab-holding');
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
    if (!event.isTrusted) return false;
    if (event.code === 'Escape' && (this.keyboardCard || this.press)) {
      event.preventDefault();
      this.cancel(true);
      this.announce('카드 이동을 취소했습니다.');
      return true;
    }
    const target = cardAt(event.target);
    if (event.code === 'KeyM' && target && this.root.contains(target)) {
      event.preventDefault();
      if (!event.repeat) {
        this.cancel();
        this.keyboardCard = target;
        target.setAttribute('data-held', '');
        this.root.setAttribute('data-lab-holding', '');
        this.announce('위 방향키로 장착 슬롯에 가거나, 같은 카드로 이동해 Enter를 누르세요.');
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
    if (!this.keyboardCard) return false;
    const slot = slotAt(event.target);
    if (event.code === 'ArrowUp' && !slot) {
      event.preventDefault();
      this.root.querySelector<HTMLElement>('.lab-slot-target')?.focus();
      return true;
    }
    if (event.code !== 'Enter' && event.code !== 'Space') return false;
    event.preventDefault();
    if (!event.repeat) {
      const source = this.keyboardCard;
      const drop = readSlot(slot);
      const copy = readCardCopy(source);
      const pair = this.pair(source, target);
      this.cancel();
      if (drop && copy) this.equip(copy, drop, cardPose(source));
      else if (pair) this.merge(...pair);
      else this.announce('장착 슬롯이나 같은 종류와 단계의 다른 카드를 선택하세요.');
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
    const touchControl = event.pointerType === 'touch' && event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>('button:is([data-action=card-remove], [data-action=card-draw], [data-action=card-expand])')
      : null;
    const target = cardAt(event.target) ?? touchControl;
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
      if (!press.node.hasAttribute('data-lab-copy') || (!press.verticalDrag && Math.abs(dy) >= Math.abs(dx))) {
        this.cancel(true);
        return;
      }
      const pose = cardPose(press.node);
      const ghost = cardGhost(press.node, pose, 'lab-card-drag');
      document.body.append(ghost);
      press.drag = { ghost, pose, x: event.clientX, y: event.clientY };
      this.root.setAttribute('data-lab-holding', '');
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
    const tap = !drag && !displaced && event.pointerType === 'touch' && hit?.closest('button') === press.node;
    if (drag) {
      drag.x = event.clientX;
      drag.y = event.clientY;
      const slot = readSlot(slotAt(hit));
      const copy = slot && readCardCopy(press.node);
      const from = { ...drag.pose, x: drag.pose.x + drag.x - press.x, y: drag.pose.y + drag.y - press.y };
      const drop = this.dropPoint(press, drag, hit);
      const pair = drop && this.pair(press.node, drop.target);
      this.cancel();
      if (slot && copy) this.equip(copy, slot, from);
      else if (pair) this.merge(...pair);
      else if (drop) this.desk.move(press.node, drop.x, drop.y);
    } else {
      this.cancel(tap || displaced);
      // A touch immediately after a drag can have pointer events without a synthesized click.
      if (tap) this.activate(press.node);
    }
  }

  private dropPoint(press: Press, drag: Drag, hit: Element | null) {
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
    const sockets = this.root.querySelector('.lab-sockets')?.getBoundingClientRect();
    if (sockets && drag.y >= sockets.top && drag.y <= sockets.bottom) return 0;
    const upper = Math.max(0, sockets?.bottom ?? 0) + 39;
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
    const hit = document.elementFromPoint(drag.x, drag.y);
    this.previewAt(press.node, slotAt(hit) ?? this.dropPoint(press, drag, hit)?.target ?? null);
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

  private previewAt(source: HTMLButtonElement, target: HTMLElement | null) {
    if (this.target === target) return;
    this.clearPreview();
    if (!target) return;
    const slot = readSlot(target);
    const pair = this.pair(source, cardAt(target));
    let message: string;
    if (slot) {
      message = slot.previous ? `${slot.slot + 1}번 슬롯 교체 · ${cardName(slot.previous)} 반환` : `${slot.slot + 1}번 슬롯에 장착`;
    } else if (pair) {
      const result = { type: pair[0].type, rank: pair[0].rank + 1 };
      message = `${cardName(result)} · ${cardEffect(result)}`;
    } else return;
    this.target = target;
    target.setAttribute('data-drop', '');
    const hint = document.createElement('span');
    hint.className = 'lab-drop-preview';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = message;
    document.body.append(hint);
    this.preview = hint;
    this.positionPreview();
    return message;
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
