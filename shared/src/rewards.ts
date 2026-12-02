import { BossDropItem, RelicDefinition, RelicType } from './types.js';

export const RELICS: Record<RelicType, RelicDefinition> = {
  ranged_dmg_pct: {
    type: 'ranged_dmg_pct',
    name: '고대 사수의 인장',
    description: '모든 원거리 공격형 함정의 공격력이 영구적으로 증가합니다.',
    bonusPerStack: 5,
    unit: '%',
  },
  melee_dmg_pct: {
    type: 'melee_dmg_pct',
    name: '강철 가시의 부적',
    description: '모든 근거리 공격형 함정의 공격력이 영구적으로 증가합니다.',
    bonusPerStack: 5,
    unit: '%',
  },
  economy_gain_pct: {
    type: 'economy_gain_pct',
    name: '황금빛 풍요의 룬',
    description: '경제 유닛(농장·목장·은행)의 골드 생산량이 영구적으로 증가합니다.',
    bonusPerStack: 5,
    unit: '%',
  },
  support_power_pct: {
    type: 'support_power_pct',
    name: '지휘관의 성배',
    description: '지원형 함정의 버프 효과가 영구적으로 강화됩니다.',
    bonusPerStack: 3,
    unit: '%',
  },
  start_gold_flat: {
    type: 'start_gold_flat',
    name: '마녀의 황금 주머니',
    description: '전투 시작 시 보유하는 기본 골드가 영구적으로 증가합니다.',
    bonusPerStack: 10,
    unit: '원',
  },
};

export const RELIC_LIST: RelicDefinition[] = Object.values(RELICS);

export interface LevelRewardDef {
  level: number;
  trapId: string;
  title: string;
}

export const LEVEL_REWARDS: LevelRewardDef[] = [
  { level: 2, trapId: 'frost_spire', title: 'Lv.2 달성 보상: 서리 수정탑 (원거리·냉기)' },
  { level: 3, trapId: 'frost_bear_trap', title: 'Lv.3 달성 보상: 서리 곰덫 (근거리·냉기)' },
  { level: 4, trapId: 'golden_bank', title: 'Lv.4 달성 보상: 황금 은행 (고급 경제)' },
  { level: 5, trapId: 'soul_cannon', title: 'Lv.5 달성 보상: 영혼 대포 (원거리·광역)' },
  { level: 6, trapId: 'abundance_altar', title: 'Lv.6 달성 보상: 풍요의 제단 (경제 지원형)' },
];

export function xpNeededForLevel(level: number): number {
  return 100 + (level - 1) * 75;
}

export function rollBossDrop(bossTier: 'mid' | 'major' | 'final'): BossDropItem {
  const roll = Math.random();
  const relicChance = bossTier === 'final' ? 0.05 : bossTier === 'major' ? 0.015 : 0.005;
  const ticketChance = bossTier === 'final' ? 0.65 : bossTier === 'major' ? 0.45 : 0.25;

  if (roll < relicChance) {
    const relic = RELIC_LIST[Math.floor(Math.random() * RELIC_LIST.length)];
    return {
      id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'relic',
      name: `[희귀 유물] ${relic.name}`,
      description: `${relic.description} (+${relic.bonusPerStack}${relic.unit})`,
      relicType: relic.type,
      amount: 1,
      rarity: 'mythic',
    };
  }

  if (roll < relicChance + ticketChance) {
    const amount = bossTier === 'final' ? 3 : bossTier === 'major' ? 2 : 1;
    return {
      id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'gacha_ticket',
      name: `유닛 뽑기권 x${amount}`,
      description: '로비의 뽑기 상점에서 희귀 함정을 뽑을 수 있습니다.',
      amount,
      rarity: 'rare',
    };
  }

  const isGold = Math.random() < 0.5;
  if (isGold) {
    return {
      id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'gold_potion',
      name: '황금 축복 포션',
      description: '사용 시 다음 전투에서 획득하는 로비 골드가 2배가 됩니다.',
      amount: 1,
      rarity: 'common',
    };
  }

  return {
    id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: 'xp_potion',
    name: '지혜의 경험치 포션',
    description: '사용 시 다음 전투에서 획득하는 플레이어 XP가 2배가 됩니다.',
    amount: 1,
    rarity: 'common',
  };
}
