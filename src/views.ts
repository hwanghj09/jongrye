import {
  art, BASE_STUDENT_IDS, DAMAGE_LABELS, damageTypeOf, ENEMIES, ENEMY_IDS, enemyDefense, mapOfChapter, mapPaths, MAX_UNIT_LEVEL, promotionFor, SHOP_STUDENT_IDS, CHAPTERS,
  MAP_HEIGHT, MAP_WIDTH, STUDENTS, studentTexture, studentUnlocked, type BattleMap, type EnemyId, type StudentId,
} from './data';
import { BROADCAST_RADIUS, deploymentPrice, LUNCH_MENU_IDS, LUNCH_MENUS, promotionUnlockRequirement, snackHeal, snackProfile, studentStats, VACATION_PLAN_IDS, VACATION_PLANS, type Battle } from './game/battle';
import { availableCredits, defenseStars, maxMorale, nextResearchCost, RESEARCH, RESEARCH_IDS, researchUnlock } from './game/research';
import { SNACK_SKILL_IDS, SNACK_SKILLS } from './game/snack-skills';
import { keyLabel, SHORTCUTS, shortcutIds, type ChapterRecord, type Options, type Save, type Shortcut, type Volume } from './save';

const paths = {
  bell: '<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4zM10 20h4M12 2v2"/>',
  play: '<path d="m9 5 11 7-11 7z"/>',
  resume: '<path d="M4 8h8a6 6 0 1 1-5 9M4 8l4-4M4 8l4 4"/>',
  cards: '<rect x="5" y="6" width="13" height="15" rx="2"/><path d="m8 5 9-3 3 14M8 12h7M8 15h5"/>',
  book: '<path d="M12 5v15M3 4h5a4 4 0 0 1 4 3 4 4 0 0 1 4-3h5v14h-5a5 5 0 0 0-4 2 5 5 0 0 0-4-2H3z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-2 1-3-.5L3 9l2 2v2l-2 2 1 2.5 3-.5 2 1 1 3h4l1-3 2-1 3 .5 1-2.5-2-2v-2l2-2-1-2.5-3 .5-2-1-1-3z"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="M19 12H5m7-7-7 7 7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  heart: '<path d="M12 20 4.8 13A4.5 4.5 0 0 1 12 7.6 4.5 4.5 0 0 1 19.2 13z"/>',
  pause: '<path d="M8 5v14m8-14v14"/>',
  flip: '<path d="M20 10a8 8 0 0 0-14-3L4 9m0-5v5h5m-5 5a8 8 0 0 0 14 3l2-2m0 5v-5h-5"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  exit: '<path d="M11 4H4v16h7m3-13 5 5-5 5m5-5H9"/>',
  speed: '<path d="m4 6 7 6-7 6zm9 0 7 6-7 6z"/>',
} as const;

export type Icon = keyof typeof paths;

