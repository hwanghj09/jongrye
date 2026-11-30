import type { Point } from './data';

export function mountChapterRoute(root: HTMLElement, onReveal: () => void): () => void {
  const trail = root.querySelector<HTMLElement>('.chapter-trail')!;
  const canvas = trail.querySelector<HTMLCanvasElement>('canvas')!;
  const context = canvas.getContext('2d');
  const anchors = Array.from(trail.querySelectorAll<HTMLElement>('.stage-anchor'));
  const reveal = trail.querySelector<HTMLButtonElement>('[data-reveal]');
  const reducedMotion = document.documentElement.hasAttribute('data-reduced-motion');
  let frame = 0;
  let progress = reveal && !reducedMotion ? 0 : 1;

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
    const points: Point[] = anchors.map((anchor) => {
      const bounds = anchor.getBoundingClientRect();
      return { x: bounds.left - left + bounds.width / 2, y: bounds.top - top + bounds.height / 2 };
    });
    context.strokeStyle = '#9b6743';
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.setLineDash([3.5, 8.5]);
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1];
      const to = points[index];
      const bend = Math.min(27, Math.hypot(to.x - from.x, to.y - from.y) * 0.22);
      const middle = {
        x: (from.x + to.x) / 2 + (Math.abs(to.x - from.x) < 20 ? bend : 0),
        y: (from.y + to.y) / 2 + (index % 2 ? -bend : bend),
      };
      const t = index === points.length - 1 ? progress : 1;
      const u = 1 - t;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.quadraticCurveTo(u * from.x + t * middle.x, u * from.y + t * middle.y,
        u * u * from.x + 2 * u * t * middle.x + t * t * to.x,
        u * u * from.y + 2 * u * t * middle.y + t * t * to.y);
      context.stroke();
    }
  }

  const resize = new ResizeObserver(paint);
  resize.observe(trail);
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
