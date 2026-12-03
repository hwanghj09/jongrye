import {
  art, BASE_STUDENT_IDS, chapterOf, DAMAGE_LABELS, damageTypeOf, ENEMIES, ENEMY_IDS, enemyDefense, mapOfChapter, mapPaths, MAX_UNIT_LEVEL, promotionFor, SHOP_STUDENT_IDS, CHAPTERS,
  STUDENTS, studentTexture, studentUnlocked, type EnemyId, type StudentId,
} from './data';
import { BREAD_GUARDS, breadGuardStats, BROADCAST_RADIUS, deploymentPrice, LUNCH_MENU_IDS, LUNCH_MENUS, promotionUnlockRequirement, snackHeal, studentStats, VACATION_PLAN_IDS, VACATION_PLANS, type Battle } from './game/battle';
import { BRANCH_CHAPTERS, BRANCH_IDS, type BranchId } from './game/branches';
import { lunchChoiceText } from './game/lunch';
import { availableCredits, defenseStars, maxMorale, nextResearchCost, RESEARCH, requiredResearchChapter, type ResearchId } from './game/research';
import { SNACK_SKILL_IDS, SNACK_SKILLS } from './game/snack-skills';
import { keyLabel, SHORTCUTS, shortcutIds, type Options, type Save, type Shortcut, type Volume } from './save';

import { chapterArt, coin, icon, iconButton, type Icon } from './ui';

const back = () => iconButton('home', 'map', '챕터 지도로 돌아가기', 'back-button');

export function stageStars(count: number) {
  return `<span class="stage-stars" role="img" aria-label="별 ${count}개">
    ${Array.from({ length: 3 }, (_, index) => icon(index < count ? 'star' : 'star-outline')).join('')}</span>`;
}

function chapterStars(save: Save, chapter: number) {
  const record = save.chapterRecords[chapter];
  return record ? defenseStars(record.morale, record.maxMorale) : save.stars[chapter];
}

function branchNode(save: Save, id: BranchId, row: number) {
  const branch = BRANCH_CHAPTERS[id];
  const { record, battle } = save.branches[id] ?? {};
  const locked = save.cleared < branch.requiredClear;
  const status = locked ? '잠김' : battle ? '이어하기' : record ? '클리어 · 재도전' : '시작';
  const condition = `${branch.requiredClear}챕터 클리어 후 해금`;
  const stars = record ? defenseStars(record.morale, record.maxMorale) : 0;
  const left = branch.side === 'left';
  return `<button type="button" class="branch-cell" data-action="select-branch" data-branch="${id}" data-branch-from="${branch.requiredClear - 1}"
      data-state="${locked ? 'locked' : record ? 'cleared' : 'current'}"${locked ? ' aria-disabled="true"' : ''}${battle ? ' data-saved' : ''}
      style="--chapter-column: ${left ? 1 : 5}; --chapter-row: ${row}; --chapter-mobile-column: ${left ? 1 : 2}; --chapter-mobile-row: ${branch.requiredClear}"
      aria-label="선택 챕터 ${branch.title}, ${branch.hint}, ${condition}, ${status}, 별 ${stars}개">
    <span class="branch-label">선택 챕터</span>
    <strong class="branch-name">${branch.title}</strong>
    <span class="branch-hint">${branch.hint}</span>
    <span class="stage-condition">${condition}</span>
    <span class="stage-status">${status}</span>
    ${stageStars(stars)}
  </button>`;
}

