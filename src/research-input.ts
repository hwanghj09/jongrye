import { cardEffect, cardName, isCardRank, isCardType, type ResearchCard } from './game/research-cards';

export type CardCopy = ResearchCard & { index: number };

export function readCardCopy(button: HTMLButtonElement): CardCopy | null {
  const { cardType, cardRank, copyIndex } = button.dataset;
  const rank = Number(cardRank);
  const index = Number(copyIndex);
  return isCardType(cardType) && isCardRank(rank) && Number.isInteger(index) && index >= 0
    ? { type: cardType, rank, index } : null;
}

export function copySelector({ type, rank, index }: CardCopy) {
  return `[data-lab-copy="${type}-${rank}-${index}"]`;
}

function cardAt(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLButtonElement>('button[data-lab-copy]') : null;
}

function showCopy(button: HTMLButtonElement, rect: DOMRect, className: string) {
  const ghost = document.createElement('div');
  ghost.className = `lab-card ${className}`;
  ghost.dataset.rank = button.dataset.rank;
  ghost.innerHTML = button.innerHTML;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
  });
  document.body.append(ghost);
  return ghost;
}

export function flyToSlot(copy: HTMLButtonElement, rect: DOMRect, slot: HTMLElement) {
  if (document.documentElement.hasAttribute('data-reduced-motion') || !copy.animate) return;
  const goal = slot.getBoundingClientRect();
  const dx = goal.left + goal.width / 2 - rect.left - rect.width / 2;
  const dy = goal.top + goal.height / 2 - rect.top - rect.height / 2;
  const scale = Math.min(.77, goal.width / rect.width, goal.height / rect.height);
  const flying = showCopy(copy, rect, 'lab-card-flight');
  slot.setAttribute('data-equipping', '');
  const animation = flying.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: .8 },
  ], { duration: 240, easing: 'cubic-bezier(.2,.69,.3,1)' });
  const cleanUp = () => {
    flying.remove();
    slot.removeAttribute('data-equipping');
  };
  void animation.finished.then(cleanUp, cleanUp);
}

type Press = {
  node: HTMLButtonElement;
  id: number;
  x: number;
  y: number;
  verticalDrag: boolean;
  ghost?: HTMLElement;
};

export class ResearchInput {
  private press?: Press;
  private keyboardCard?: HTMLButtonElement;
  private target?: HTMLButtonElement;
  private preview?: HTMLElement;
  private blockClick = false;

  constructor(
    private readonly root: HTMLElement,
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
      // Touch initially captures the icon or grip. Transferring capture to the card is part of starting the drag.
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
    window.addEventListener('blur', () => this.cancel(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancel(true); });
  }

  cancel(blockClick = false) {
    const press = this.press;
    const source = press?.node ?? this.keyboardCard;
    this.press = undefined;
    this.keyboardCard = undefined;
    this.target?.removeAttribute('data-drop');
    this.target = undefined;
    this.preview?.remove();
    this.preview = undefined;
    source?.removeAttribute('data-held');
    if (press) {
      this.blockClick ||= blockClick || !!press.ghost;
      press.ghost?.remove();
      if (press.ghost && press.node.hasPointerCapture(press.id)) press.node.releasePointerCapture(press.id);
    }
  }

  key(event: KeyboardEvent) {
    if (event.code === 'Escape' && (this.keyboardCard || this.press)) {
      event.preventDefault();
      this.cancel(true);
      this.announce('합성을 취소했습니다.');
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
    if (!this.keyboardCard || (event.code !== 'Enter' && event.code !== 'Space')) return false;
    event.preventDefault();
    if (!event.repeat) {
      const source = this.keyboardCard;
      const pair = this.pair(source, target);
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
    if (!press.ghost) {
      if (Math.hypot(dx, dy) < 9) return;
      if (!press.node.hasAttribute('data-fuse') || (!press.verticalDrag && Math.abs(dy) >= Math.abs(dx))) {
        this.cancel(true);
        return;
      }
      press.ghost = showCopy(press.node, press.node.getBoundingClientRect(), 'lab-card-drag');
      press.node.setAttribute('data-held', '');
      press.node.setPointerCapture(press.id);
    }
    press.ghost.style.transform = `translate(${dx}px, ${dy}px)`;
    this.previewAt(press.node, cardAt(document.elementFromPoint(event.clientX, event.clientY)));
  }

  private pointerUp(event: PointerEvent) {
    const press = this.press;
    if (!event.isTrusted || !press || press.id !== event.pointerId) return;
    const target = cardAt(document.elementFromPoint(event.clientX, event.clientY));
    const pair = press.ghost && this.pair(press.node, target);
    const tap = !press.ghost && event.pointerType === 'touch' && target === press.node
      && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 9;
    this.cancel(tap);
    if (pair) this.merge(...pair);
    else if (tap) this.inspect(press.node);
  }

  private pair(source: HTMLButtonElement, target: HTMLButtonElement | null): [CardCopy, CardCopy] | undefined {
    if (!target || source === target || !this.root.contains(source) || !this.root.contains(target)
      || !source.hasAttribute('data-fuse') || !target.hasAttribute('data-fuse')) return;
    const a = readCardCopy(source);
    const b = readCardCopy(target);
    if (a && b && a.type === b.type && a.rank === b.rank && a.index !== b.index) return [a, b];
  }

  private previewAt(source: HTMLButtonElement, target: HTMLButtonElement | null) {
    const pair = this.pair(source, target);
    if (this.target === target) return;
    this.target?.removeAttribute('data-drop');
    this.preview?.remove();
    this.preview = undefined;
    this.target = undefined;
    if (!pair || !target) return;
    const result = { type: pair[0].type, rank: pair[0].rank + 1 };
    this.target = target;
    target.setAttribute('data-drop', '');
    const hint = document.createElement('span');
    hint.className = 'lab-drop-preview';
    hint.textContent = `${cardName(result)} · ${cardEffect(result)}`;
    target.append(hint);
    this.preview = hint;
    return result;
  }
}