export function icon(name: Icon, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

export const coin = () => `<img class="coin-icon" src="${art('coin')}" alt="" aria-hidden="true">`;
const brand = () => `<span class="brand"><span class="brand-sign">${icon('bell')}</span><span>학교 전선</span></span>`;
const back = () => `<button type="button" class="back-button" data-action="home">${icon('back')} 메인 메뉴</button>`;
const muteButton = (options: Options) => `<button type="button" class="icon-button sound-toggle" data-action="mute" aria-pressed="${options.muted}" aria-label="${options.muted ? '음소거 해제' : '음소거'}" title="${options.muted ? '음소거 해제' : '음소거'}">${icon(options.muted ? 'mute' : 'sound')}</button>`;

export function home(save: Save) {
  const resume = save.resume;
  const startLabel = save.cleared === 0 && !resume ? '튜토리얼 시작' : '새로 시작';
  const details = resume ? `<span class="resume-detail">${resume.chapter + 1}챕터 · ${mapOfChapter(resume.chapter).name} · ${(resume.battle?.wave ?? 0) + 1}스테이지</span>` : '';
  return `<div class="home">
    <header class="masthead">
      ${brand()}${muteButton(save.options)}
    </header>
    <main class="cover">
      <div class="cover-copy">
        <p class="title-english">School Front / The Last Bell</p>
        <h1 data-screen-title tabindex="-1">학교 전선<span>최후의 종례</span></h1>
        <p class="cover-objective">마지막 종이 울릴 때까지 방어선을 지켜라.</p>
        <nav class="main-menu" aria-label="메인 메뉴">
          <button type="button" class="menu-button primary" data-action="new">${icon('play')} <span>${startLabel}</span>${icon('next', 'menu-end')}</button>
          <button type="button" class="menu-button" data-action="continue"${resume ? '' : ' disabled'}>${icon('resume')} <span>이어서 하기${details}</span>${icon('next', 'menu-end')}</button>
          <button type="button" class="menu-button" data-action="chapters">${icon('book')}<span>챕터 선택</span>${icon('next', 'menu-end')}</button>
          <div class="menu-tabs">
            <button type="button" data-action="shop">${icon('cards')}<span>캐릭터 상점</span></button>
            <button type="button" data-action="student-codex">${icon('book')}<span>도감</span></button>
            <button type="button" data-action="research"><span aria-hidden="true">★</span><span>연구실</span></button>
            <button type="button" data-action="settings">${icon('settings')}<span>설정</span></button>
          </div>
        </nav>
      </div>
    </main>
  </div>`;
}

export function stageStars(count: number) {
  return `<span class="stage-stars" role="img" aria-label="별 ${count}개">${'★'.repeat(count)}<span class="empty-stars">${'☆'.repeat(3 - count)}</span></span>`;
}

function chapterStars(save: Save, chapter: number) {
  const record = save.chapterRecords[chapter];
  return record ? defenseStars(record.morale, record.maxMorale) : save.stars[chapter];
}

export function chapterRecordStats({ morale, maxMorale, leaks }: ChapterRecord) {
  return `<span class="record-stats"><span>정신력 ${morale}/${maxMorale}</span><span>통과 ${leaks}기</span></span>`;
}

function chapterMapDrawing(map: BattleMap) {
  const width = map.width ?? MAP_WIDTH;
  const height = map.height ?? MAP_HEIGHT;
  const paths = mapPaths(map).map((path) => path.map(({ x, y }) => ({
    x: Math.max(24, Math.min(width - 24, x)), y: Math.max(24, Math.min(height - 24, y)),
  })));
  const location = (x: number, y: number) => `left:${x / width * 100}%;top:${y / height * 100}%`;
  const lines = paths.map((path) => path.slice(1).map(({ x, y }, index) => {
    const start = path[index];
    const dx = x - start.x;
    const dy = y - start.y;
    return `<i class="map-line" style="${location(start.x, start.y)};width:${Math.hypot(dx, dy) / width * 100}%;transform:rotate(${Math.atan2(dy, dx)}rad)"></i>`;
  }).join('')).join('');
  const entries = paths.map(([start]) => `<i class="map-pin" style="${location(start.x, start.y)}"></i>`).join('');
  const exit = paths[0].at(-1)!;
  return `<span class="chapter-map-drawing" aria-hidden="true" style="aspect-ratio:${width}/${height}">${lines}${entries}<i class="map-pin map-pin-exit" style="${location(exit.x, exit.y)}"></i></span>`;
}

function chapterPosition(index: number, columns: number) {
  const row = Math.floor(index / columns);
  const reverse = row % 2 === 1;
  const column = reverse ? columns - index % columns : index % columns + 1;
  const link = index === CHAPTERS.length - 1 ? '' : (index + 1) % columns === 0 ? 'down' : reverse ? 'left' : 'right';
  return { position: `${row + 1}/${column}`, link };
}

export function chapterSelect(save: Save) {
  const chapters = CHAPTERS.map(({ title, waves }, index) => {
    const cleared = index < save.cleared;
    const locked = index > save.cleared;
    const resume = save.resume?.chapter === index ? save.resume.battle : null;
    const record = save.chapterRecords[index];
    const map = mapOfChapter(index);
    const wide = chapterPosition(index, 4);
    const compact = chapterPosition(index, 2);
    const status = locked ? '잠김' : resume ? `${resume.wave + 1}스테이지 이어하기` : cleared ? '재도전' : '시작';
    return `<button type="button" class="stage-cell${cleared ? ' is-cleared' : ''}" data-action="select-chapter" data-chapter="${index}"
      style="--chapter-wide:${wide.position};--chapter-compact:${compact.position}" data-wide-link="${wide.link}" data-compact-link="${compact.link}"${locked ? ' disabled' : ''}>
      <span class="stage-cell-top"><span>${index + 1}챕터</span>${locked ? icon('lock') : cleared ? icon('check') : icon('play')}</span>
      <strong>${title}</strong>
      <span class="stage-map"><span>${map.name}</span> <span>${waves.length}스테이지</span></span>
      ${chapterMapDrawing(map)}
      <span class="stage-cell-bottom">${stageStars(chapterStars(save, index))}<span>${status}</span></span>
      ${record ? `<span class="chapter-record"><b>최고 기록</b>${chapterRecordStats(record)}</span>` : ''}
    </button>`;
  }).join('');
  return `<main class="page stages-page">
    <div class="page-top">${back()}</div>
    <h1 class="page-title" data-screen-title tabindex="-1">챕터 선택</h1>
    <div class="chapter-paper stage-grid">${chapters}</div>
  </main>`;
}

export function researchPage(save: Save) {
  const credits = availableCredits(save.stars, save.research);
  const projects = RESEARCH_IDS.map((id) => {
    const item = RESEARCH[id];
    const rank = save.research[id] ?? 0;
    const cost = nextResearchCost(id, save.research, save.unlocked);
    const unlock = researchUnlock(id);
    const status = unlock ? (cost === undefined ? '해금 완료' : '') : `${rank} / ${item.costs.length}단계`;
    return `<article class="research-card" aria-labelledby="research-${id}">
      <div class="research-card-heading">
        <h2 id="research-${id}" tabindex="-1">${item.name}</h2>${status ? `<span>${status}</span>` : ''}
      </div>
      <p>${item.description}</p>
      ${cost === undefined ? '' : `<button type="button" class="button" data-action="learn" data-research="${id}"
        aria-label="${item.name} 연구, 학점 ${cost}점"${cost > credits ? ' disabled' : ''}>연구 · ${cost}학점</button>`}
    </article>`;
  }).join('');
  return `<main class="page research-page">
    <div class="page-top">${back()}<span class="wallet">보유 학점 <strong id="research-credits">${credits}</strong></span></div>
    <h1 class="page-title" data-screen-title tabindex="-1">연구실</h1>
    <p class="research-note">챕터 최고 별 1개마다 학점 1점을 받습니다. 전투 보너스는 새 판부터 적용됩니다.</p>
    <div class="research-grid">${projects}</div>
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
  role?: string;
  footer?: string;
}

function catalogCard({ id, name, status, available, stats, texture = id, role, footer = '' }: CatalogEntry, flipped: ReadonlySet<string>) {
  const visible = flipped.has(id);
  const top = `<span class="card-top"><span>${icon(available ? 'check' : 'lock')}${status}</span>${icon('flip')}</span>`;
  return `<article class="catalog-item ${available ? '' : 'is-locked'}">
    <span class="sr-only" id="status-${id}">${status}</span>
    <button type="button" class="flip-card" data-action="flip" data-card="${id}" aria-label="${name} ${visible ? '앞면 보기' : '상세 보기'}" aria-pressed="${visible}" aria-describedby="status-${id}${visible ? ` stats-${id}` : ''}">
      <span class="card-turn">
        <span class="card-face card-front" aria-hidden="${visible}">
          ${top}
          <img class="catalog-art" src="${art(texture)}" alt="" loading="lazy">
          <span class="card-name">${name}</span>${role ? `<span class="card-role">${role}</span>` : ''}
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
    <button type="button" class="button" data-action="student-codex"${active === 'student-codex' ? ' aria-current="page"' : ''}>학생 도감</button>
    <button type="button" class="button" data-action="codex"${active === 'codex' ? ' aria-current="page"' : ''}>적 도감</button>
  </nav>`;
}

export function studentCodex(save: Save, flipped: ReadonlySet<string>) {
  const families = BASE_STUDENT_IDS.map((base) => {
    const promotion = promotionFor(base);
    const entries = [base, ...(promotion?.options ?? [])].map((id) => {
      const evolved = id !== base;
      const level = evolved ? MAX_UNIT_LEVEL : 1;
      const { name, trait } = STUDENTS[id];
      const { damage, range, interval } = studentStats({ kind: base, specialization: evolved ? id : undefined, level });
      const lock = evolved ? promotionUnlockRequirement(id, save) : undefined;
      const requirement = lock ?? (id === 'music' ? `반경 ${BROADCAST_RADIUS} 안에 다른 학생 배치` : '');
      const cost = evolved ? promotion!.cost : deploymentPrice(id, save.research);
      const summons = Boolean(snackProfile(id));
      const status = lock ? '전직 잠김' : evolved ? `${level}단계 전직` : `${level}단계 배치`;
      return catalogCard({ id, name, status, available: !lock, texture: studentTexture(id, level), stats: `
        <span><small>${DAMAGE_LABELS[damageTypeOf(id)]}</small><strong>${damage}</strong></span>
        <span><small>사거리</small><strong>${range}</strong></span>
        <span><small>${summons ? '소환 간격' : '공격 간격'}</small><strong>${interval.toFixed(2)}초</strong></span>
        <span><small>${evolved ? '전직 코인' : '배치 코인'}</small><strong>${cost}</strong></span>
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
    <div class="page-top">${back()}</div>
    <h1 class="page-title" data-screen-title tabindex="-1">학생 도감</h1>
    ${codexTabs('student-codex')}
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
    const stats = shop ? studentStats({ kind: id as StudentId, level: base && !baseTower ? MAX_UNIT_LEVEL : 1 }) : undefined;
    const secondary = stats?.range ?? ENEMIES[id as EnemyId].hp;
    const defense = shop ? null : enemyDefense(id as EnemyId);
    const unlocked = shop ? studentUnlocked(id as StudentId, save.unlocked) : save.seen.includes(id as EnemyId);
    const available = baseTower || unlocked;
    const status = unlocked ? (shop ? '보유' : '발견') : baseTower ? '배치 가능' : '잠김';
    const purchase = shop ? STUDENTS[id as StudentId].unlock : 0;
    const footer = shop ? `<div class="card-footer">
        <span class="owned-label">${base ? `${STUDENTS[base].name} ${MAX_UNIT_LEVEL}단계 전직` : '배치 가능'}</span>
        ${base && !unlocked ? `<span class="card-purchase"><span class="cost">${coin()} ${purchase}</span><button type="button" class="button buy-button" data-action="buy" data-card="${id}" aria-label="${data.name} 전직 해금"${save.coins >= purchase ? '' : ' disabled title="상점 코인 부족"'}>해금</button></span>` : ''}
      </div>` : '';
    return catalogCard({ id, name: data.name, status, available, role: shop ? data.role : undefined, footer, stats: `
      <span><small>데미지</small><strong>${(stats?.damage ?? data.damage).toLocaleString('ko-KR')}</strong></span>
      <span><small>${shop ? '사거리' : 'HP'}</small><strong>${secondary.toLocaleString('ko-KR')}</strong></span>
      ${defense ? `<span><small>방어력</small><strong>${defense.armor}</strong></span>
      <span><small>마법 저항</small><strong>${Math.round(defense.magicResistance * 100)}%</strong></span>` : ''}
      <span class="card-trait"><small>특징</small>${data.trait}</span>
    ` }, flipped);
  }).join('');
  const summary = shop
    ? `<span class="wallet">${coin()} <span>상점 코인</span> <strong>${save.coins.toLocaleString('ko-KR')}</strong></span>`
    : `<span class="wallet">발견 <strong>${save.seen.length} / ${ENEMY_IDS.length}</strong></span>`;
  return `<main class="page ${shop ? 'shop-page' : 'codex-page'}">
    <div class="page-top">${back()}${summary}</div>
    <h1 class="page-title" data-screen-title tabindex="-1">${shop ? '캐릭터 상점' : '적 도감'}</h1>
    ${shop ? '' : codexTabs('codex')}
    <div class="catalog-grid">${entries}</div>
  </main>`;
}

