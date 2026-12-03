import { availableCopies, CARD_IDS, isCardRank, isCardType, type ResearchCard, type ResearchDeck } from './game/research-cards';

export type CardCopy = ResearchCard & { id: number };
type Position = { x: number; y: number };
type DeskCard = CardCopy & { positions: Partial<Record<number, Position>>; layer: number };
type DeskSize = { width: number; cardWidth: number; cardHeight: number; columns: number; pad: number; span: number };

const DESK_KEY = 'jongrye.research-desk.v1';
const DESK_BATCH = 120;
const STEP_Y = 1.15;

function texture(id: number, offset: number) {
  const n = Math.sin(id * 127.1 + offset * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function cardTilt(id: number) {
  return Math.round((texture(id, 1) - .5) * 26);
}

function key({ type, rank }: ResearchCard) {
  return `${type}:${rank}`;
}

function savedCards(): DeskCard[] {
  try {
    const cards = JSON.parse(sessionStorage.getItem(DESK_KEY) ?? '[]') as DeskCard[];
    if (!Array.isArray(cards)) return [];
    const ids = new Set<number>();
    return cards.filter((card) => {
      if (!card || !isCardType(card.type) || !isCardRank(card.rank) || !Number.isSafeInteger(card.id) || card.id <= 0
        || ids.has(card.id) || !card.positions || typeof card.positions !== 'object'
        || !Number.isSafeInteger(card.layer) || card.layer < 0) return false;
      ids.add(card.id);
      return true;
    });
  } catch {
    return [];
  }
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value));
}

export class ResearchDesk {
  private cards = savedCards();
  private nextId = this.cards.reduce((max, card) => Math.max(max, card.id), 0) + 1;
  private layer = this.cards.reduce((max, card) => Math.max(max, card.layer), 0);
  private limit = Math.max(DESK_BATCH, this.cards.length);
  private board?: HTMLElement;
  private observer?: ResizeObserver;
  private dimensions?: DeskSize;

  sync(deck: ResearchDeck) {
    const groups = CARD_IDS.flatMap((type) => Object.keys(deck.inventory[type] ?? {}).map((rank) => {
      const card = { type, rank: Number(rank) };
      return { card, count: availableCopies(deck, card) };
    })).filter(({ count }) => count > 0);
    const total = groups.reduce((sum, { count }) => sum + count, 0);
    const remaining = new Map(groups.map((group) => [key(group.card), group]));
    this.cards = this.cards.filter((copy) => {
      const group = remaining.get(key(copy));
      if (!group?.count) return false;
      group.count -= 1;
      return true;
    });
    // Interleave kinds and ranks when opening a deck, with every available copy represented separately.
    let pending = groups.filter(({ count }) => count > 0);
    while (pending.length && this.cards.length < this.limit) {
      for (const group of pending) {
        if (this.cards.length >= this.limit) break;
        this.add(group.card);
        group.count -= 1;
      }
      pending = pending.filter(({ count }) => count > 0);
    }
    return { cards: this.cards, total };
  }

  expand() {
    this.limit += DESK_BATCH;
  }

  has(copy: CardCopy) {
    return this.cards.some(({ id, type, rank }) => copy.id === id && copy.type === type && copy.rank === rank);
  }

  add(card: ResearchCard) {
    const copy = { ...card, id: this.nextId++, positions: {}, layer: 0 };
    this.cards.push(copy);
    this.limit = Math.max(this.limit, this.cards.length);
    return copy;
  }

  equip(source: CardCopy, returned: ResearchCard | null) {
    if (returned) {
      this.cards = this.cards.map((card) => card.id === source.id ? { ...card, ...returned, layer: ++this.layer } : card);
    } else {
      this.remove(source.id);
    }
  }

  fuse(source: CardCopy, target: CardCopy) {
    this.remove(source.id);
    this.cards = this.cards.map((card) => card.id === target.id ? { ...card, rank: card.rank + 1, layer: ++this.layer } : card);
    return { ...target, rank: target.rank + 1 };
  }

  reset() {
    this.cards = [];
    this.nextId = 1;
    this.layer = 0;
    this.limit = DESK_BATCH;
    this.remember();
  }

