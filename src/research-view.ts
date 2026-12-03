import {
  affectedSlots, CARD_IDS, CARD_TYPES, cardEffect, cardName, combinedProbability, copyCount, DRAW_PRICE, isCardRank,
  RARITIES, usedSlots, type ResearchCard, type ResearchDeck,
} from './game/research-cards';
import { availableCredits, RESEARCH, RESEARCH_IDS } from './game/research';
import type { Save } from './save';
import { coin, icon, iconButton } from './ui';

function odds() {
  const columns = RARITIES.map(({ rank, name, weight }) => `<th scope="col">${name} +${rank}<br>${weight}%</th>`).join('');
  const rows = CARD_IDS.map((type) => {
    const { name, weight } = CARD_TYPES[type];
    const odds = RARITIES.map((rarity) => `<td>${combinedProbability(type, rarity)}</td>`).join('');
    return `<tr><th scope="row">${name} <span>${weight}%</span></th>${odds}</tr>`;
  }).join('');
  return `<details class="lab-details" id="lab-odds"><summary>뽑기 확률</summary>
    <p>열은 희귀도, 행은 희귀도와 별개로 뽑는 종류의 확률입니다. 표 안은 두 확률을 곱한 최종 확률입니다.</p>
    <table class="lab-odds"><thead><tr><th scope="col">종류별 확률</th>${columns}</tr></thead><tbody>${rows}</tbody></table>
    <p>뽑기에서 나오는 카드는 +3까지입니다. 더 높은 단계는 합성으로 얻을 수 있습니다.</p></details>`;
}

function legacyProgress(save: Save) {
  const credits = availableCredits(save.stars, save.research);
  const entries = RESEARCH_IDS.filter((id) => save.research[id]).map((id) =>
    `<li>${RESEARCH[id].name} · ${save.research[id]}단계</li>`).join('');
  return `<details class="lab-details" id="lab-legacy"><summary>이전 연구 기록 · ${credits}학점</summary>
    <p>획득한 별과 학점, 기존 연구 단계와 전직 해금을 보존합니다. 이전 연구 단계는 기록으로 남고, 전투 효과는 장착 카드에서 적용됩니다.</p>
    ${entries ? `<ul>${entries}</ul>` : '<p>완료한 이전 연구가 없습니다.</p>'}</details>`;
}

function collectionCard(deck: ResearchDeck, card: ResearchCard, selected: number) {
  const { type, rank } = card;
  const { icon: art } = CARD_TYPES[type];
  const title = cardName(card);
  const count = copyCount(deck, card);
  const equipped = usedSlots(deck, card);
  const slots = affectedSlots(deck, card);
  const canMerge = count >= 2 && isCardRank(rank + 1);
  const alreadyEquipped = equipped.includes(selected);
  const canEquip = !alreadyEquipped && count > equipped.length;
  const slotAction = deck.slots[selected] ? '교체' : '장착';
  const summary = slots.length
    ? `합성하면 ${slots[0] + 1}번 슬롯이 +${rank + 1}로 바뀝니다.${slots.length > 1 ? ` ${slots[1] + 1}번 슬롯은 비워집니다.` : ''}`
    : `두 장을 +${rank + 1} 한 장으로 합칩니다.`;
  const data = `data-card-type="${type}" data-card-rank="${rank}"`;
  return `<article class="lab-card" data-rank="${Math.min(rank, 4)}" ${data}>
    <div class="lab-card-heading">${icon(art)}<h3 id="lab-card-${type}-${rank}" tabindex="-1">${title}</h3>
    <span>${count}장${equipped.length ? ` · 장착 ${equipped.length}장` : ''}</span></div>
    <p>${cardEffect(card)}</p>
    <div class="lab-card-actions">
      <button type="button" class="button" data-action="card-equip" ${data}
        aria-label="${title} ${selected + 1}번 슬롯 ${slotAction}"${canEquip ? '' : ' disabled'}>
        ${alreadyEquipped ? '장착 중' : `${selected + 1}번 슬롯 ${slotAction}`}</button>
      ${canMerge ? `<button type="button" class="button" data-action="card-merge" ${data}
        aria-label="${title} 두 장 합성" aria-describedby="lab-merge-${type}-${rank}">합성</button>` : ''}
    </div>
    ${canMerge ? `<p class="lab-merge-note" id="lab-merge-${type}-${rank}">${summary}</p>` : ''}
  </article>`;
}

export function researchPage(save: Save, selected: number, lastDraw: ResearchCard | null) {
  const deck = save.deck;
  const slots = deck.slots.map((card, index) => `<div class="lab-slot${selected === index ? ' is-active' : ''}">
    <button type="button" class="lab-slot-target" data-action="card-slot" data-card-slot="${index}" aria-pressed="${selected === index}"
      aria-label="${index + 1}번 슬롯 · ${card ? cardName(card) : '비어 있음'}">
      ${card ? icon(CARD_TYPES[card.type].icon) : icon('place')}
      <span><small>${index + 1}번 슬롯</small><strong>${card ? cardName(card) : '비어 있음'}</strong></span>
    </button>
    ${card ? iconButton('card-remove', 'close', `${index + 1}번 슬롯 장착 해제`, 'lab-slot-remove', `data-card-slot="${index}"`) : ''}
  </div>`).join('');
  const inventory = CARD_IDS.flatMap((type) => Object.keys(deck.inventory[type] ?? {}).map(Number).sort((a, b) => a - b)
    .map((rank) => collectionCard(deck, { type, rank }, selected))).join('');
  const canDraw = save.coins >= DRAW_PRICE;
  const rarity = lastDraw && RARITIES.find(({ rank }) => rank === lastDraw.rank);
  return `<main class="page research-page">
    <div class="page-top">${iconButton('home', 'map', '챕터 지도로 돌아가기', 'back-button')}
      <div class="research-title">${icon('lab')}<h1 data-screen-title tabindex="-1">연구실</h1></div>
      <span class="wallet" title="상점 골드">${coin()}<span>상점 골드</span><strong id="lab-gold">${save.coins.toLocaleString('ko-KR')}</strong></span>
    </div>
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
    <section class="lab-sockets" aria-labelledby="lab-sockets-title">
      <h2 id="lab-sockets-title">장착 슬롯 <small>${deck.slots.filter(Boolean).length} / 3</small></h2>
      <p>슬롯을 고른 뒤 보유함에서 장착합니다. 장착 효과는 새 전투를 시작할 때 적용됩니다.</p>
      <div class="lab-slots">${slots}</div>
    </section>
    <section class="lab-collection" aria-labelledby="lab-collection-title">
      <h2 id="lab-collection-title">카드 보유함</h2>
      ${inventory ? `<div class="lab-grid">${inventory}</div>` : '<p>보유한 카드가 없습니다.</p>'}
    </section>
    <div class="lab-reference">${odds()}${legacyProgress(save)}</div>
  </main>`;
}
