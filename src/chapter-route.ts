export function mountChapterRoute(root: HTMLElement): () => void {
  const canvas = root.querySelector<HTMLCanvasElement>('.chapter-trail-route')!;
  const pins = [...root.querySelectorAll<HTMLElement>('.stage-pin')];
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const draw = () => {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dpi = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * dpi);
    canvas.height = Math.round(bounds.height * dpi);
    context.scale(dpi, dpi);
    const points = pins.map((pin) => {
      const box = pin.getBoundingClientRect();
      return { x: box.left + box.width / 2 - bounds.left, y: box.top + box.height / 2 - bounds.top };
    });

    const route = new Path2D();
    route.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length - 1; i++) {
      const from = points[i];
      const to = points[i + 1];
      const previous = points[i - 1] ?? from;
      const next = points[i + 2] ?? to;
      route.bezierCurveTo(from.x + (to.x - previous.x) / 6, from.y + (to.y - previous.y) / 6,
        to.x - (next.x - from.x) / 6, to.y - (next.y - from.y) / 6, to.x, to.y);
    }
    context.lineCap = 'round';
    context.strokeStyle = '#f6e7bf8a';
    context.lineWidth = 14;
    context.stroke(route);
    context.strokeStyle = '#614126b5';
    context.lineWidth = 2.6;
    context.setLineDash([6, 7]);
    context.stroke(route);
  };

  draw();
  const resize = new ResizeObserver(draw);
  resize.observe(canvas.parentElement!);
  return () => resize.disconnect();
}