export function chapterSelect(save: Save) {
  const chapters = CHAPTERS.map(({ title }, index) => {
    const state = index < save.cleared ? 'cleared' : index === save.cleared ? 'current' : 'locked';
    const resumed = save.resume?.chapter === index && Boolean(save.resume.battle);
    const status = resumed ? '이어하기' : state === 'cleared' ? '클리어 · 재도전' : state === 'locked' ? `${index}챕터 후 해금` : '시작';
    const stars = chapterStars(save, index);
    const row = Math.floor(index / 3);
    const column = row % 2 ? 4 - index % 3 : 2 + index % 3;
    const branch = BRANCH_IDS.find((id) => BRANCH_CHAPTERS[id].requiredClear === index + 1);
    const mobileColumn = branch ? (BRANCH_CHAPTERS[branch].side === 'left' ? 2 : 1) : '1 / -1';
    return `<button type="button" class="stage-cell" data-action="select-chapter" data-chapter="${index}"
      data-state="${state}"${state === 'locked' ? ' aria-disabled="true"' : ''}${resumed ? ' data-saved' : ''}${index === save.revealChapter ? ' data-reveal' : ''}
      style="--chapter-column: ${column}; --chapter-row: ${row + 1}; --chapter-mobile-column: ${mobileColumn}; --chapter-mobile-row: ${index + 1}"
      aria-label="${index + 1}챕터 ${title}, 별 ${stars}개, ${status}" title="${title}">
      <span class="stage-anchor"><span class="stage-marker">${chapterArt(index)}</span><span class="stage-number">${index + 1}</span></span>
      <span class="stage-name">${mapOfChapter(index).name}</span>
      <span class="stage-status">${status}</span>
      ${stageStars(stars)}
    </button>${branch ? branchNode(save, branch, row + 1) : ''}`;
  }).join('');
  return `<main class="stages-page">
    <section class="chapter-paper" aria-label="챕터 이동 경로">
      <div class="paper-binding" aria-hidden="true"></div>
      ${icon('compass', 'map-compass')}
      <header class="chapter-heading">
        <h1 data-screen-title tabindex="-1">챕터 지도</h1>
        <div class="chapter-legend"><span>메인 줄기</span><span>선택 챕터</span></div>
      </header>
      <div class="chapter-scroll">
        <div class="chapter-trail">
          <canvas class="chapter-trail-route" aria-hidden="true"></canvas>
          <div class="chapter-world">${chapters}</div>
        </div>
      </div>
    </section>
    <nav class="chapter-dock" aria-label="메인 메뉴">
      ${iconButton('shop', 'shop', '캐릭터 상점')}
      ${iconButton('student-codex', 'codex', '도감')}
      ${iconButton('research', 'lab', '연구실')}
      ${iconButton('settings', 'settings', '설정')}
    </nav>
  </main>`;
}

const researchSections = [
  { name: '기초 연구', projects: ['preparation', 'morale', 'placement', 'supply', 'recovery'] },
  { name: '심화 연구', projects: ['training', 'cooperation', 'resilience'] },
  { name: '전직 연구', projects: ['yawn', 'vendor'] },
] as const;

function researchCard(id: ResearchId, save: Save, credits: number) {
  const item = RESEARCH[id];
  const rank = save.research[id] ?? 0;
  const cost = nextResearchCost(id, save.research, save.unlocked);
  const chapter = requiredResearchChapter(id, save.cleared);
  const condition = chapter !== undefined ? `${chapter}챕터 클리어 후 가능` : cost !== undefined && cost > credits ? '학점 부족' : '';
  return `<article class="research-card" aria-labelledby="research-${id}">
      <div class="research-card-heading">
        ${icon(item.icon, 'feature-art')}
        <h3 id="research-${id}" tabindex="-1">${item.name}</h3>
        ${'unlock' in item ? '' : `<span aria-label="${item.costs.length}단계 중 ${rank}단계">${rank}/${item.costs.length}</span>`}
      </div>
      <p>${item.description}</p>
      <div class="research-actions">
        ${cost === undefined ? `<span class="research-complete">${icon('check')} 완료</span>` : `<button type="button" class="button" data-action="learn" data-research="${id}"
          aria-label="${item.name} 연구, 학점 ${cost}점"${condition ? ` aria-describedby="requirement-${id}" disabled` : ''}>연구 ${icon('credit')} <strong>${cost}</strong></button>
          ${condition ? `<span class="research-condition" id="requirement-${id}">${condition}</span>` : ''}`}
      </div>
    </article>`;
}

