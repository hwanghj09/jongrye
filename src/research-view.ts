import {
  availableCopies, CARD_IDS, CARD_TYPES, cardEffect, cardName, copyCount, DRAW_PRICE, isCardRank,
  RARITIES, type ResearchCard, type ResearchDeck,
} from './game/research-cards';
import type { Save } from './save';
import { coin, icon, iconButton } from './ui';

function inventoryStack(deck: ResearchDeck, card: ResearchCard) {
  const { type, rank } = card;
  const title = cardName(card);
  const available = availableCopies(deck, card);
  const equipped = copyCount(deck, card) - available;
  const canMerge = available >= 2 && isCardRank(rank + 1);
  // Cards of one kind and rank are interchangeable. Keep two visible copies so a stack can be dragged onto itself.
  const cards = Array.from({ length: Math.min(available, 2) }, (_, index) =>
    `<button type="button" class="lab-card" data-action="card-open" data-card-type="${type}" data-card-rank="${rank}"
        data-lab-copy="${type}-${rank}-${index}" data-copy-index="${index}" data-rank="${Math.min(rank, 4)}"
        aria-label="${title}, 미장착 카드 ${index + 1}"${canMerge ? ' data-fuse aria-keyshortcuts="M" aria-describedby="lab-gestures"' : ''}>
        ${icon(CARD_TYPES[type].icon)}<span>${title}</span>
        ${canMerge ? '<i class="lab-grab" aria-hidden="true"></i>' : ''}
      </button>`).join('');
  return `<article class="lab-stack" aria-labelledby="lab-stack-${type}-${rank}">
    <header><h3 id="lab-stack-${type}-${rank}">${title}</h3>
      <small>미장착 ${available}장${equipped ? ` · 장착 ${equipped}장` : ''}</small></header>
    ${cards ? `<div class="lab-copies">${cards}</div>` : ''}
  </article>`;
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

export function researchPage(save: Save, lastDraw: ResearchCard | null) {
  const deck = save.deck;
  const slots = deck.slots.map((card, index) => `<li class="lab-slot" data-card-slot="${index}"${card ? ' data-equipped' : ''}>
    <div class="lab-slot-token">
      ${icon(card ? CARD_TYPES[card.type].icon : 'place')}
      <small>${index + 1}번 슬롯</small><strong>${card ? cardName(card) : '비어 있음'}</strong>
    </div>
    ${card ? iconButton('card-remove', 'close', `${index + 1}번 슬롯 ${cardName(card)} 장착 해제`, 'lab-slot-remove', `data-card-slot="${index}"`) : ''}
  </li>`).join('');
  const inventory = CARD_IDS.flatMap((type) => Object.keys(deck.inventory[type] ?? {}).map(Number).sort((a, b) => a - b)
    .map((rank) => inventoryStack(deck, { type, rank }))).join('');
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
      <h2 id="lab-collection-title">카드 보유함</h2>
      <p class="lab-guide" id="lab-gestures">같은 카드 두 장을 겹쳐 합성하세요. 키보드는 카드에서 M을 누른 뒤 다른 카드에서 Enter를 누릅니다.</p>
      <p class="lab-guide">장착 카드는 해제한 뒤 합성할 수 있습니다. 장착 효과는 다음 전투부터 적용됩니다.</p>
      ${inventory ? `<div class="lab-grid">${inventory}</div>` : '<p>보유한 카드가 없습니다.</p>'}
    </section>
  </main>`;
}