const VOLUME_LABELS: Record<Volume, string> = { master: '전체 음량', music: '배경음악', effects: '효과음' };

export function settingsFields(options: Options, scope: 'page' | 'drawer', capture: Shortcut | null) {
  return `<div class="settings-layout">
    <section class="settings-section" aria-label="사운드">
      <div class="section-title"><h2>사운드</h2><button type="button" class="button mute-option" data-action="mute" aria-pressed="${options.muted}">${icon(options.muted ? 'mute' : 'sound')} <span>${options.muted ? '음소거 해제' : '음소거'}</span></button></div>
      ${(Object.keys(VOLUME_LABELS) as Volume[]).map((id) => `<div class="volume-row">
        <label for="${scope}-${id}">${VOLUME_LABELS[id]}</label>
        <input id="${scope}-${id}" data-volume="${id}" type="range" min="0" max="100" value="${options[id]}">
        <output for="${scope}-${id}">${options[id]}%</output>
      </div>`).join('')}
    </section>
    <section class="settings-section" aria-labelledby="${scope}-display-title">
      <div class="section-title"><h2 id="${scope}-display-title">화면</h2></div>
      <label class="key-row motion-row">
        <span>항상 움직임 줄이기</span>
        <input type="checkbox" data-reduce-motion aria-describedby="${scope}-motion-note"${options.reduceMotion ? ' checked' : ''}>
      </label>
      <p class="motion-note" id="${scope}-motion-note">기기의 움직임 줄이기 설정도 적용됩니다.</p>
    </section>
    <section class="settings-section" aria-label="단축키">
      <div class="section-title"><h2>단축키</h2><button type="button" class="text-button" data-action="reset-keys">기본값</button></div>
      ${shortcutIds.map((id) => `<div class="key-row">
        <span>${SHORTCUTS[id].name}</span><button type="button" class="key-button" data-action="bind" data-key="${id}" aria-label="${SHORTCUTS[id].name} 단축키 변경" aria-pressed="${capture === id}">${capture === id ? '키 입력…' : keyLabel(options.keys[id])}</button>
      </div>`).join('')}
    </section>
  </div>`;
}

