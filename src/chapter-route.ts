import type { ChapterId, Point } from './data';
import type { BranchId } from './game/branches';

type MapLocation = {
  wide: readonly [number, number];
  narrow: readonly [number, number];
  wideApproach?: 'vertical' | 'horizontal';
};

const mainLocations: readonly MapLocation[] = [
  { wide: [140, 165], narrow: [100, 118] },
  { wide: [329, 96], narrow: [242, 279] },
  { wide: [493, 208], narrow: [91, 441] },
  { wide: [678, 378], narrow: [113, 614], wideApproach: 'vertical' },
  { wide: [851, 267], narrow: [250, 777] },
  { wide: [1046, 389], narrow: [235, 940] },
  { wide: [875, 454], narrow: [223, 1110] },
  { wide: [752, 650], narrow: [88, 1274] },
  { wide: [508, 447], narrow: [123, 1437] },
  { wide: [365, 643], narrow: [112, 1608], wideApproach: 'horizontal' },
  { wide: [216, 426], narrow: [257, 1770] },
  { wide: [101, 618], narrow: [137, 1935] },
];

const branchLocations: Record<BranchId, MapLocation> = {
  'library-return': { wide: [674, 108], narrow: [259, 462] },
  'gym-storage': { wide: [1080, 601], narrow: [78, 964] },
  'night-study': { wide: [580, 642], narrow: [278, 1506] },
  'relay-festival': { wide: [321, 286], wideApproach: 'vertical', narrow: [77, 292] },
  'presentation-contest': { wide: [1005, 127], narrow: [83, 792] },
  'museum-trip': { wide: [926, 655], narrow: [266, 1247] },
  'school-trip': { wide: [1138, 421], narrow: [270, 1374], wideApproach: 'vertical' },
};

export function chapterLocation(id: ChapterId) {
  return typeof id === 'number' ? mainLocations[id] : branchLocations[id];
}

type Pin = { node: HTMLButtonElement; circle: HTMLElement };

function port(circle: DOMRect, bottom: number, horizontal: boolean, direction: number, crossDistance: number): Point {
  const x = circle.left + circle.width / 2;
  const y = circle.top + circle.height / 2;
  const gap = 5;
  const lean = Math.max(-10, Math.min(10, crossDistance * .16));
  if (horizontal) return { x: x + direction * (circle.width / 2 + gap), y: y + lean };
  // Leave space for the stars and caption when departing below a marker.
  return { x: x + lean, y: direction > 0 ? bottom + gap : circle.top - gap };
}

export function mountChapterRoute(root: HTMLElement, onReveal: () => void): () => void {
  const trail = root.querySelector<HTMLElement>('.chapter-trail')!;
  const route = trail.querySelector<SVGSVGElement>('.chapter-trail-route')!;
  const markers = new Map<string, Pin>();
  for (const node of trail.querySelectorAll<HTMLButtonElement>('.stage-cell')) {
    markers.set(node.dataset.mapNode!, { node, circle: node.querySelector<HTMLElement>('.stage-anchor')! });
  }
  const connections = Array.from(route.querySelectorAll('path'), (path) => ({
    path, from: markers.get(path.dataset.from!)!, to: markers.get(path.dataset.to!)!,
  }));

  function paint() {
    const { left, top, width, height } = trail.getBoundingClientRect();
    const narrow = getComputedStyle(trail).getPropertyValue('--map-layout').trim() === 'narrow';
    route.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    for (const { path, from, to } of connections) {
      const a = from.circle.getBoundingClientRect();
      const b = to.circle.getBoundingClientRect();
      const dx = b.left - a.left;
      const dy = b.top - a.top;
      const approach = path.dataset.wideApproach;
      const horizontal = narrow ? to.node.hasAttribute('data-branch') && !from.node.hasAttribute('data-branch')
        : approach ? approach === 'horizontal' : Math.abs(dx) > Math.abs(dy);
      const direction = Math.sign(horizontal ? dx : dy);
      const crossDistance = horizontal ? dy : dx;
      const start = port(a, from.node.getBoundingClientRect().bottom, horizontal, direction, crossDistance);
      const end = port(b, to.node.getBoundingClientRect().bottom, horizontal, -direction, -crossDistance);
      const span = Math.abs(horizontal ? end.x - start.x : end.y - start.y);
      const handle = Math.min(86, span * .62, Math.hypot(end.x - start.x, end.y - start.y) * .43) * direction;
      const x = horizontal ? handle : 0;
      const y = horizontal ? 0 : handle;
      const ax = start.x - left;
      const ay = start.y - top;
      const bx = end.x - left;
      const by = end.y - top;
      // On the wide atlas, follow the museum's west side before turning toward the bus stop.
      const turnsAfterGym = !narrow && to.node.dataset.branch === 'school-trip';
      const bendX = turnsAfterGym ? ax : bx - x;
      const bendY = turnsAfterGym ? by - Math.min(38, span * .7) : by - y;
      path.setAttribute('d', `M ${ax} ${ay} C ${ax + x} ${ay + y}, ${bendX} ${bendY}, ${bx} ${by}`);
    }
  }

  const resize = new ResizeObserver(paint);
  resize.observe(trail);
  for (const { node } of markers.values()) resize.observe(node);
  paint();

  const reveal = trail.querySelector<HTMLButtonElement>('[data-chapter][data-reveal]');
  const current = reveal ?? trail.querySelector<HTMLButtonElement>('[data-chapter][data-state="current"]');
  let timer = 0;
  const frame = requestAnimationFrame(() => {
    const reducedMotion = document.documentElement.hasAttribute('data-reduced-motion');
    current?.scrollIntoView({ block: 'nearest', behavior: reveal && !reducedMotion ? 'smooth' : 'instant' });
    if (reveal) timer = window.setTimeout(onReveal, reducedMotion ? 0 : 480);
  });

  return () => {
    resize.disconnect();
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
  };
}