export function researchPage(save: Save) {
  const credits = availableCredits(save.stars, save.research);
  const sections = researchSections.map(({ name, projects }, index) => {
    return `<section class="research-section" aria-labelledby="research-section-${index}">
      <h2 id="research-section-${index}">${name}</h2>
      <div class="research-grid">${projects.map((id) => researchCard(id, save, credits)).join('')}</div>
    </section>`;
  }).join('');
  return `<main class="page research-page">
    <div class="page-top">${back()}
      <div class="research-title">${icon('lab')}<h1 data-screen-title tabindex="-1">연구실</h1></div>
      <span class="wallet" title="보유 학점">${icon('credit')}<span class="sr-only">보유 학점 </span><strong id="research-credits">${credits}</strong></span></div>
    <p class="research-note">메인 챕터 최고 별 1개마다 학점 1점을 받습니다. 전투 보너스는 새 판부터 적용됩니다.</p>
    ${sections}
  </main>`;
}

type Catalog = 'shop' | 'codex';

interface CatalogEntry {
  id: StudentId | EnemyId;
  name: string;
  status: string;
  available: boolean;
  stats: string;
  texture?: string;
  footer?: string;
}

function catalogCard({ id, name, status, available, stats, texture = id, footer = '' }: CatalogEntry, flipped: ReadonlySet<string>) {
  const visible = flipped.has(id);
  const top = `<span class="card-top">${icon(available ? 'check' : 'lock')}${icon('flip')}</span>`;
  return `<article class="catalog-item ${available ? '' : 'is-locked'}">
    <span class="sr-only" id="status-${id}">${status}</span>
    <button type="button" class="flip-card" data-action="flip" data-card="${id}" aria-label="${name} ${visible ? '앞면 보기' : '상세 보기'}" aria-pressed="${visible}" aria-describedby="status-${id}${visible ? ` stats-${id}` : ''}">
      <span class="card-turn">
        <span class="card-face card-front" aria-hidden="${visible}">
          ${top}
          <img class="catalog-art" src="${art(texture)}" alt="" loading="lazy">
          <span class="card-name">${name}</span>
        </span>
        <span class="card-face card-back" aria-hidden="${!visible}">
          ${top}
          <span class="card-name">${name}</span>
          <span class="card-stats" id="stats-${id}">${stats}</span>
        </span>
      </span>
    </button>
    ${footer}
  </article>`;
}

function codexTabs(active: 'student-codex' | 'codex') {
  return `<nav class="codex-tabs" aria-label="도감 종류">
    ${iconButton('student-codex', 'student', '학생 도감', '', active === 'student-codex' ? 'aria-current="page"' : '')}
    ${iconButton('codex', 'enemy', '적 도감', '', active === 'codex' ? 'aria-current="page"' : '')}
  </nav>`;
}

function stat(art: Icon, label: string, value: string | number) {
  return `<span title="${label}">${icon(art)}<span class="sr-only">${label} </span><strong>${value}</strong></span>`;
}

function guardStats(guards: NonNullable<ReturnType<typeof breadGuardStats>>) {
  return stat('damage', '빵 전사 공격력', guards.damage)
    + stat('heart', '빵 전사 체력', guards.hp)
    + stat('interval', '빵 전사 재배치', `${guards.respawn}초`);
}

export function studentCodex(save: Save, flipped: ReadonlySet<string>) {
  const families = BASE_STUDENT_IDS.map((base) => {
    const promotion = promotionFor(base);
    const entries = [base, ...(promotion?.options ?? [])].map((id) => {
      const evolved = id !== base;
      const level = evolved ? MAX_UNIT_LEVEL : 1;
      const { name, trait } = STUDENTS[id];
      const unit = { kind: id, level };
      const { damage, range, interval } = studentStats(unit);
      const guards = breadGuardStats(unit);
      const damageType = damageTypeOf(id);
      const combat = guards ? guardStats(guards)
        : stat(damageType === 'magic' ? 'magic' : 'damage', DAMAGE_LABELS[damageType], damage)
          + stat('range', '사거리', range)
          + stat('interval', '공격 간격', `${interval.toFixed(2)}초`);
      const lock = evolved ? promotionUnlockRequirement(id, save) : undefined;
      const requirement = lock ?? (id === 'music' ? `반경 ${BROADCAST_RADIUS} 안에 다른 학생 배치` : '');
      const cost = evolved ? promotion!.cost : deploymentPrice(id, save.research);
      const status = lock ? '전직 잠김' : evolved ? `${level}단계 전직` : `${level}단계 배치`;
      return catalogCard({ id, name, status, available: !lock, texture: studentTexture(id, level), stats: `
        ${combat}
        ${stat('coin', evolved ? '전직 코인' : '배치 코인', cost)}
        <span class="card-trait">${trait}</span>
        ${requirement ? `<span class="card-trait codex-requirement"><strong>조건</strong> ${requirement}</span>` : ''}
      ` }, flipped);
    }).join('');
    return `<section class="student-family" aria-labelledby="family-${base}">
      <h2 id="family-${base}">${STUDENTS[base].name} 계열</h2>
      <div class="catalog-grid">${entries}</div>
    </section>`;
  }).join('');
  return `<main class="page student-codex-page">
    <div class="page-top">${back()}<h1 class="sr-only" data-screen-title tabindex="-1">학생 도감</h1>${codexTabs('student-codex')}</div>
    ${families}
  </main>`;
}

