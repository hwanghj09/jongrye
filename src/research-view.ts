import {
  availableCopies, CARD_TYPES, cardEffect, cardName, DRAW_PRICE, isCardRank,
  type ResearchCard, type ResearchDeck,
} from './game/research-cards';
import { cardTilt, type CardCopy } from './research-desk';
import type { Save } from './save';
import { coin, icon, iconButton } from './ui';

function cardFace({ type, rank }: ResearchCard) {
  return `<span class="lab-rank">+${rank}</span>${icon(CARD_TYPES[type].icon, 'lab-face-art')}
    <span class="lab-face-name">${CARD_TYPES[type].name}</span>`;
}

function looseCard(deck: ResearchDeck, card: CardCopy, number: number) {
  const { type, rank, id } = card;
  const title = cardName(card);
  const tilt = cardTilt(id);
  const canMerge = availableCopies(deck, card) >= 2 && isCardRank(rank + 1);
  return `<button type="button" class="lab-card" data-action="card-open" data-card-type="${type}" data-card-rank="${rank}"
      data-lab-copy="${id}" data-rank="${Math.min(rank, 4)}" data-tilt="${tilt}"
      style="--card-tilt:${tilt}deg" aria-label="${title}, 미장착 카드 ${number}"
      aria-keyshortcuts="M ArrowUp ArrowDown ArrowLeft ArrowRight"${canMerge ? ' data-fuse' : ''}>
      ${cardFace(card)}<i class="lab-grab" aria-hidden="true"></i>
    </button>`;
}

function researchSlot(card: ResearchCard | null, index: number) {
  const label = card ? cardName(card) : '비어 있음';
  return `<li class="lab-slot" data-lab-slot="${index}"${card ? ' data-equipped' : ''}>
    <div class="lab-slot-target" role="group" tabindex="0" aria-label="${index + 1}번 장착 슬롯, ${label}" aria-keyshortcuts="Enter Space">
      ${card ? `<div class="lab-card lab-slot-card" data-card-type="${card.type}" data-card-rank="${card.rank}"
        data-rank="${Math.min(card.rank, 4)}" aria-hidden="true">${cardFace(card)}</div>`
        : `<div class="lab-slot-empty" aria-hidden="true">${icon('place')}<span>비어 있음</span></div>`}
    </div>
    <div class="lab-slot-tools"><small aria-hidden="true">${index + 1}번</small>
      ${card ? iconButton('card-remove', 'close', `${index + 1}번 슬롯 ${label} 장착 해제`, 'lab-slot-remove', `data-card-slot="${index}"`) : ''}
    </div>
  </li>`;
}

export function researchCardDetails(card: ResearchCard, available: number) {
  return `<div class="lab-card-detail" data-rank="${Math.min(card.rank, 4)}">
    ${icon(CARD_TYPES[card.type].icon)}<p>${cardEffect(card)}</p>
    <small>미장착 ${available}장</small>
  </div>`;
}

export function researchPage(save: Save, cards: readonly CardCopy[], total: number) {
  const deck = save.deck;
  const slots = deck.slots.map(researchSlot).join('');
  const inventory = cards.map((card, index) => looseCard(deck, card, index + 1)).join('');
  const canDraw = save.coins >= DRAW_PRICE;

  return `<main class="page research-page">
    <div class="page-top">${iconButton('home', 'map', '챕터 지도로 돌아가기', 'back-button')}
      <div class="research-title">${icon('lab')}<h1 data-screen-title tabindex="-1">연구실</h1></div>
      <span class="wallet" title="상점 골드">${coin()}<span>상점 골드</span><strong id="lab-gold">${save.coins.toLocaleString('ko-KR')}</strong></span>
    </div>
    <section class="lab-sockets" aria-labelledby="lab-sockets-title">
      <h2 id="lab-sockets-title" tabindex="-1">장착 슬롯 <small>${deck.slots.filter(Boolean).length} / ${deck.slots.length}</small></h2>
      <ol class="lab-slots">${slots}</ol>
    </section>
    <section class="lab-draw" aria-labelledby="lab-draw-title">
      ${icon('lab', 'lab-draw-art')}
      <div class="lab-draw-text"><h2 id="lab-draw-title" tabindex="-1">연구 카드 뽑기</h2>
        <p>챕터에서 얻은 상점 골드로 카드 한 장을 보유함에 받습니다.</p>
        <button type="button" class="button primary" data-action="card-draw" aria-label="뽑기 · 상점 골드 ${DRAW_PRICE}"
          ${canDraw ? '' : 'disabled aria-describedby="lab-funds"'}>뽑기 ${coin()} <strong>${DRAW_PRICE}</strong></button>
        ${canDraw ? '' : `<small id="lab-funds">상점 골드 ${DRAW_PRICE - save.coins} 부족</small>`}
      </div>
    </section>
    <section class="lab-collection" aria-labelledby="lab-collection-title">
      <h2 id="lab-collection-title">카드 보유함 <small>${total.toLocaleString('ko-KR')}장</small></h2>
      <div class="lab-desk"${inventory ? '' : ' data-empty'}>${inventory || '<p>보유한 카드가 없습니다.</p>'}</div>
      ${cards.length < total ? '<button type="button" class="button lab-more" data-action="card-expand">카드 더 펼치기</button>' : ''}
    </section>
  </main>`;
}
