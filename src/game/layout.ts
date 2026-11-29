import { MAP_HEIGHT, MAP_WIDTH, type Point } from '../data';

export interface BoardLayout {
  width: number;
  height: number;
  top: number;
  bottom: number;
  scaleX: number;
  scaleY: number;
  portrait: boolean;
}

export function boardLayout(width: number, height: number, top: number, bottom: number): BoardLayout {
  const portrait = height > width;
  const worldWidth = portrait ? MAP_HEIGHT : MAP_WIDTH;
  const worldHeight = portrait ? MAP_WIDTH : MAP_HEIGHT;
  return {
    width, height, top, bottom, portrait,
    scaleX: Math.max(1, width) / worldWidth,
    scaleY: Math.max(1, height - top - bottom) / worldHeight,
  };
}

export function orientPoint(point: Point, layout: BoardLayout): Point {
  return layout.portrait ? { x: MAP_HEIGHT - point.y, y: point.x } : point;
}

export function screenPoint(point: Point, layout: BoardLayout): Point {
  const { x, y } = orientPoint(point, layout);
  return { x: x * layout.scaleX, y: layout.top + y * layout.scaleY };
}