export function catalog(kind: Catalog, save: Save, flipped: Set<string>) {
  const shop = kind === 'shop';
  const ids = shop ? SHOP_STUDENT_IDS : ENEMY_IDS;
  const entries = ids.map((id) => {
    const data = shop ? STUDENTS[id as StudentId] : ENEMIES[id as keyof typeof ENEMIES];
    const base = shop ? BASE_STUDENT_IDS.find((kind) => promotionFor(kind)?.options.includes(id as StudentId)) : undefined;
    const baseTower = shop && BASE_STUDENT_IDS.includes(id as StudentId);
    const unit = shop ? { kind: id as StudentId, level: base && !baseTower ? MAX_UNIT_LEVEL : 1 } : undefined;
    const stats = unit && studentStats(unit);
    const guards = unit && breadGuardStats(unit);
    const secondary = stats?.range ?? ENEMIES[id as EnemyId].hp;
    const combat = guards ? guardStats(guards)
      : stat('damage', shop ? '공격력' : '통과 시 HP 피해', (stats?.damage ?? data.damage).toLocaleString('ko-KR'))
        + stat(shop ? 'range' : 'heart', shop ? '사거리' : '체력', secondary.toLocaleString('ko-KR'));
    const defense = shop ? null : enemyDefense(id as EnemyId);
    const filmDefense = id === 'filmFolder' ? enemyDefense(id, ENEMIES.filmFolder.filmThreshold) : null;
    const unlocked = shop ? studentUnlocked(id as StudentId, save.unlocked) : save.seen.includes(id as EnemyId);
    const available = baseTower || unlocked;
    const status = unlocked ? (shop ? '보유' : '발견') : baseTower ? '배치 가능' : '잠김';
    const purchase = shop ? STUDENTS[id as StudentId].unlock : 0;
    const footer = shop ? `<div class="card-footer">
        <span class="owned-label" title="${base ? `${STUDENTS[base].name} ${MAX_UNIT_LEVEL}단계 전직` : '배치 가능'}">${icon(base ? 'upgrade' : 'place')}</span>
        ${base && !unlocked ? `<span class="card-purchase"><span class="cost">${coin()} ${purchase}</span>
          ${iconButton('buy', 'buy', `${data.name} 전직 해금`, 'buy-button', `data-card="${id}"${save.coins >= purchase ? '' : ' disabled'}`)}</span>` : ''}
      </div>` : '';
    return catalogCard({ id, name: data.name, status, available, footer, stats: `
      ${combat}
      ${defense ? stat('shield', '방어력', `${defense.armor}${filmDefense ? ` → ${filmDefense.armor}` : ''}`)
      + stat('resistance', '마법 저항', `${Math.round(defense.magicResistance * 100)}%${filmDefense ? ` → ${Math.round(filmDefense.magicResistance * 100)}%` : ''}`) : ''}
      <span class="card-trait">${data.trait}</span>
    ` }, flipped);
  }).join('');
  const summary = shop
    ? `<span class="wallet" title="상점 코인">${coin()} <span class="sr-only">상점 코인</span> <strong>${save.coins.toLocaleString('ko-KR')}</strong></span>`
    : `<span class="wallet" title="발견한 적">${icon('eye')} <span class="sr-only">발견한 적 </span><strong>${save.seen.length}/${ENEMY_IDS.length}</strong></span>`;
  return `<main class="page ${shop ? 'shop-page' : 'codex-page'}">
    <div class="page-top">${back()}<h1 class="sr-only" data-screen-title tabindex="-1">${shop ? '캐릭터 상점' : '적 도감'}</h1>
      ${shop ? icon('shop', 'page-emblem') : codexTabs('codex')}${summary}</div>
    <div class="catalog-grid">${entries}</div>
  </main>`;
}

