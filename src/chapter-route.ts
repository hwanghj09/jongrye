import { art, type Point } from './data';

const REGION_STOPS = [[0.11, 0.64], [0.19, 0.31], [0.34, 0.22], [0.44, 0.46],
  [0.57, 0.74], [0.65, 0.43], [0.80, 0.23], [0.88, 0.58]];
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.5;

export function chapterMapLayout(count: number, width: number, height: number) {
  const narrow = width <= 820;
  const regionWidth = narrow ? Math.max(300, width) : Math.max(980, width);
  const worldHeight = narrow ? Math.max(height, 250 + count * 106) : Math.max(height, 610);
  const points = Array.from({ length: count }, (_, index) => {
    if (narrow) return { x: regionWidth * (index % 2 ? 0.71 : 0.29), y: 142 + index * 106 };
    const [x, y] = REGION_STOPS[index % REGION_STOPS.length];
    return { x: (Math.floor(index / REGION_STOPS.length) + x) * regionWidth, y: y * worldHeight };
  });
  return { points, height: worldHeight, width: narrow ? regionWidth : Math.ceil(count / REGION_STOPS.length) * regionWidth };
}

function trailPath(points: readonly Point[]): Path2D {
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
  return route;
}

function repeatPaper(context: CanvasRenderingContext2D, image: HTMLImageElement): CanvasPattern | null {
  const tile = document.createElement('canvas');
  const size = 512;
  tile.width = tile.height = size * 2;
  const mirror = tile.getContext('2d')!;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      mirror.setTransform(x ? -1 : 1, 0, 0, y ? -1 : 1, x * size * 2, y * size * 2);
      mirror.drawImage(image, 0, 0, size, size);
    }
  }
  return context.createPattern(tile, 'repeat');
}

