import { LUNCH_MENUS, LUNCH_WAVE, type Battle, type LunchMenuId } from './battle';
import { maxMorale } from './research';

const attack = Math.round((LUNCH_MENUS.chicken.attack - 1) * 100);
const coins = LUNCH_MENUS.porkCutlet.coins;
const speed = Math.round((LUNCH_MENUS.curry.rate - 1) * 100);
const stun = Math.round((1 - LUNCH_MENUS.milk.stun) * 100);
const combat = `${LUNCH_WAVE + 1}스테이지 전투 시작부터 종료까지`;

const mealText = {
  chicken: {
    summary: `공격력 +${attack}%`,
    detail: `${combat} 학생의 공격력이 ${attack}% 증가합니다. 빵 전사는 별도 공격력을 사용합니다.`,
  },
  porkCutlet: {
    summary: `전투 코인 +${coins}`,
    detail: `선택 즉시 전투 코인 ${coins}개를 받습니다. 받은 코인은 이 챕터에서 계속 쓸 수 있습니다.`,
  },
  curry: {
    summary: `공격 속도 +${speed}%`,
    detail: `${combat} 학생의 공격 속도가 ${speed}% 빨라집니다. 빵 전사는 자체 공격 간격을 사용합니다.`,
  },
  milk: {
    summary: `봉인 시간 −${stun}%`,
    detail: `${combat} 학생이 받는 공격 봉인 시간이 ${stun}% 줄어듭니다.`,
  },
};

export function lunchChoiceText(battle: Pick<Battle, 'hp' | 'research'>, menu: LunchMenuId) {
  if (menu !== 'iceCream') return mealText[menu];
  const limit = LUNCH_MENUS.iceCream.morale;
  const recovery = Math.min(limit, maxMorale(battle.research) - battle.hp);
  return {
    summary: `HP ${recovery} 회복`,
    detail: `선택 즉시 HP를 최대 ${limit} 회복합니다. 현재 회복량은 ${recovery}입니다.`,
  };
}