const VOLUME_LABELS: Record<Volume, string> = { master: '전체 음량', music: '배경음악', effects: '효과음' };
const VOLUME_ICONS: Record<Volume, Icon> = { master: 'volume', music: 'music', effects: 'effects' };

export function settingsFields(options: Options, scope: 'page' | 'drawer', capture: Shortcut | null) {
  return `<div class="settings-layout">
    <section class="settings-section" aria-labelledby="${scope}-sound-title">
      <div class="section-title"><h2 id="${scope}-sound-title">사운드</h2>
        <button type="button" class="button mute-option" data-action="mute" aria-pressed="${options.muted}">
          ${icon(options.muted ? 'mute' : 'volume')}<span>음소거</span></button></div>
      ${(Object.keys(VOLUME_LABELS) as Volume[]).map((id) => `<div class="volume-row">
        <label for="${scope}-${id}">${icon(VOLUME_ICONS[id])}<span>${VOLUME_LABELS[id]}</span></label>
        <input id="${scope}-${id}" data-volume="${id}" type="range" min="0" max="100" value="${options[id]}">
        <output for="${scope}-${id}">${options[id]}%</output>
      </div>`).join('')}
    </section>
    <section class="settings-section" aria-labelledby="${scope}-display-title">
      <div class="section-title"><h2 id="${scope}-display-title">화면</h2></div>
      <label class="key-row motion-row">
        ${icon('motion')}<span>움직임 줄이기</span>
        <input type="checkbox" data-reduce-motion aria-describedby="${scope}-motion-note"${options.reduceMotion ? ' checked' : ''}>
      </label>
      <p class="sr-only" id="${scope}-motion-note">기기의 움직임 줄이기 설정도 적용됩니다.</p>
    </section>
    <section class="settings-section" aria-labelledby="${scope}-keys-title">
      <div class="section-title"><h2 id="${scope}-keys-title">${icon('keyboard')}단축키</h2>
        <button type="button" class="button" data-action="reset-keys" aria-label="기본 단축키로 복원">${icon('retry')}기본값</button></div>
      ${shortcutIds.map((id) => `<div class="key-row">
        <span class="key-label">${icon(id)}${SHORTCUTS[id].name}</span>
        <button type="button" class="key-button" data-action="bind" data-key="${id}" aria-label="${SHORTCUTS[id].name} 단축키 변경" aria-pressed="${capture === id}">${capture === id ? '키 입력…' : keyLabel(options.keys[id])}</button>
      </div>`).join('')}
    </section>
  </div>`;
}

export function settingsPage(options: Options, capture: Shortcut | null) {
  return `<main class="page settings-page">
    <div class="page-top">${back()}<h1 class="settings-title" data-screen-title tabindex="-1">${icon('settings')}설정</h1></div>
    ${settingsFields(options, 'page', capture)}
    <section class="settings-section save-settings" aria-labelledby="save-settings-title">
      <div class="section-title"><h2 id="save-settings-title">${icon('backup')}저장 파일</h2></div>
      <div class="save-actions">
        <button type="button" class="button" data-action="export-save">${icon('download')}백업 다운로드</button>
        <button type="button" class="button" data-action="choose-save-file">${icon('upload')}백업 파일 열기</button>
        <input type="file" id="save-file" accept=".json,application/json" hidden>
      </div>
      <button type="button" class="button danger-button" data-action="confirm-erase">${icon('erase')} 모든 데이터 삭제</button>
    </section>
  </main>`;
}

