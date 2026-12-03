import { MAP_HEIGHT, MAP_WIDTH, mapPaths, type BattleMap, type Point } from '../data';

export const NOTEBOOK_MARGIN = 58;
const ROAD_WIDTH = 56;
const PLACEMENT_CLEARANCE = 27;
const blue = 0x2d4892;
const graphite = 0x484947;

function rgba(color: number, alpha: number) {
  return `rgba(${color >> 16}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;
}

class NotebookInk {
  constructor(private readonly context: CanvasRenderingContext2D) {}

  lineStyle(width: number, color: number, alpha: number) {
    this.context.lineWidth = width;
    this.context.strokeStyle = rgba(color, alpha);
    return this;
  }

  fillStyle(color: number, alpha: number) {
    this.context.fillStyle = rgba(color, alpha);
    return this;
  }

  strokePoints(points: readonly Point[], close = false) {
    const ctx = this.context;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    if (close) ctx.closePath();
    ctx.stroke();
    return this;
  }

  lineBetween(x: number, y: number, toX: number, toY: number) {
    return this.strokePoints([{ x, y }, { x: toX, y: toY }]);
  }

  strokeRect(x: number, y: number, width: number, height: number) {
    this.context.strokeRect(x, y, width, height);
    return this;
  }

  strokeRoundedRect(x: number, y: number, width: number, height: number, radius: number) {
    this.context.beginPath();
    this.context.roundRect(x, y, width, height, radius);
    this.context.stroke();
    return this;
  }

  fillRoundedRect(x: number, y: number, width: number, height: number, radius: number) {
    this.context.beginPath();
    this.context.roundRect(x, y, width, height, radius);
    this.context.fill();
    return this;
  }

  strokeEllipse(x: number, y: number, width: number, height: number) {
    this.context.beginPath();
    this.context.ellipse(x, y, width / 2, height / 2, 0, 0, Math.PI * 2);
    this.context.stroke();
    return this;
  }

  strokeCircle(x: number, y: number, radius: number) {
    return this.strokeEllipse(x, y, radius * 2, radius * 2);
  }
}

function notebookCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width + NOTEBOOK_MARGIN * 2;
  canvas.height = height + NOTEBOOK_MARGIN * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(NOTEBOOK_MARGIN, NOTEBOOK_MARGIN);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

function roadsPath(paths: readonly (readonly Point[])[]) {
  const outline = new Path2D();
  for (const [start, ...rest] of paths) {
    outline.moveTo(start.x, start.y);
    for (const point of rest) outline.lineTo(point.x, point.y);
  }
  return outline;
}

function drawDirection(ink: NotebookInk, paths: readonly (readonly Point[])[]) {
  const arrows: Point[] = [];
  ink.lineStyle(1.85, 0x8e3e40, .37);
  for (const points of paths) {
    let next = 95;
    for (const [index, start] of points.slice(0, -1).entries()) {
      const end = points[index + 1];
      const length = Math.hypot(end.x - start.x, end.y - start.y);
      if (!length) continue;
      const dx = (end.x - start.x) / length;
      const dy = (end.y - start.y) / length;
      while (next < length) {
        const point = { x: start.x + dx * next, y: start.y + dy * next };
        if (next > 13 && length - next > 13 && !arrows.some(({ x, y }) => Math.hypot(x - point.x, y - point.y) < 95)) {
          arrows.push(point);
          const { x, y } = point;
          ink.strokePoints([{ x: x - 5 * dx + 5 * dy, y: y - 5 * dy - 5 * dx },
            { x: x + 5 * dx, y: y + 5 * dy }, { x: x - 5 * dx - 5 * dy, y: y - 5 * dy + 5 * dx }]);
        }
        next += 218;
      }
      next -= length;
    }
  }
}

function clearPlacementInk(ctx: CanvasRenderingContext2D, positions: readonly Point[], radius: number) {
  ctx.fillStyle = '#000';
  ctx.beginPath();
  for (const { x, y } of positions) {
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
  ctx.fill();
}

export function drawNotebook(map: BattleMap, mapName: string): HTMLCanvasElement {
  const width = map.width ?? MAP_WIDTH;
  const height = map.height ?? MAP_HEIGHT;
  const { canvas, ctx } = notebookCanvas(width, height);
  const ink = new NotebookInk(ctx);
  const paths = mapPaths(map);
  const roads = roadsPath(paths);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  drawLandmarks(ink, map, mapName);
  // Decorations are ink on the paper. Clear the road and each placement site before laying down the lanes.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = ROAD_WIDTH + 12;
  ctx.stroke(roads);
  clearPlacementInk(ctx, map.positions, PLACEMENT_CLEARANCE);
  ctx.restore();

  // Stroke all lanes together to get one silhouette, then erase its interior.
  // This clips the outline at joins, including partial overlaps between different segments.
  const border = notebookCanvas(width, height);
  border.ctx.strokeStyle = rgba(graphite, .67);
  border.ctx.lineWidth = ROAD_WIDTH + 2.6;
  border.ctx.stroke(roads);
  border.ctx.globalCompositeOperation = 'destination-out';
  border.ctx.strokeStyle = '#000';
  border.ctx.lineWidth = ROAD_WIDTH;
  border.ctx.stroke(roads);
  clearPlacementInk(border.ctx, map.positions, 16);
  ctx.strokeStyle = rgba(0xe1dfd5, .61);
  ctx.lineWidth = ROAD_WIDTH;
  ctx.stroke(roads);
  ctx.drawImage(border.canvas, -NOTEBOOK_MARGIN, -NOTEBOOK_MARGIN);

  drawDirection(ink, paths);
  const exit = map.path.at(-1)!;
  ink.lineStyle(1.4, blue, .47);
  for (let index = 0; index < 10; index++) {
    const y = exit.y - 24 + index * 5;
    ink.lineBetween(width - 35, y, width - 27, y + 6);
  }
  return canvas;
}

function drawLandmarks(canvas: NotebookInk, battlefield: BattleMap, map: string) {
  if (battlefield.detail) drawEventLandmarks(canvas, battlefield.detail);
  else switch (map) {
    case 'libraryReturn':
      drawShelves(canvas, 41, 37, 5);
      drawShelves(canvas, 231, 305, 2);
      drawShelves(canvas, 412, 349, 3);
      drawShelves(canvas, 617, 76, 3);
      break;
    case 'gymStorage':
      drawLockers(canvas, 224, 203, 3);
      drawLockers(canvas, 561, 65, 4);
      for (const [x, y] of [[272, 285], [299, 284], [324, 291]]) {
        canvas.lineStyle(1.1, 0xa15a39, .62).strokeCircle(x, y, 9).lineBetween(x - 7, y + 4, x + 7, y - 5);
      }
      break;
    case 'nightStudyRoom':
      drawDesks(canvas, [[111, 56], [279, 57], [376, 97], [703, 45], [802, 61], [808, 163], [750, 212], [462, 416], [220, 455]]);
      break;
    case 'corridor':
      drawLockers(canvas, 490, 27, 9);
      drawLockers(canvas, 43, 453, 7);
      break;
    case 'library':
      drawShelves(canvas, 505, 35, 7);
      drawShelves(canvas, 58, 474, 8);
      break;
    case 'canteen':
      drawDesks(canvas, [[350, 62], [510, 64], [670, 63], [828, 62], [98, 468], [232, 471], [496, 475]], true);
      break;
    case 'lab':
      for (const [x, y] of [[70, 64], [502, 63], [736, 65], [95, 439]]) {
        canvas.lineStyle(1.1, blue, 0.43).strokeRect(x, y, 92, 29);
        canvas.strokePoints([
          { x: x + 16, y: y + 6 }, { x: x + 25, y: y + 6 }, { x: x + 24, y: y + 12 },
          { x: x + 31, y: y + 23 }, { x: x + 11, y: y + 23 }, { x: x + 17, y: y + 12 },
        ], true);
        canvas.lineBetween(x + 14, y + 19, x + 28, y + 19);
        canvas.strokeCircle(x + 65, y + 15, 8);
      }
      break;
    case 'examHall':
      drawDesks(canvas, [[100, 59], [195, 60], [290, 61], [397, 59], [530, 56], [627, 58],
        [885, 170], [892, 235], [101, 454], [207, 473], [882, 477]]);
      break;
    case 'computerLab':
      canvas.lineStyle(1.2, blue, 0.42);
      for (const [x, y] of [[46, 61], [194, 389], [504, 54], [703, 461], [891, 50]]) {
        canvas.strokeRect(x, y, 74, 33).strokeRect(x + 7, y + 5, 60, 20);
        canvas.lineBetween(x + 37, y + 33, x + 37, y + 43).lineBetween(x + 23, y + 43, x + 51, y + 43);
        canvas.strokeRect(x + 8, y + 49, 48, 12);
        for (let key = 0; key < 6; key++) canvas.lineBetween(x + 12 + 7 * key, y + 53, x + 12 + 7 * key, y + 57);
      }
      break;
    case 'faculty':
      drawLockers(canvas, 453, 43, 6);
      drawDesks(canvas, [[85, 174], [199, 84], [465, 470], [654, 83], [746, 97], [917, 440]]);
      break;
    case 'field':
      canvas.lineStyle(1.3, 0x526c63, 0.36);
      for (let lane = 0; lane < 3; lane++) {
        canvas.strokeRoundedRect(379 + lane * 8, 183 + lane * 8, 254 - lane * 16, 185 - lane * 16, 42);
      }
      canvas.strokeRect(434, 226, 144, 99).strokeCircle(506, 275, 17);
      canvas.lineBetween(506, 226, 506, 325);
      canvas.strokeRect(434, 256, 15, 38).strokeRect(563, 256, 15, 38);
      break;
    case 'school':
      canvas.lineStyle(1.25, blue, 0.4);
      for (const [x, y, width, height] of [[180, 192, 108, 72], [408, 57, 155, 80], [574, 302, 132, 95], [785, 80, 152, 59]]) {
        canvas.strokeRect(x, y, width, height);
        canvas.lineBetween(x + 9, y + 22, x + width - 9, y + 22);
        for (let rooms = 1; rooms <= 3; rooms++) {
          const wall = x + width * rooms / 4;
          canvas.lineBetween(wall, y + 22, wall, y + height);
        }
      }
      break;
    case 'broadcastRoom':
      canvas.lineStyle(1.3, blue, 0.42).strokeRoundedRect(49, 46, 154, 71, 8);
      for (let channel = 0; channel < 6; channel++) {
        const x = 68 + channel * 23;
        const y = 72 + channel % 3 * 8;
        canvas.lineBetween(x, 62, x, 100).strokeRect(x - 5, y, 10, 5);
      }
      for (const [x, y] of [[715, 394], [912, 70]]) {
        canvas.strokeRoundedRect(x, y, 45, 69, 4).strokeCircle(x + 22, y + 20, 9).strokeCircle(x + 22, y + 49, 13);
      }
      break;
    case 'auditorium':
      canvas.lineStyle(1.35, blue, 0.45).strokeRoundedRect(720, 49, 213, 93, 11);
      canvas.strokeRoundedRect(731, 59, 191, 68, 6).lineBetween(736, 83, 916, 83);
      for (let pleat = 0; pleat < 4; pleat++) {
        canvas.lineBetween(739 + pleat * 11, 63, 735 + pleat * 6, 122);
        canvas.lineBetween(913 - pleat * 11, 63, 918 - pleat * 6, 122);
      }
      for (const [left, top] of [[34, 317], [737, 536]]) {
        for (let row = 0; row < 2; row++) {
          for (let seat = 0; seat < 4; seat++) canvas.strokeRoundedRect(left + seat * 29, top + row * 26, 21, 18, 4);
        }
      }
      break;
    case 'makerRoom':
      canvas.lineStyle(1.35, blue, 0.43);
      for (const [x, y] of [[334, 49], [788, 67], [995, 489]]) {
        canvas.strokeRoundedRect(x, y, 138, 57, 6).lineBetween(x + 6, y + 46, x + 132, y + 46);
        canvas.strokeRect(x + 12, y + 13, 32, 22).strokeRect(x + 21, y + 8, 14, 10);
        canvas.strokePoints([{ x: x + 69, y: y + 33 }, { x: x + 85, y: y + 14 }, { x: x + 99, y: y + 33 }], true);
        canvas.strokeCircle(x + 119, y + 23, 8).strokeCircle(x + 119, y + 23, 3);
      }
      drawDesks(canvas, [[81, 484]], true);
      break;
    case 'rooftopGarden':
      canvas.lineStyle(1.3, graphite, 0.27).lineBetween(46, 35, 496, 35).lineBetween(672, 35, 1175, 35);
      for (const [x, y] of [[282, 82], [809, 92], [514, 516], [990, 529]]) {
        canvas.lineStyle(1.3, 0x587468, 0.47).strokeRoundedRect(x, y, 126, 58, 5);
        canvas.strokeRoundedRect(x + 5, y + 5, 116, 45, 3);
        for (let plant = 0; plant < 3; plant++) {
          const center = x + 26 + plant * 37;
          canvas.lineBetween(center, y + 38, center, y + 21);
          canvas.strokeEllipse(center - 6, y + 23, 12, 6).strokeEllipse(center + 6, y + 18, 12, 6);
        }
      }
      break;
    default:
      drawDesks(canvas);
  }

}

function drawEventLandmarks(canvas: NotebookInk, detail: NonNullable<BattleMap['detail']>) {
  const outline = (x: number, y: number, width: number, height: number) => {
    canvas.fillStyle(0xeadbc1, .44).fillRoundedRect(x, y, width, height, 5);
    canvas.lineStyle(1.4, graphite, .58).strokeRoundedRect(x, y, width, height, 5);
    for (let mark = 7; mark < width - 4; mark += 9) {
      canvas.lineStyle(1, graphite, .27).lineBetween(x + mark, y + height - 1, x + mark + 5, y + height - 7);
    }
  };
  if (detail === 'relay') {
    canvas.lineStyle(1.8, 0x8d4742, .48);
    for (const y of [119, 385]) {
      for (let mark = -22; mark <= 22; mark += 9) canvas.lineBetween(66, y + mark, 78, y + mark);
    }
    outline(326, 32, 130, 35);
    for (const x of [348, 380, 411, 436]) canvas.lineBetween(x, 34, x, 64);
  } else if (detail === 'presentation') {
    outline(240, 17, 154, 36);
    canvas.lineStyle(1.6, 0x835149, .6).strokeCircle(316, 31, 8).lineBetween(316, 38, 310, 49);
    drawShelves(canvas, 54, 33, 3);
  } else if (detail === 'museum') {
    outline(475, 30, 106, 40);
    outline(680, 401, 136, 43);
    canvas.lineStyle(1.5, 0x81594d, .48).strokeEllipse(436, 386, 80, 34).strokeEllipse(436, 386, 56, 24);
  } else if (detail === 'rest-stop') {
    drawDesks(canvas, [[104, 56], [329, 389], [481, 61], [642, 92]]);
    outline(625, 58, 117, 35);
  } else if (detail === 'lodging') {
    for (const x of [166, 227, 286]) {
      outline(x, 18, 42, 38);
      outline(x + 4, 22, 15, 12);
    }
    drawLockers(canvas, 689, 68, 3);
  } else {
    outline(632, 28, 141, 53);
    for (let x = 643; x < 762; x += 27) outline(x, 34, 20, 22);
    canvas.lineStyle(2, graphite, .6).strokeCircle(660, 80, 8).strokeCircle(742, 80, 8);
  }
}

function drawLockers(canvas: NotebookInk, left: number, top: number, count: number) {
  const width = count * 48;
  canvas.lineStyle(1.15, blue, 0.45).strokePoints([
    { x: left, y: top + 1 }, { x: left + width, y: top },
    { x: left + width + 1, y: top + 39 }, { x: left - 1, y: top + 40 },
  ], true);
  for (let index = 0; index < count; index++) {
    const x = left + index * 48;
    canvas.lineStyle(0.9, blue, 0.34).lineBetween(x + 2, top + 2, x + 1, top + 38);
    canvas.strokeRect(x + 10, top + 9, 27, 23);
    canvas.lineBetween(x + 30, top + 18, x + 30, top + 23);
    canvas.lineBetween(x + 14, top + 13, x + 23, top + 13);
    canvas.lineBetween(x + 14, top + 16, x + 23, top + 16);
  }
}

function drawShelves(canvas: NotebookInk, left: number, top: number, bays: number) {
  canvas.lineStyle(1.1, blue, 0.46).strokeRect(left, top, 46 * bays, 33);
  for (let bay = 0; bay < bays; bay++) {
    const x = left + bay * 46;
    canvas.lineBetween(x + 2, top, x + 2, top + 33);
    for (let book = 0; book < 4; book++) {
      const offset = 7 + book * 8;
      canvas.strokeRect(x + offset, top + 5 + book % 2 * 4, 6, 24 - book % 2 * 4);
    }
  }
}

function drawDesks(canvas: NotebookInk, desks = [
  [109, 49], [236, 51], [389, 65], [493, 63], [864, 63], [929, 66],
  [381, 159], [110, 390], [193, 466], [296, 491], [586, 454], [680, 459],
  [923, 280], [918, 332],
], trays = false) {
  const halfWidth = trays ? 40 : 26;
  for (const [x, y] of desks) {
    canvas.lineStyle(1.04, 0x3c4762, 0.46);
    canvas.strokePoints([{ x: x - halfWidth, y: y - 11 }, { x: x + halfWidth - 1, y: y - 12 },
      { x: x + halfWidth, y: y + 11 }, { x: x - halfWidth + 1, y: y + 10 }], true);
    if (trays) {
      canvas.strokeRect(x - 26, y - 7, 18, 13).strokeRect(x + 9, y - 7, 18, 13);
    }
    canvas.strokePoints([{ x: x - 11, y: y + 14 }, { x: x - 10, y: y + 26 },
      { x: x + 11, y: y + 27 }, { x: x + 12, y: y + 14 }], true);
    canvas.lineBetween(x - 19, y + 7, x + 19, y + 6);
    canvas.lineBetween(x + 11, y - 7, x + 17, y - 7);
  }
  canvas.lineStyle(1.4, blue, 0.49).strokePoints([
    { x: 31, y: 497 }, { x: 31, y: 472 }, { x: 62, y: 472 }, { x: 61, y: 498 }, { x: 33, y: 497 },
    { x: 45, y: 476 }, { x: 53, y: 483 }, { x: 46, y: 491 },
  ]);
}
