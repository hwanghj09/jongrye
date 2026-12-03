export function cardPose(card: HTMLElement) {
  const rect = card.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
    width: card.offsetWidth, height: card.offsetHeight, tilt: Number(card.dataset.tilt ?? 0),
  };
}

export type CardPose = ReturnType<typeof cardPose>;

export function cardGhost(card: HTMLElement, pose: CardPose, className: string) {
  const ghost = document.createElement('div');
  ghost.className = `lab-card ${className}`;
  ghost.dataset.rank = card.dataset.rank;
  ghost.dataset.cardType = card.dataset.cardType;
  ghost.innerHTML = card.innerHTML;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    left: `${pose.x - pose.width / 2}px`, top: `${pose.y - pose.height / 2}px`,
    width: `${pose.width}px`, height: `${pose.height}px`,
  });
  return ghost;
}

function flyCard(card: HTMLElement, from: CardPose, frames: Keyframe[], duration: number) {
  const page = card.closest('.research-page');
  if (!page || document.documentElement.hasAttribute('data-reduced-motion') || !card.animate) return;
  const ghost = cardGhost(card, from, 'lab-card-flight');
  ghost.querySelector('.lab-grab')?.remove();
  page.append(ghost);
  card.setAttribute('data-in-flight', '');
  const animation = ghost.animate(frames, { duration, easing: 'cubic-bezier(.2,.69,.3,1)' });
  const finish = () => {
    ghost.remove();
    card.removeAttribute('data-in-flight');
  };
  void animation.finished.then(finish, finish);
}

export function flyToSlot(card: HTMLElement, from: CardPose) {
  const goal = cardPose(card);
  const scale = Math.min(goal.width / from.width, goal.height / from.height);
  flyCard(card, from, [
    { transform: `rotate(${from.tilt}deg)` },
    { transform: `translate(${goal.x - from.x}px, ${goal.y - from.y}px) scale(${scale})` },
  ], 200);
}

export function animateDraw(card: HTMLElement, button: HTMLElement) {
  const goal = cardPose(card);
  const origin = button.getBoundingClientRect();
  const from = { ...goal, x: origin.left + origin.width / 2, y: origin.top + origin.height / 2 };
  const peekX = Math.min(origin.right + goal.width / 2 + 12, window.innerWidth - goal.width / 2 - 10) - from.x;
  const peekY = Math.min(from.y + 6, window.innerHeight - goal.height / 2 - 10) - from.y;
  const sockets = card.closest('.research-page')?.querySelector('.lab-sockets')?.getBoundingClientRect().bottom ?? 0;
  const goalVisible = goal.y - goal.height / 2 > Math.max(0, sockets) && goal.y + goal.height / 2 < window.innerHeight;
  const reveal = `translate(${peekX}px, ${peekY}px) rotate(-7deg)`;
  flyCard(card, from, [
    { transform: 'rotate(-16deg) scale(.2)', opacity: 0 },
    { transform: reveal, opacity: 1, offset: .38 },
    { transform: reveal, opacity: 1, offset: .57 },
    goalVisible
      ? { transform: `translate(${goal.x - from.x}px, ${goal.y - from.y}px) rotate(${goal.tilt}deg)`, opacity: 1 }
      : { transform: `translate(${peekX}px, ${peekY + 20}px) rotate(4deg) scale(.78)`, opacity: 0 },
  ], 390);
}