export function settingsPage(options: Options, capture: Shortcut | null) {
  return `<main class="page settings-page">
    <div class="page-top">${back()}</div>
    <h1 class="page-title" data-screen-title tabindex="-1">설정</h1>
    ${settingsFields(options, 'page', capture)}
    <section class="settings-section save-settings" aria-labelledby="save-settings-title">
      <div class="section-title"><h2 id="save-settings-title">저장 파일</h2></div>
      <p class="panel-note">백업 파일을 내려받아 다른 브라우저에서 복원할 수 있습니다.</p>
      <div class="save-actions">
        <button type="button" class="button" data-action="export-save">백업 다운로드</button>
        <button type="button" class="button" data-action="choose-save-file">백업 파일 열기</button>
        <input type="file" id="save-file" accept=".json,application/json" hidden>
      </div>
    </section>
  </main>`;
}

export function saveRestorePanel(current: Save, incoming: Save) {
  const details = (save: Save) => {
    const stars = CHAPTERS.reduce((total, _, chapter) => total + chapterStars(save, chapter), 0);
    const resume = save.resume;
    const position = resume ? `이어하기 ${resume.chapter + 1}챕터 ${1 + (resume.battle?.wave ?? 0)}스테이지` : '이어하기 기록 없음';
    return `<dd>클리어 ${save.cleared} / ${CHAPTERS.length} · 별 ${stars}개 · 상점 코인 ${save.coins}개<br>${position}</dd>`;
  };
  return `<p class="panel-note">복원하면 현재 진행 기록과 설정을 백업 파일에 담긴 내용으로 덮어씁니다.</p>
    <dl class="save-comparison">
      <div><dt>현재 기록</dt>${details(current)}</div>
      <div><dt>파일 속 기록</dt>${details(incoming)}</div>
    </dl>
    <div class="panel-actions">
      <button type="button" class="button" data-action="panel-back">취소</button>
      <button type="button" class="button primary" data-action="restore-save">덮어쓰고 복원</button>
    </div>`;
}

