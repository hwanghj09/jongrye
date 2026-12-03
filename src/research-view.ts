import {
  availableCopies, CARD_TYPES, cardEffect, cardName, DRAW_PRICE, isCardRank,
  RARITIES, type ResearchCard, type ResearchDeck,
} from './game/research-cards';
import { cardTilt, type CardCopy } from './research-desk';
import type { Save } from './save';
import { coin, icon, iconButton } from './ui';

function looseCard(deck: ResearchDeck, card: CardCopy, number: number) {
  const { type, rank, id } = card;
  const title = cardName(card);
  const tilt = cardTilt(id);
  const canMerge = availableCopies(deck, card) >= 2 && isCardRank(rank + 1);
  return `<button type="button" class="lab-card" data-action="card-open" data-card-type="${type}" data-card-rank="${rank}"
      data-lab-copy="${id}" data-rank="${Math.min(rank, 4)}" data-tilt="${tilt}"
      style="--card-tilt:${tilt}deg" aria-label="${title}, 미장착 카드 ${number}" aria-describedby="lab-gestures"
      aria-keyshortcuts="${canMerge ? 'M ' : ''}ArrowUp ArrowDown ArrowLeft ArrowRight"${canMerge ? ' data-fuse' : ''}>
      <span class="lab-rank">+${rank}</span><i class="lab-grab" aria-hidden="true"></i>
      ${icon(CARD_TYPES[type].icon, 'lab-face-art')}<span class="lab-face-name">${CARD_TYPES[type].name}</span>
    </button>`;
}

export function researchCardDetails(card: ResearchCard, available: number) {
  return `<div class="lab-card-detail" data-rank="${Math.min(card.rank, 4)}">
    ${icon(CARD_TYPES[card.type].icon)}<p>${cardEffect(card)}</p>
    <small>미장착 ${available}장</small>
  </div>
  <div class="panel-actions"><button type="button" class="button primary" data-action="card-equip">장착</button></div>`;
}

export function researchReplacement(card: ResearchCard, deck: ResearchDeck) {
  return `<p class="panel-note">${cardName(card)}을 장착할 슬롯을 선택하세요. 교체한 카드는 보유함으로 돌아갑니다.</p>
    <div class="lab-replacements">${deck.slots.map((equipped, index) =>
      `<button type="button" class="button" data-action="card-equip" data-card-slot="${index}">
        ${equipped ? icon(CARD_TYPES[equipped.type].icon) : icon('place')}
        ${index + 1}번 · ${equipped ? cardName(equipped) : '비어 있음'}
      </button>`).join('')}</div>`;
}

export function researchPage(save: Save, lastDraw: ResearchCard | null, cards: readonly CardCopy[], total: number) {
  const deck = save.deck;
  const slots = deck.slots.map((card, index) => `<li class="lab-slot" data-card-slot="${index}"${card ? ' data-equipped' : ''}>
    <div class="lab-slot-token">
      ${icon(card ? CARD_TYPES[card.type].icon : 'place')}
      <small>${index + 1}번 슬롯</small><strong>${card ? cardName(card) : '비어 있음'}</strong>
    </div>
    ${card ? iconButton('card-remove', 'close', `${index + 1}번 슬롯 ${cardName(card)} 장착 해제`, 'lab-slot-remove', `data-card-slot="${index}"`) : ''}
  </li>`).join('');
  const inventory = cards.map((card, index) => looseCard(deck, card, index + 1)).join('');
  const canDraw = save.coins >= DRAW_PRICE;
  const rarity = lastDraw && RARITIES.find(({ rank }) => rank === lastDraw.rank);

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
      <div class="lab-draw-text"><h2 id="lab-draw-title">연구 카드 뽑기</h2>
        <p>챕터에서 얻은 상점 골드로 카드 한 장을 보유함에 받습니다.</p>
        <button type="button" class="button primary" data-action="card-draw" aria-label="뽑기 · 상점 골드 ${DRAW_PRICE}"
          ${canDraw ? '' : 'disabled aria-describedby="lab-funds"'}>뽑기 ${coin()} <strong>${DRAW_PRICE}</strong></button>
        ${canDraw ? '' : `<small id="lab-funds">상점 골드 ${DRAW_PRICE - save.coins} 부족</small>`}
      </div>
      ${lastDraw && rarity ? `<div class="lab-draw-result" id="lab-draw-result" tabindex="-1" data-rank="${lastDraw.rank}">
        ${icon(CARD_TYPES[lastDraw.type].icon)}<div><small>최근 뽑기 · ${rarity.name}</small><strong>${cardName(lastDraw)}</strong><p>${cardEffect(lastDraw)}</p></div>
      </div>` : ''}
    </section>
    <section class="lab-collection" aria-labelledby="lab-collection-title">
      <h2 id="lab-collection-title">카드 보유함 <small>${total.toLocaleString('ko-KR')}장</small></h2>
      <p class="lab-guide">카드를 끌어서 옮기고, 종류와 단계가 같은 카드 위에 놓아 합성하세요. 터치는 카드 모서리의 점을 잡아 끌 수 있습니다.</p>
      <p class="lab-guide" id="lab-gestures">키보드 방향키로 카드를 옮깁니다. M으로 카드를 들고 같은 카드에서 Enter를 눌러 합성합니다.</p>
      <p class="lab-guide">장착 효과는 다음 전투부터 적용됩니다.</p>
      <div class="lab-desk"${inventory ? '' : ' data-empty'}>${inventory || '<p>보유한 카드가 없습니다.</p>'}</div>
      ${cards.length < total ? '<button type="button" class="button lab-more" data-action="card-expand">카드 더 펼치기</button>' : ''}
    </section>
  </main>`;
}
