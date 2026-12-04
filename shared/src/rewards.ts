import {
  BossDropItem,
  GachaTicketType,
  RelicDefinition,
  RelicType,
  UnitGrade,
} from './types.js';

export const SHOP_RESTOCK_INTERVAL_MS = 3 * 60 * 60 * 1000; // 3 hours
export const SHOP_SLOT_COUNT = 6;

export const GACHA_GRADE_ORDER: UnitGrade[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
  'ancient',
  'transcendent',
];

export const GACHA_RATES: Record<GachaTicketType, Record<UnitGrade, number>> = {
  normal: {
    common: 48,
    uncommon: 30,
    rare: 16,
    epic: 4.4,
    legendary: 1.1,
    mythic: 0.32,
    ancient: 0.13,
    transcendent: 0.05,
  },
  lucky: {
    common: 18,
    uncommon: 30,
    rare: 34,
    epic: 12.2,
    legendary: 4.0,
    mythic: 1.1,
    ancient: 0.45,
    transcendent: 0.25,
  },
};

export const SHOP_GRADE_RATES: Record<UnitGrade, number> = {
  common: 45,
  uncommon: 31,
  rare: 18,
  epic: 4.4,
  legendary: 1.1,
  mythic: 0.32,
  ancient: 0.13,
  transcendent: 0.05,
};

export const GACHA_DUPLICATE_REFUND: Record<UnitGrade, number> = {
  common: 60,
  uncommon: 110,
  rare: 180,
  epic: 320,
  legendary: 600,
  mythic: 1200,
  ancient: 1900,
  transcendent: 2800,
};

function rollFromTable(rates: Record<UnitGrade, number>, rand: number): UnitGrade {
  let acc = 0;
  const pct = rand * 100;
  for (const grade of GACHA_GRADE_ORDER) {
    acc += rates[grade];
    if (pct < acc) return grade;
  }
  return 'transcendent';
}

export function rollGachaGrade(ticketType: GachaTicketType, rand = Math.random()): UnitGrade {
  return rollFromTable(GACHA_RATES[ticketType], rand);
}

export function rollShopGrade(rand = Math.random()): UnitGrade {
  return rollFromTable(SHOP_GRADE_RATES, rand);
}

export const RELICS: Record<RelicType, RelicDefinition> = {
  ranged_dmg_pct: {
    type: 'ranged_dmg_pct',
    name: '고대 사수의 인장',
    description: '모든 원거리·저격·연쇄·약화형 함정의 공격력이 영구적으로 증가합니다.',
    bonusPerStack: 5,
    unit: '%',
  },
  melee_dmg_pct: {
    type: 'melee_dmg_pct',
    name: '강철 가시의 부적',
    description: '모든 근거리·베기형 함정의 공격력이 영구적으로 증가합니다.',
    bonusPerStack: 5,
    unit: '%',
  },
  economy_gain_pct: {
    type: 'economy_gain_pct',
    name: '황금빛 풍요의 룬',
    description: '경제 유닛의 골드 생산량이 영구적으로 증가합니다.',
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
  { level: 4, trapId: 'golden_bank', title: 'Lv.4 달성 보상: 황금 은행 (에픽 경제)' },
  { level: 5, trapId: 'soul_cannon', title: 'Lv.5 달성 보상: 영혼 대포 (원거리·광역)' },
  { level: 6, trapId: 'abundance_altar', title: 'Lv.6 달성 보상: 풍요의 제단 (경제 지원형)' },
  { level: 7, trapId: 'flame_katana', title: 'Lv.7 달성 보상: 화염 발도기 (베기·화염)' },
  { level: 8, trapId: 'rail_ballista', title: 'Lv.8 달성 보상: 마도 발리스타 (저격·방어관통)' },
  { level: 9, trapId: 'storm_pylon', title: 'Lv.9 달성 보상: 폭풍 첨탑 (연쇄·냉기)' },
  { level: 10, trapId: 'plague_censer', title: 'Lv.10 달성 보상: 역병 향로 (약화·재생차단)' },
];

export function xpNeededForLevel(level: number): number {
  return 100 + (level - 1) * 75;
}

export function rollBossDrop(bossTier: 'mid' | 'major' | 'final'): BossDropItem {
  const roll = Math.random();
  const relicChance = bossTier === 'final' ? 0.05 : bossTier === 'major' ? 0.015 : 0.005;
  const luckyTicketChance = bossTier === 'final' ? 0.25 : bossTier === 'major' ? 0.14 : 0.04;
  const ticketChance = bossTier === 'final' ? 0.45 : bossTier === 'major' ? 0.35 : 0.25;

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

  if (roll < relicChance + luckyTicketChance) {
    const amount = bossTier === 'final' ? 2 : 1;
    return {
      id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'lucky_gacha_ticket',
      name: `행운 유닛 뽑기권 x${amount}`,
      description: '에픽 이상 고등급 확률이 크게 높은 특별 뽑기권입니다.',
      amount,
      rarity: 'mythic',
    };
  }

  if (roll < relicChance + luckyTicketChance + ticketChance) {
    const amount = bossTier === 'final' ? 3 : bossTier === 'major' ? 2 : 1;
    return {
      id: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'gacha_ticket',
      name: `일반 유닛 뽑기권 x${amount}`,
      description: '로비의 뽑기 상점에서 다양한 함정 유닛을 뽑을 수 있습니다.',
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
