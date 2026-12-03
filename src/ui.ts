import type { ChapterId } from './data';
import type { ResearchId } from './game/research';
import { BRANCH_CHAPTERS } from './game/branches';
import type { SchoolEventId } from './game/school-events';
import type { SnackSkillId } from './game/snack-skills';
import type { LunchMenuId, VacationPlanId, TargetPriority } from './game/battle';

export type Icon = 'shop' | 'codex' | 'lab' | 'settings' | 'map' | 'close' | 'play' | 'retry' | 'pause' | 'exit'
  | 'volume' | 'mute' | 'music' | 'effects' | 'motion' | 'keyboard' | 'backup' | 'download' | 'upload' | 'erase'
  | 'coin' | 'credit' | 'star' | 'star-outline' | 'check' | 'lock' | 'flip' | 'student' | 'enemy' | 'eye'
  | 'damage' | 'magic' | 'range' | 'interval' | 'shield' | 'resistance' | 'heart' | 'place' | 'sell' | 'upgrade'
  | 'target' | 'back' | 'speed' | 'stage' | 'entry' | 'defense' | 'zoom-in' | 'zoom-out' | 'fit' | 'snacks'
  | 'clock' | 'lunch' | 'vacation' | 'tutorial' | 'alert' | 'victory' | 'defeat' | 'buy' | 'loading' | 'compass'
  | `priority-${TargetPriority}` | `research-${ResearchId}` | `event-${SchoolEventId}` | `skill-${SnackSkillId}`
  | `meal-${LunchMenuId}` | `vacation-${VacationPlanId}`;

const uiArt = (name: string) => `${import.meta.env.BASE_URL}art/ui/${name}.webp`;

export function icon(name: Icon, className = '') {
  return `<img class="icon${className ? ` ${className}` : ''}" src="${uiArt(name)}" alt="" draggable="false">`;
}

export const coin = () => icon('coin', 'coin-icon');

export function chapterArt(chapter: ChapterId) {
  const illustration = typeof chapter === 'number' ? chapter + 1 : BRANCH_CHAPTERS[chapter].artChapter;
  return `<img class="chapter-art" src="${uiArt(`chapter-${illustration}`)}" alt="" draggable="false">`;
}

export function iconButton(action: string, art: Icon, label: string, className = '', attributes = '') {
  return `<button type="button" class="icon-button${className ? ` ${className}` : ''}" data-action="${action}"
    aria-label="${label}" title="${label}"${attributes ? ` ${attributes}` : ''}>${icon(art)}</button>`;
}

export function formatRange(value: number) {
  return value.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
}