export function battlePage(battle: Battle, options: Options) {
  const map = mapOfChapter(battle.chapter);
  const paths = mapPaths(map);
  return `<main class="battle">
    <h1 class="sr-only" data-screen-title tabindex="-1">전투</h1>
    <section class="board" aria-label="${battle.chapter + 1}챕터 ${map.name} 배치 지도">
      <div id="game-canvas" aria-hidden="true"></div>
      <header class="battle-top">
        <div class="battle-clock">
          <div class="period" aria-label="스테이지 진행">
            <strong id="period-number"></strong>
            <div class="period-track" id="period-track" aria-hidden="true">${CHAPTERS[battle.chapter].waves.map(() => '<i></i>').join('')}</div>
          </div>
          <button type="button" class="icon-button prep-countdown" id="prep-countdown" data-action="start-now" aria-label="스테이지 바로 시작" aria-describedby="prep-seconds" title="스테이지 바로 시작" disabled hidden>${icon('play')}<strong id="prep-seconds"></strong></button>
        </div>
        <div class="battle-hud">
          <button type="button" class="button speed-button" data-action="speed" id="speed-button" aria-label="배속 변경">${icon('speed')}<span>1×</span></button>
          <span class="hud-value" title="정신력">${icon('heart', 'morale-icon')}<span class="sr-only">정신력 </span><strong id="morale">${battle.hp}</strong><small>/ ${maxMorale(battle.research)}</small></span>
          <span class="hud-value" title="전투 코인">${coin()}<span class="sr-only">코인 </span><strong id="field-coins">${battle.coins}</strong></span>
          <button type="button" class="icon-button pause-button" data-action="pause" aria-label="일시정지" title="일시정지 · Esc">${icon('pause')}<kbd>${keyLabel(options.keys.pause)}</kbd></button>
        </div>
        <div class="wave-preview" id="wave-preview"><span id="wave-names"></span><strong id="wave-notice" role="status"></strong></div>
        <div class="school-event" id="school-event" hidden><strong></strong><span></span></div>
        <section class="break-box" id="break-box" aria-labelledby="break-title" hidden>
          <div class="break-heading"><strong id="break-title"></strong><span id="break-status" role="status"></span></div>
          <div class="break-choices" id="lunch-choices" hidden>
            ${LUNCH_MENU_IDS.map((id) => `<button type="button" class="button break-option" data-action="choose-lunch" data-menu="${id}"><strong>${LUNCH_MENUS[id].name}</strong><small>${LUNCH_MENUS[id].effect}</small></button>`).join('')}
          </div>
          <div class="break-choices vacation-choices" id="vacation-choices" hidden>
            ${VACATION_PLAN_IDS.map((id) => `<button type="button" class="button break-option" data-action="choose-vacation" data-plan="${id}"><strong>${VACATION_PLANS[id].name}</strong><small>${VACATION_PLANS[id].effect}</small></button>`).join('')}
          </div>
        </section>
      </header>
      <div class="map-markers" role="group" aria-label="적의 이동 경로">
        ${paths.map((_, lane) => `<span class="map-marker" data-map-marker hidden>적 입구${paths.length > 1 ? ` ${String.fromCharCode(65 + lane)}` : ''}</span>`).join('')}
        <span class="map-marker map-exit" data-map-marker hidden>방어선</span>
      </div>
      <div class="map-zoom" role="group" aria-label="지도 확대·축소" aria-describedby="map-zoom-help">
        <span class="sr-only" id="map-zoom-help">확대 후 지도를 끌거나 이 버튼에 초점을 두고 방향키로 이동하세요.</span>
        <button type="button" class="button" data-map-zoom="out" aria-label="지도 축소" disabled>−</button>
        <button type="button" class="button" data-map-zoom="reset" aria-label="지도 전체 보기" disabled>100%</button>
        <button type="button" class="button" data-map-zoom="in" aria-label="지도 확대" disabled>+</button>
      </div>
      <div class="board-slots">${map.positions.map((_, index) => `<button type="button" data-action="slot" data-slot="${index}" class="board-slot" disabled aria-label="배치 지점 ${index + 1}">${icon('plus')}</button>`).join('')}</div>
      <section class="snack-tools" aria-label="간식">
        <button type="button" class="button snack-toggle" id="snack-toggle" data-action="snacks" aria-expanded="false" aria-controls="snack-options" disabled>
          <img src="${art('snack-juice')}" alt=""><span id="snack-toggle-label">간식</span><strong id="snack-count">${battle.snacks.count}</strong>
        </button>
        <div class="snack-options" id="snack-options" role="group" aria-label="간식 스킬" hidden>
          ${SNACK_SKILL_IDS.map((id) => {
            const skill = SNACK_SKILLS[id];
            const effect = id === 'snackTime' ? `정신력을 ${snackHeal(battle.research)} 회복합니다.` : skill.effect;
            return `<button type="button" class="button snack-skill" data-action="snack-skill" data-skill="${id}" aria-labelledby="skill-${id}" aria-describedby="skill-info-${id} skill-state-${id}">
              <strong id="skill-${id}">${skill.name}</strong>
              <span id="skill-info-${id}">${effect}<small>간식 ${skill.cost} · 재사용 ${skill.cooldown}초</small></span>
              <small class="snack-skill-state" id="skill-state-${id}"></small>
            </button>`;
          }).join('')}
        </div>
        <p class="snack-target" id="snack-target" role="status" hidden>필기 공유의 중심이 될 학생을 선택하세요.</p>
      </section>
      <div class="tower-menu" id="tower-menu" role="group" aria-labelledby="tower-name" hidden></div>
      <div class="board-loading" id="board-loading" role="status">공책을 펼치는 중…</div>
      <div class="boss-meter" id="boss-meter" hidden><span role="status"></span><progress max="1" value="1" aria-label="보스 체력"></progress></div>
      <div class="placement-menu" id="placement-menu" role="group" aria-label="배치할 타워 선택" hidden>
        ${BASE_STUDENT_IDS.map((id, index) => {
          const price = deploymentPrice(id, battle.research);
          return `<button type="button" class="placement-option" tabindex="-1" data-action="place" data-student="${id}" style="--angle: ${index * 60 - 90}deg" aria-label="${STUDENTS[id].name}, 전투 코인 ${price}">
            <img src="${art(id)}" alt=""><span>${STUDENTS[id].name}</span><small>${coin()} ${price}</small>
          </button>`;
        }).join('')}
        <button type="button" class="icon-button placement-cancel" data-action="cancel-placement" tabindex="-1" aria-label="배치 취소">${icon('close')}</button>
      </div>
    </section>
  </main>`;
}