export function mountChapterRoute(root: HTMLElement): () => void {
  const viewport = root.querySelector<HTMLElement>('.chapter-trail')!;
  const world = root.querySelector<HTMLElement>('.chapter-world')!;
  const canvas = root.querySelector<HTMLCanvasElement>('.chapter-trail-route')!;
  const stops = [...world.querySelectorAll<HTMLButtonElement>('.stage-cell')];
  const controls = root.querySelector<HTMLElement>('.chapter-controls')!;
  const out = controls.querySelector<HTMLButtonElement>('[data-chapter-map="out"]')!;
  const reset = controls.querySelector<HTMLButtonElement>('[data-chapter-map="reset"]')!;
  const plus = controls.querySelector<HTMLButtonElement>('[data-chapter-map="in"]')!;
  const currentChapter = Number(viewport.dataset.currentChapter);
  const context = canvas.getContext('2d');
  if (!context || !stops.length) return () => {};
  const listener = new AbortController();
  const { signal } = listener;
  let zoom = 1;
  let left = 0;
  let top = 0;
  let width = 0;
  let height = 0;
  let dpi = 1;
  let layout = chapterMapLayout(stops.length, 1, 1);
  let route = trailPath(layout.points);
  let paper: CanvasPattern | null = null;
  const paperImage = new Image();

  const paint = () => {
    const bound = (offset: number, space: number, length: number) => length * zoom < space
      ? (space - length * zoom) / 2 : Math.max(space - length * zoom, Math.min(0, offset));
    left = bound(left, width, layout.width);
    top = bound(top, height, layout.height);
    world.style.transform = `translate(${left}px, ${top}px) scale(${zoom})`;
    context.setTransform(dpi, 0, 0, dpi, 0, 0);
    context.clearRect(0, 0, width, height);
    context.translate(left, top);
    context.scale(zoom, zoom);
    context.fillStyle = paper ?? '#d8bf94';
    context.fillRect(-left / zoom, -top / zoom, width / zoom, height / zoom);
    context.lineCap = 'round';
    context.setLineDash([]);
    context.strokeStyle = '#f6e7bf82';
    context.lineWidth = 14;
    context.stroke(route);
    context.strokeStyle = '#614126b5';
    context.lineWidth = 2.6;
    context.setLineDash([6, 7]);
    context.stroke(route);
    reset.textContent = `${Math.round(zoom * 100)}%`;
    out.disabled = zoom <= MIN_ZOOM;
    plus.disabled = zoom >= MAX_ZOOM;
  };

  const centerOn = (index: number) => {
    const point = layout.points[index];
    left = width / 2 - point.x * zoom;
    top = height / 2 - point.y * zoom;
    paint();
  };

  const resize = new ResizeObserver(() => {
    ({ width, height } = viewport.getBoundingClientRect());
    if (!width || !height) return;
    dpi = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpi);
    canvas.height = Math.round(height * dpi);
    layout = chapterMapLayout(stops.length, width, height);
    route = trailPath(layout.points);
    stops.forEach((stop, index) => {
      stop.style.left = `${layout.points[index].x}px`;
      stop.style.top = `${layout.points[index].y}px`;
    });
    world.style.visibility = 'visible';
    centerOn(currentChapter);
  });
  resize.observe(viewport);
  paperImage.addEventListener('load', () => { paper = repeatPaper(context, paperImage); paint(); }, { signal });
  paperImage.src = art('chapter-exploration');

  const zoomAt = (amount: number, x = width / 2, y = height / 2) => {
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + amount));
    left = x - (x - left) * next / zoom;
    top = y - (y - top) * next / zoom;
    zoom = next;
    paint();
  };
  out.addEventListener('click', () => zoomAt(-0.2), { signal });
  plus.addEventListener('click', () => zoomAt(0.2), { signal });
  reset.addEventListener('click', () => { zoom = 1; centerOn(currentChapter); }, { signal });
  viewport.addEventListener('wheel', (event) => {
    if (!event.deltaY || event.ctrlKey) return;
    event.preventDefault();
    const bounds = viewport.getBoundingClientRect();
    zoomAt(event.deltaY < 0 ? 0.15 : -0.15, event.clientX - bounds.left, event.clientY - bounds.top);
  }, { passive: false, signal });
  viewport.addEventListener('dblclick', (event) => {
    if (event.target instanceof Element && event.target.closest('.stage-cell')) return;
    const bounds = viewport.getBoundingClientRect();
    zoomAt(0.2, event.clientX - bounds.left, event.clientY - bounds.top);
  }, { signal });

  let drag: { id: number; origin: Point; last: Point; moved: boolean } | undefined;
  let suppressClick = false;
  viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    const origin = { x: event.clientX, y: event.clientY };
    drag = { id: event.pointerId, origin, last: origin, moved: false };
    suppressClick = false;
  }, { signal });
  viewport.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.origin.x, event.clientY - drag.origin.y) < 5) return;
      drag.moved = suppressClick = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    left += event.clientX - drag.last.x;
    top += event.clientY - drag.last.y;
    drag.last = { x: event.clientX, y: event.clientY };
    paint();
  }, { signal });
  const endDrag = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    drag = undefined;
    viewport.classList.remove('is-dragging');
  };
  viewport.addEventListener('pointerup', endDrag, { signal });
  viewport.addEventListener('pointercancel', endDrag, { signal });
  viewport.addEventListener('pointerleave', (event) => { if (!drag?.moved) endDrag(event); }, { signal });
  viewport.addEventListener('lostpointercapture', endDrag, { signal });
  viewport.addEventListener('click', (event) => {
    if (suppressClick && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }
  }, { capture: true, signal });

  const directions: Record<string, Point> = { ArrowLeft: {x: 92,y: 0}, ArrowRight: {x: -92,y: 0},
    ArrowUp: {x: 0,y: 92}, ArrowDown: {x: 0,y: -92} };
  controls.addEventListener('keydown', (event) => {
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    left += direction.x;
    top += direction.y;
    paint();
  }, { signal });
  world.addEventListener('focusin', (event) => {
    const stop = event.target as HTMLButtonElement;
    if (!stop.matches('.stage-cell:focus-visible')) return;
    const box = stop.getBoundingClientRect();
    if (box.left < 0 || box.top < 0 || box.right > width || box.bottom > height) centerOn(stops.indexOf(stop));
  }, { signal });
  return () => { listener.abort(); resize.disconnect(); };
}