export function saveRestorePanel(current: Save, incoming: Save) {
  const details = (save: Save) => {
    const stars = CHAPTERS.reduce((total, _, chapter) => total + chapterStars(save, chapter), 0);
    const resume = save.resume;
    const position = resume ? `이어하기 ${resume.chapter + 1}챕터 ${1 + (resume.battle?.wave ?? 0)}스테이지` : '이어하기 기록 없음';
    const branches = Object.values(save.branches);
    const cleared = branches.filter(({ record }) => record).length;
    const active = branches.filter(({ battle }) => battle).length;
    return `<dd>메인 클리어 ${save.cleared} / ${CHAPTERS.length} · 별 ${stars}개 · 상점 코인 ${save.coins}개<br>${position}<br>
      선택 챕터 클리어 ${cleared} / ${BRANCH_IDS.length} · 이어하기 ${active}개</dd>`;
  };
  return `<p class="panel-note">복원하면 현재 진행 기록과 설정을 백업 파일에 담긴 내용으로 덮어씁니다.</p>
    <dl class="save-comparison">
      <div><dt>현재 기록</dt>${details(current)}</div>
      <div><dt>파일 속 기록</dt>${details(incoming)}</div>
    </dl>
    <div class="panel-actions">
      ${iconButton('panel-back', 'back', '취소')}
      <button type="button" class="button primary" data-action="restore-save">${icon('upload')} 덮어쓰고 복원</button>
    </div>`;
}

function lunchChoices(battle: Battle) {
  const choices = LUNCH_MENU_IDS.map((id) => ({ id, name: LUNCH_MENUS[id].name, ...lunchChoiceText(battle, id) }));
  return `<div class="lunch-choices" id="lunch-choices" hidden>
    <div class="lunch-options" role="group" aria-label="점심 메뉴">
      ${choices.map(({ id, name, summary }) => `<button type="button" class="button lunch-option" data-action="preview-lunch" data-menu="${id}"
        aria-pressed="false" aria-describedby="lunch-detail-${id}">
        <span class="lunch-option-name">${icon(`meal-${id}`)} ${name}</span><small id="lunch-summary-${id}">${summary}</small>
      </button>`).join('')}
    </div>
    <div class="lunch-review">
      <div class="lunch-details">
        <p data-lunch-detail="" data-active>메뉴를 고른 뒤 선택 버튼으로 확정하세요.</p>
        ${choices.map(({ id, name, detail }) => `<p data-lunch-detail="${id}" id="lunch-detail-${id}"><strong>${name}</strong> <span>${detail}</span></p>`).join('')}
      </div>
      <div class="lunch-selection">
        <span id="lunch-pending"></span>
        <button type="button" class="button primary" id="lunch-confirm" data-action="choose-lunch" disabled>선택</button>
      </div>
    </div>
  </div>`;
}

const vacationEffects = {
  homework: ['coin', `+${VACATION_PLANS.homework.coins}`],
  picnic: ['snacks', `+${VACATION_PLANS.picnic.snacks}`],
  rest: ['heart', `−${Math.round((1 - VACATION_PLANS.rest.moraleDamage) * 100)}%`],
} as const;

function vacationChoice(graphic: Icon, label: string, plan: string, [effect, value]: readonly [Icon, string]) {
  return `<button type="button" class="icon-button break-option" data-action="choose-vacation" data-plan="${plan}" aria-label="${label}" title="${label}">
    ${icon(graphic)}<small>${icon(effect)}${value}</small></button>`;
}

