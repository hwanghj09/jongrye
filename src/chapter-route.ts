import type { Point } from './data';

export function mountChapterRoute(root: HTMLElement, onReveal: () => void): () => void {
  const trail = root.querySelector<HTMLElement>('.chapter-trail')!;
  const canvas = trail.querySelector<HTMLCanvasElement>('canvas')!;
  const context = canvas.getContext('2d');
  const main = Array.from(trail.querySelectorAll<HTMLButtonElement>('.stage-cell'));
  const branches = Array.from(trail.querySelectorAll<HTMLButtonElement>('.branch-cell'));
  const reveal = trail.querySelector<HTMLButtonElement>('[data-reveal]');
  const reducedMotion = document.documentElement.hasAttribute('data-reduced-motion');
  let frame = 0;
  let progress = reveal && !reducedMotion ? 0 : 1;

  function connect(from: Point, to: Point, bend: Point, t = 1) {
    if (!context || t <= 0) return;
    const u = 1 - t;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.quadraticCurveTo(u * from.x + t * bend.x, u * from.y + t * bend.y,
      u * u * from.x + 2 * u * t * bend.x + t * t * to.x,
      u * u * from.y + 2 * u * t * bend.y + t * t * to.y);
    context.stroke();
  }

  function paint() {
    if (!context) return;
    const { width, height, left, top } = trail.getBoundingClientRect();
    const scale = Math.min(2, window.devicePixelRatio);
    const pixelsWide = Math.round(width * scale);
    const pixelsHigh = Math.round(height * scale);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    context.translate(-left, -top);
    const markers = main.map((node) => node.querySelector('.stage-anchor')!.getBoundingClientRect());
    const centerX = (bounds: DOMRect) => bounds.left + bounds.width / 2;
    const centerY = (bounds: DOMRect) => bounds.top + bounds.height / 2;
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.setLineDash([]);
    for (let index = 1; index < main.length; index++) {
      const a = markers[index - 1];
      const b = markers[index];
      const horizontal = Math.abs(a.top - b.top) < 4;
      const right = a.left < b.left;
      const from = horizontal ? { x: right ? a.right + 2 : a.left - 2, y: centerY(a) }
        : { x: centerX(a), y: main[index - 1].getBoundingClientRect().bottom + 3 };
      const to = horizontal ? { x: right ? b.left - 2 : b.right + 2, y: centerY(b) }
        : { x: centerX(b), y: b.top - 3 };
      context.strokeStyle = main[index].dataset.state === 'locked' ? '#ac9475' : '#8e6348';
      connect(from, to, { x: (from.x + to.x) / 2 + (horizontal ? 0 : 10), y: (from.y + to.y) / 2 - (horizontal ? 10 : 0) },
        main[index] === reveal ? progress : 1);
    }
    context.setLineDash([5, 5]);
    for (const branch of branches) {
      const origin = markers[Number(branch.dataset.branchFrom)];
      const box = branch.getBoundingClientRect();
      const right = origin.left < box.left;
      const from = { x: right ? origin.right + 2 : origin.left - 2, y: centerY(origin) };
      const to = { x: right ? box.left - 2 : box.right + 2, y: box.top + Math.min(62, box.height * .44) };
      context.strokeStyle = branch.dataset.state === 'locked' ? '#8b8a6d' : '#52776d';
      connect(from, to, { x: (from.x + to.x) / 2, y: from.y });
    }
  }

  const resize = new ResizeObserver(paint);
  resize.observe(trail);
  for (const node of [...main, ...branches]) resize.observe(node);
  if (reveal) {
    frame = requestAnimationFrame((first) => {
      reveal.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth' });
      const draw = (now: number) => {
        const elapsed = now - first;
        if (progress < 1 || elapsed === 0) {
          progress = reducedMotion ? 1 : Math.min(1, elapsed / 420);
          paint();
        }
        if (!reducedMotion && elapsed < 910) frame = requestAnimationFrame(draw);
        else onReveal();
      };
      draw(first);
    });
  } else paint();

  return () => {
    resize.disconnect();
    cancelAnimationFrame(frame);
  };
}
