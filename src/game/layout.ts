import { MAP_HEIGHT, MAP_WIDTH, type BattleMap, type Point } from '../data';

export interface BoardLayout {
  width: number;
  height: number;
  top: number;
  playHeight: number;
  bottom: number;
  scaleX: number;
  scaleY: number;
  portrait: boolean;
  mapHeight: number;
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export function boardLayout(width: number, height: number, top: number, bottom: number, map: BattleMap,
  view = { zoom: 1, x: 0.5, y: 0.5 }): BoardLayout {
  const portrait = height > width;
  const mapWidth = map.width ?? MAP_WIDTH;
  const mapHeight = map.height ?? MAP_HEIGHT;
  const worldWidth = portrait ? mapHeight : mapWidth;
  const worldHeight = portrait ? mapWidth : mapHeight;
  const fieldHeight = Math.max(1, height - top - bottom);
  return {
    width, height, top, bottom, playHeight: fieldHeight, portrait, mapHeight, zoom: view.zoom,
    scaleX: Math.max(1, width) / worldWidth * view.zoom,
    scaleY: fieldHeight / worldHeight * view.zoom,
    offsetX: (1 - view.zoom) * width * view.x,
    offsetY: top + (1 - view.zoom) * fieldHeight * view.y,
  };
}

export function orientPoint(point: Point, layout: BoardLayout): Point {
  return layout.portrait ? { x: layout.mapHeight - point.y, y: point.x } : point;
}

export function screenPoint(point: Point, layout: BoardLayout): Point {
  const { x, y } = orientPoint(point, layout);
  return { x: layout.offsetX + x * layout.scaleX, y: layout.offsetY + y * layout.scaleY };
}

export function withinView(point: Point, layout: BoardLayout): boolean {
  return isOnBoard(point.x, point.y, layout);
}

export function isOnBoard(x: number, y: number, layout: BoardLayout): boolean {
  return x >= 0 && x <= layout.width && y >= layout.top && y <= layout.top + layout.playHeight;
}