export function battlePage(battle: Battle) {
  const map = mapOfChapter(battle.chapter);
  const paths = mapPaths(map);
  const chapter = chapterOf(battle.chapter);
  const stages = chapter.waves.length;
  const id = battle.chapter;
  const branch = typeof id === 'string';
  const label = branch ? `선택 챕터 ${chapter.title}` : `${id + 1}챕터`;
  return `<main class="battle">
    <h1 class="sr-only" data-screen-title tabindex="-1">${branch ? label : '전투'}</h1>
    <section class="board" aria-label="${label} 배치 지도">
      <div id="game-canvas" aria-hidden="true"></div>
      <div class="range-preview" id="range-preview" aria-hidden="true" hidden></div>
      <header class="battle-top${battle.chapter === 0 ? ' battle-top--tutorial' : ''}">
        <div class="battle-resources">
          <span class="hud-value" title="HP">${icon('heart')}<span>HP</span> <strong id="morale">${battle.hp}</strong><small>/${maxMorale(battle.research)}</small></span>
          <span class="hud-value" title="전투 코인">${coin()}<span class="sr-only">전투 코인 </span><strong id="field-coins">${battle.coins}</strong></span>
        </div>
        <div class="battle-stage">
          <div class="period" id="period" role="progressbar" aria-label="스테이지 진행" aria-valuemin="1" aria-valuemax="${stages}" aria-valuenow="${battle.wave + 1}">
            ${icon('stage', 'period-emblem')}
            <div class="period-track" id="period-track" aria-hidden="true">${chapter.waves.map(() => '<i></i>').join('')}</div>
            <strong class="period-number" id="period-number" aria-hidden="true">${battle.wave + 1} / ${stages}</strong>
            <span class="period-alert" id="period-alert" hidden>${icon('alert')}</span>
          </div>
        </div>
        <div class="battle-controls">
          <button type="button" class="icon-button speed-button" data-action="speed" id="speed-button" aria-label="배속 변경">${icon('speed')}<span>1×</span></button>
          ${iconButton('pause', 'pause', '일시정지', 'pause-button')}
        </div>
        <div class="battle-context">
          <div class="boss-meter" id="boss-meter" hidden>${icon('enemy', 'boss-emblem')}
            <progress max="1" value="1" aria-label="보스 체력"></progress><span class="boss-phases" aria-hidden="true"></span>
          </div>
          <button type="button" class="button prep-countdown" id="prep-countdown" data-action="start-now" aria-label="스테이지 바로 시작" disabled hidden>
            ${icon('play', 'countdown-play')}${icon('clock', 'countdown-wait')}
            <span class="countdown-play">바로 시작</span><span class="countdown-wait">배치 대기</span><strong id="prep-seconds"></strong>
          </button>
          <div class="wave-briefing" id="wave-briefing" hidden>
            <span id="wave-entrances"></span><span id="wave-opening" hidden></span><strong id="wave-boss" hidden></strong>
          </div>
          <div class="school-event" id="school-event" role="status" hidden></div>
          <section class="break-box" id="break-box" aria-label="쉬는 시간" hidden>
            <div class="break-heading"><span id="break-emblem"></span><span id="break-status" role="status"></span></div>
            ${lunchChoices(battle)}
            <div class="break-choices vacation-choices" id="vacation-choices" hidden>
              ${VACATION_PLAN_IDS.map((id) => vacationChoice(`vacation-${id}`,
                `${VACATION_PLANS[id].name} · ${VACATION_PLANS[id].effect}`, id, vacationEffects[id])).join('')}
            </div>
          </section>
        </div>
      </header>
      <div class="map-markers" role="group" aria-label="적의 이동 경로">
        ${paths.map((_, lane) => `<span class="map-marker" data-map-marker role="img" aria-label="적 입구 ${lane + 1}" hidden>
          ${icon('entry')}<span class="map-marker-index" aria-hidden="true">${lane + 1}</span></span>`).join('')}
        <span class="map-marker map-exit" data-map-marker role="img" aria-label="방어선" hidden>${icon('defense')}</span>
      </div>
      <div class="map-zoom" role="group" aria-label="전투 지도 확대·축소" aria-describedby="map-zoom-help">
        <span class="sr-only" id="map-zoom-help">확대 후 지도를 끌거나 이 버튼에 초점을 두고 방향키로 이동하세요.</span>
        ${iconButton('map-zoom', 'zoom-out', '지도 축소', '', 'data-map-zoom="out" disabled')}
        ${iconButton('map-zoom', 'fit', '지도 전체 보기', '', 'data-map-zoom="reset" disabled')}
        ${iconButton('map-zoom', 'zoom-in', '지도 확대', '', 'data-map-zoom="in" disabled')}
      </div>
      <div class="board-slots">${map.positions.map((_, index) => `<button type="button" data-action="slot" data-slot="${index}" class="board-slot" disabled aria-label="배치 지점 ${index + 1}">${icon('place')}</button>`).join('')}</div>
      <section class="snack-tools" aria-label="간식">
        <button type="button" class="icon-button snack-toggle" id="snack-toggle" data-action="snacks" aria-expanded="false" aria-controls="snack-options" aria-label="간식 스킬" disabled>
          ${icon('snacks')}<strong id="snack-count">${battle.snacks.count}</strong>
        </button>
        <div class="snack-options" id="snack-options" role="group" aria-label="간식 스킬" hidden>
          ${SNACK_SKILL_IDS.map((id) => {
            const skill = SNACK_SKILLS[id];
            const effect = id === 'snackTime' ? `HP와 빵 전사의 체력을 각각 ${snackHeal(battle.research)} 회복합니다.` : skill.effect;
            return `<button type="button" class="icon-button snack-skill" data-action="snack-skill" data-action-preview data-skill="${id}"
              aria-label="${skill.name}, 간식 ${skill.cost}" aria-describedby="skill-info-${id} skill-state-${id}">
              <span class="snack-skill-cost">${icon(`skill-${id}`)}<strong>${skill.cost}</strong></span>
              <span class="snack-skill-name">${skill.name}</span>
              <span class="sr-only" id="skill-info-${id}">${effect} 재사용 ${skill.cooldown}초.</span>
              <small class="snack-skill-state" id="skill-state-${id}"></small>
            </button>`;
          }).join('')}
        </div>
        <p class="snack-target" id="snack-target" role="status" hidden>${icon('skill-notes')}<span>학생을 선택하세요.</span></p>
      </section>
      <div class="tower-menu" id="tower-menu" role="group" aria-labelledby="tower-name" hidden></div>
      <div class="battle-preview action-preview" id="action-preview" aria-hidden="true" hidden></div>
      <aside class="enemy-details" id="enemy-details" aria-labelledby="enemy-name" hidden>
        ${iconButton('close-enemy', 'close', '적 정보 닫기', 'enemy-close')}
        <div class="enemy-info" id="enemy-info"></div>
      </aside>
      <div class="board-loading" id="board-loading" role="status">${icon('loading')}<span class="sr-only">공책을 펼치는 중</span></div>
      <div class="placement-menu" id="placement-menu" role="group" aria-label="배치할 타워 선택" hidden>
        ${BASE_STUDENT_IDS.map((id, index) => {
          const student = STUDENTS[id];
          const price = deploymentPrice(id, battle.research);
          const unit = { kind: id, level: 1 };
          const guards = breadGuardStats(unit);
          const { damage, range } = studentStats(unit);
          const type = damageTypeOf(id) === 'magic' ? '마법' : '일반';
          const combat = guards ? `빵 타격 ${guards.damage} · 길막 ${BREAD_GUARDS.reach}` : `${type} ${damage} · 사거리 ${range}`;
          return `<button type="button" class="placement-option" tabindex="-1" data-action="place" data-student="${id}" style="--angle: ${index * 60 - 90}deg"
            aria-label="${student.name}, 전투 코인 ${price}" aria-describedby="placement-role-${id} placement-combat-${id} placement-description-${id}" aria-pressed="false">
            <img src="${art(id)}" alt="" draggable="false">
            <span class="placement-label">${student.name}<span class="placement-price">${coin()}${price}</span></span>
            <span class="placement-role" id="placement-role-${id}">${student.role}</span>
            <span class="placement-combat" id="placement-combat-${id}">${combat}</span>
            <span id="placement-description-${id}" hidden>${student.trait}</span>
          </button>`;
        }).join('')}
        <div class="placement-controls">
          ${iconButton('cancel-placement', 'close', '배치 취소', 'placement-cancel', 'tabindex="-1"')}
          <button type="button" class="button primary placement-confirm" id="placement-confirm" data-action="confirm-placement" hidden disabled>배치</button>
        </div>
        <div class="battle-preview placement-preview" id="placement-preview" aria-hidden="true" hidden></div>
      </div>
      ${battle.chapter === 0 ? `<div class="tutorial-overlay" id="battle-tutorial" hidden>
        <div class="tutorial-mask" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="tutorial-spotlight" aria-hidden="true"></div>
        <section class="tutorial-card" aria-labelledby="tutorial-title">
          <div class="tutorial-card-content">
            <header><span class="tutorial-stage"></span><button type="button" class="tutorial-skip" data-action="skip-tutorial">안내 건너뛰기</button></header>
            <h2 id="tutorial-title"></h2>
            <p id="tutorial-message"></p>
          </div>
        </section>
      </div>` : ''}
    </section>
  </main>`;
}
