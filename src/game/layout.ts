import { MAP_HEIGHT, MAP_WIDTH, type BattleMap, type Point } from '../data';

export interface BoardLayout {
  width: number;
  height: number;
  top: number;
  bottom: number;
  scaleX: number;
  scaleY: number;
  portrait: boolean;
  mapHeight: number;
}

export function boardLayout(width: number, height: number, top: number, bottom: number, map: BattleMap): BoardLayout {
  const portrait = height > width;
  const mapWidth = map.width ?? MAP_WIDTH;
  const mapHeight = map.height ?? MAP_HEIGHT;
  const worldWidth = portrait ? mapHeight : mapWidth;
  const worldHeight = portrait ? mapWidth : mapHeight;
  return {
    width, height, top, bottom, portrait, mapHeight,
    scaleX: Math.max(1, width) / worldWidth,
    scaleY: Math.max(1, height - top - bottom) / worldHeight,
  };
}

export function orientPoint(point: Point, layout: BoardLayout): Point {
  return layout.portrait ? { x: layout.mapHeight - point.y, y: point.x } : point;
}

export function screenPoint(point: Point, layout: BoardLayout): Point {
  const { x, y } = orientPoint(point, layout);
  return { x: x * layout.scaleX, y: layout.top + y * layout.scaleY };
}
