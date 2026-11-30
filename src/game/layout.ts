import { MAP_HEIGHT, MAP_WIDTH, type Point } from '../data';

export interface BoardLayout {
  width: number;
  height: number;
  top: number;
  playHeight: number;
  scaleX: number;
  scaleY: number;
  portrait: boolean;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export function boardLayout(width: number, height: number, top: number, bottom: number): BoardLayout {
  const portrait = height > width;
  const worldWidth = portrait ? MAP_HEIGHT : MAP_WIDTH;
  const worldHeight = portrait ? MAP_WIDTH : MAP_HEIGHT;
  const playHeight = Math.max(1, height - top - bottom);
  return {
    width, height, top, playHeight, portrait,
    scaleX: Math.max(1, width) / worldWidth,
    scaleY: playHeight / worldHeight,
    zoom: 1, offsetX: 0, offsetY: 0,
  };
}

export function orientPoint(point: Point, layout: BoardLayout): Point {
  return layout.portrait ? { x: MAP_HEIGHT - point.y, y: point.x } : point;
}

export function screenPoint(point: Point, layout: BoardLayout): Point {
  const { x, y } = orientPoint(point, layout);
  return { x: layout.offsetX + x * layout.scaleX, y: layout.top + layout.offsetY + y * layout.scaleY };
}

export function isOnBoard(x: number, y: number, layout: BoardLayout): boolean {
  return x >= 0 && x <= layout.width && y >= layout.top && y <= layout.top + layout.playHeight;
}