  mount(root: HTMLElement) {
    const board = root.querySelector<HTMLElement>('.lab-desk');
    if (!board) return;
    this.board = board;
    this.layout();
    this.observer = new ResizeObserver(() => this.layout());
    this.observer.observe(board);
  }

  unmount() {
    this.observer?.disconnect();
    this.observer = undefined;
    this.board = undefined;
    this.dimensions = undefined;
  }

  move(node: HTMLButtonElement, centerX: number, centerY: number) {
    const board = this.board;
    const dimensions = this.dimensions;
    const card = this.cards.find(({ id }) => id === Number(node.dataset.labCopy));
    if (!board || !dimensions || !card || !board.contains(node)) return;
    const { columns, pad, span, cardWidth, cardHeight } = dimensions;
    const rect = board.getBoundingClientRect();
    const x = clamp(centerX - rect.left - board.clientLeft - cardWidth / 2 - pad, span) / span;
    const y = clamp(centerY - rect.top - board.clientTop - cardHeight / 2 - pad, board.clientHeight - cardHeight - pad * 2) / cardHeight;
    card.positions[columns] = { x, y };
    card.layer = ++this.layer;
    this.place(node, card, { x, y }, dimensions);
    this.remember();
  }

  private remove(id: number) {
    this.cards = this.cards.filter((card) => card.id !== id);
  }

  private layout() {
    const board = this.board;
    if (!board) return;
    const nodes = [...board.querySelectorAll<HTMLButtonElement>('[data-lab-copy]')];
    const cardWidth = nodes[0]?.offsetWidth;
    if (!cardWidth) {
      this.remember();
      return;
    }
    const width = board.clientWidth;
    if (this.dimensions?.width === width && this.dimensions.cardWidth === cardWidth) return;
    const cardHeight = nodes[0].offsetHeight;
    const pad = Math.round(cardWidth * .16);
    const gap = Math.round(cardWidth * .14);
    const span = Math.max(1, width - pad * 2 - cardWidth);
    const columns = Math.max(1, Math.floor((width - pad * 2 + gap) / (cardWidth + gap)));
    const dimensions = { width, cardWidth, cardHeight, pad, span, columns };
    this.dimensions = dimensions;

    const occupied: Position[] = [];
    for (const card of this.cards) {
      const point = card.positions[columns];
      if (point && Number.isFinite(point.x) && point.x >= 0 && point.x <= 1 && Number.isFinite(point.y) && point.y >= 0) {
        occupied.push(point);
      } else {
        delete card.positions[columns];
      }
    }
    let cell = 0;
    const scattered = (id: number, index: number): Position => {
      const row = Math.floor(index / columns);
      const slot = index % columns;
      const column = slot % 2 === 0 ? slot / 2 : columns - 1 - Math.floor(slot / 2);
      const x = columns === 1 ? .5 : clamp(column + (texture(id, 2) - .5) * .4, columns - 1) / (columns - 1);
      const y = row * STEP_Y + texture(id, 3) * .46 + (column % 2) * .10;
      return { x, y };
    };
    let bottom = 0;
    this.cards.forEach((card, index) => {
      let point = card.positions[columns];
      while (!point) {
        const candidate = scattered(card.id, cell++);
        if (occupied.some(({ x, y }) => Math.abs(x - candidate.x) * span < cardWidth * .77 && Math.abs(y - candidate.y) < .85)) continue;
        point = candidate;
        card.positions[columns] = candidate;
        occupied.push(candidate);
      }
      bottom = Math.max(bottom, (point.y + 1.18) * cardHeight + pad * 2);
      this.place(nodes[index], card, point, dimensions);
    });
    board.style.height = `${Math.ceil(bottom)}px`;
    this.remember();
  }

  private place(node: HTMLElement, card: DeskCard, point: Position, { pad, span, cardHeight }: DeskSize) {
    node.style.setProperty('--card-x', `${pad + point.x * span}px`);
    node.style.setProperty('--card-y', `${pad + point.y * cardHeight}px`);
    node.style.setProperty('--card-layer', String(card.layer));
  }

  private remember() {
    try {
      // Desk positions are a local visual preference, separate from progress and backup data.
      sessionStorage.setItem(DESK_KEY, JSON.stringify(this.cards));
    } catch { /* The desk remains usable when the browser disables storage. */ }
  }
}
