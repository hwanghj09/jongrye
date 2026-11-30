import { type Point } from '../data';
import { isOnBoard, type BoardLayout } from './layout';

// Pan offsets are fractions of the playable viewport, so resizing keeps the same framing.
interface CameraPose extends Point {
  zoom: number;
}

interface Drag {
  id: number;
  mode: 'zoom' | 'pan';
  anchor: Point;
  lastX: number;
  lastY: number;
}

const fit: CameraPose = { x: 0, y: 0, zoom: 1 };
const shakeDuration = 0.18;

function bound({ x, y, zoom }: CameraPose): CameraPose {
  const min = 1 - zoom;
  return { zoom, x: Math.max(min, Math.min(0, x)), y: Math.max(min, Math.min(0, y)) };
}

function approach(current: number, target: number, amount: number): number {
  const next = current + (target - current) * amount;
  return Math.abs(next - target) < 0.0001 ? target : next;
}

export class BattleCamera {
  private readonly listeners = new AbortController();
  private readonly board: HTMLElement;
  private base?: BoardLayout;
  private pose = fit;
  private target = fit;
  private drag?: Drag;
  private dragged = false;
  private shakeLeft = 0;

  constructor(private readonly canvas: HTMLElement, private readonly active: () => boolean) {
    this.board = canvas.parentElement!;
    const { signal } = this.listeners;
    this.board.addEventListener('pointerdown', (event) => this.startDrag(event), { signal });
    this.canvas.addEventListener('pointermove', (event) => this.moveDrag(event), { signal });
    this.canvas.addEventListener('lostpointercapture', () => {
      this.drag = undefined;
      delete this.board.dataset.mapDrag;
    }, { signal });
    this.canvas.addEventListener('click', (event) => this.click(event), { signal });
    this.board.addEventListener('wheel', (event) => this.wheel(event), { passive: false, signal });
    this.board.addEventListener('contextmenu', (event) => {
      if (this.active() && this.isMapTarget(event.target)) event.preventDefault();
    }, { signal });
  }

  destroy() {
    this.listeners.abort();
  }

  resize(layout: BoardLayout): BoardLayout {
    if (this.base && this.base.portrait !== layout.portrait) this.pose = this.target = fit;
    this.base = layout;
    return this.project();
  }

  update(seconds: number, reducedMotion: boolean, damaged: boolean): BoardLayout | null {
    const wasShaking = this.shakeLeft > 0;
    if (reducedMotion) this.shakeLeft = 0;
    else if (damaged) this.shakeLeft = shakeDuration;
    else this.shakeLeft = Math.max(0, this.shakeLeft - seconds);
    const { x, y, zoom } = this.target;
    if (!wasShaking && !this.shakeLeft && x === this.pose.x && y === this.pose.y && zoom === this.pose.zoom) return null;

    const amount = reducedMotion ? 1 : 1 - Math.exp(-18 * seconds);
    this.pose = {
      x: approach(this.pose.x, x, amount),
      y: approach(this.pose.y, y, amount),
      zoom: approach(this.pose.zoom, zoom, amount),
    };
    return this.project();
  }

  private project(): BoardLayout {
    const base = this.base!;
    const { x, y, zoom } = this.pose;
    const elapsed = shakeDuration - this.shakeLeft;
    const strength = (this.shakeLeft / shakeDuration) ** 2;
    return {
      ...base, zoom, scaleX: base.scaleX * zoom, scaleY: base.scaleY * zoom,
      offsetX: x * base.width + 5 * strength * Math.sin(elapsed * 106),
      offsetY: y * base.playHeight + 3 * strength * Math.sin(elapsed * 137),
    };
  }

  private isMapTarget(target: EventTarget | null) {
    return target instanceof Element && (this.canvas.contains(target) || target.closest('.board-slot') !== null);
  }

  private pointerOnMap(event: MouseEvent): Point | undefined {
    const base = this.base;
    if (!base || !this.active()) return;
    const { left, top } = this.canvas.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;
    if (isOnBoard(x, y, base)) return { x: x / base.width, y: (y - base.top) / base.playHeight };
  }

  private zoomBy(delta: number, anchor: Point) {
    const zoom = Math.max(1, Math.min(2.5, this.target.zoom * Math.exp(delta)));
    const factor = zoom / this.target.zoom;
    this.target = bound({ zoom, x: anchor.x - (anchor.x - this.target.x) * factor, y: anchor.y - (anchor.y - this.target.y) * factor });
  }

  private startDrag(event: PointerEvent) {
    if (!event.isPrimary || this.drag) return;
    this.dragged = false;
    const { button, target } = event;
    if (event.pointerType === 'touch' || button < 0 || button > 2 || !(target instanceof Element)) return;
    if (button === 0 ? !this.canvas.contains(target) : !this.isMapTarget(target)) return;
    const anchor = this.pointerOnMap(event);
    if (!anchor) return;

    const mode = button === 0 ? 'zoom' : 'pan';
    if (mode === 'pan') event.preventDefault();
    this.drag = { id: event.pointerId, mode, anchor, lastX: event.clientX, lastY: event.clientY };
    this.canvas.setPointerCapture(event.pointerId);
  }

  private moveDrag(event: PointerEvent) {
    const { drag, base } = this;
    if (!drag || !base || event.pointerId !== drag.id || !this.active()) return;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    if (!this.dragged && Math.hypot(dx, dy) < 5) return;
    if (!this.dragged) this.board.dataset.mapDrag = drag.mode;
    this.dragged = true;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;

    if (drag.mode === 'zoom') {
      this.zoomBy(-dy * 0.007, drag.anchor);
    } else {
      const { x, y, zoom } = this.target;
      this.target = bound({ zoom, x: x + dx / base.width, y: y + dy / base.playHeight });
    }
  }

  private click(event: MouseEvent) {
    if (this.dragged) {
      this.dragged = false;
      event.stopPropagation();
      return;
    }
    const point = this.pointerOnMap(event);
    if (!point) return;
    const { zoom } = this.target;
    const factor = zoom / this.pose.zoom;
    this.target = bound({ zoom, x: 0.5 - (point.x - this.pose.x) * factor, y: 0.5 - (point.y - this.pose.y) * factor });
  }

  private wheel(event: WheelEvent) {
    const { deltaMode, deltaY } = event;
    if (event.ctrlKey || event.metaKey || !deltaY || !this.isMapTarget(event.target)) return;
    const point = this.pointerOnMap(event);
    if (!point) return;
    event.preventDefault();
    const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? this.base!.playHeight : 1;
    this.zoomBy(-deltaY * unit * 0.002, point);
  }
}
