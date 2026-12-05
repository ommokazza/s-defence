import {
  AwakenedElement,
  DamageElement,
  MaterialInventory,
  ProgressionMaterialKey,
  TrapCategory,
  TrapDefinition,
  UnitGrade,
  UnitProgress,
} from './types.js';

export const MAX_UNIT_LEVEL = 10;

export const DEFAULT_UNIT_PROGRESS: UnitProgress = {
  level: 1,
  transcendence: 0,
  awakened: false,
  evolved: false,
};

export const DEFAULT_MATERIALS: MaterialInventory = {
  transcendence_stone: 0,
  stone_physical: 0,
  stone_fire: 0,
  stone_frost: 0,
  stone_poison: 0,
  stone_electric: 0,
  awakening_stone: 0,
  element_enhance_stone: 0,
  token_power: 0,
  token_speed: 0,
  token_wisdom: 0,
};

export const MATERIAL_KEYS: ProgressionMaterialKey[] = Object.keys(
  DEFAULT_MATERIALS
) as ProgressionMaterialKey[];

export const MATERIAL_ITEM_META: Record<
  ProgressionMaterialKey,
  { name: string; shortName: string; color: string; bgClass: string; description: string }
> = {
  transcendence_stone: {
    name: '초월석',
    shortName: '초월석',
    color: '#2DD4BF',
    bgClass: 'bg-teal-500/20 text-teal-200 border-teal-400/50',
    description: '높은 스테이지(6~10) 보스 처치 시 드물게 획득하는 초월 핵심 재료입니다.',
  },
  stone_physical: {
    name: '물리 속성석',
    shortName: '물리석',
    color: '#CBD5E1',
    bgClass: 'bg-slate-600/30 text-slate-200 border-slate-400/50',
    description: '물리 속성 던전에서 획득하는 물리 유닛 초월·각성·진화 재료입니다.',
  },
  stone_fire: {
    name: '화염 속성석',
    shortName: '화염석',
    color: '#FB923C',
    bgClass: 'bg-orange-500/20 text-orange-200 border-orange-400/50',
    description: '화염 속성 던전에서 획득하는 화염 유닛 초월·각성·진화 재료입니다.',
  },
  stone_frost: {
    name: '냉기 속성석',
    shortName: '냉기석',
    color: '#38BDF8',
    bgClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    description: '냉기 속성 던전에서 획득하는 냉기 유닛 초월·각성·진화 재료입니다.',
  },
  stone_poison: {
    name: '독 속성석',
    shortName: '독석',
    color: '#4ADE80',
    bgClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    description: '독 속성 던전에서 획득하는 독 유닛 초월·각성·진화 재료입니다.',
  },
  stone_electric: {
    name: '전기 속성석',
    shortName: '전기석',
    color: '#FACC15',
    bgClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50',
    description: '전기 속성 던전에서 획득하는 전기 유닛 초월·각성·진화 재료입니다.',
  },
  awakening_stone: {
    name: '깨어남의 돌',
    shortName: '깨어남',
    color: '#F472B6',
    bgClass: 'bg-pink-500/20 text-pink-200 border-pink-400/50',
    description: '매우 강력한 깨어난 던전에서 획득하는 각성·진화 필수 영석입니다.',
  },
  element_enhance_stone: {
    name: '속성 강화석',
    shortName: '속성강화',
    color: '#C084FC',
    bgClass: 'bg-purple-500/20 text-purple-200 border-purple-400/50',
    description: '각성 시 유닛의 속성을 상위 속성으로 진화시키는 마력석입니다.',
  },
  token_power: {
    name: '힘의 증표',
    shortName: '힘의증표',
    color: '#EF4444',
    bgClass: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
    description: '힘의 시련 클리어 시 획득하는 진화 필수 증표입니다.',
  },
  token_speed: {
    name: '속도의 증표',
    shortName: '속도증표',
    color: '#22D3EE',
    bgClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50',
    description: '속도의 시련 클리어 시 획득하는 진화 필수 증표입니다.',
  },
  token_wisdom: {
    name: '지식의 증표',
    shortName: '지식증표',
    color: '#A78BFA',
    bgClass: 'bg-violet-500/20 text-violet-200 border-violet-400/50',
    description: '지식의 시련 클리어 시 획득하는 진화 필수 증표입니다.',
  },
};

export const ELEMENT_STONE_KEY: Record<DamageElement, ProgressionMaterialKey> = {
  physical: 'stone_physical',
  fire: 'stone_fire',
  frost: 'stone_frost',
  poison: 'stone_poison',
  electric: 'stone_electric',
};

export const AWAKENED_ELEMENT_META: Record<
  DamageElement,
  {
    key: AwakenedElement;
    name: string;
    color: string;
    bgClass: string;
    description: string;
  }
> = {
  physical: {
    key: 'destruction',
    name: '파괴',
    color: '#F87171',
    bgClass: 'bg-rose-500/25 text-rose-200 border-rose-400/60',
    description: '물리 각성 속성: 적 방어 30% 추가 관통 + 쇄빙 시너지 +45% 강화',
  },
  fire: {
    key: 'hellfire',
    name: '업화',
    color: '#FB7185',
    bgClass: 'bg-orange-600/30 text-amber-200 border-orange-400/70',
    description: '화염 각성 속성: 화상 지속 피해 1.6배 + 적 처치 시 주변 업화 폭발 확산',
  },
  frost: {
    key: 'absolute_zero',
    name: '절대영도',
    color: '#67E8F9',
    bgClass: 'bg-cyan-500/25 text-cyan-100 border-cyan-300/70',
    description: '냉기 각성 속성: 극한 둔화(이속 -65%) + 25% 확률로 0.6초 완전 빙결',
  },
  poison: {
    key: 'abyss_poison',
    name: '심연독',
    color: '#34D399',
    bgClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-300/70',
    description: '독 각성 속성: 중독 피해 1.6배 + 재생 90% 억제 + 받는 피해 +15%',
  },
  electric: {
    key: 'super_shock',
    name: '초전격',
    color: '#FDE047',
    bgClass: 'bg-yellow-400/25 text-yellow-100 border-yellow-300/70',
    description: '전기 각성 속성: 감전 강화 + 추가 2연쇄 전이 + 0.4초 마비',
  },
};

const GRADE_COST_WEIGHT: Record<UnitGrade, number> = {
  common: 1.0,
  uncommon: 1.25,
  rare: 1.55,
  epic: 2.0,
  legendary: 2.6,
  mythic: 3.3,
  ancient: 4.0,
  transcendent: 4.8,
  demon: 5.8,
  angel: 6.8,
  god: 8.2,
};

export function normalizeUnitProgress(raw?: Partial<UnitProgress> | null): UnitProgress {
  if (!raw) return { ...DEFAULT_UNIT_PROGRESS };
  const level = Math.max(1, Math.min(MAX_UNIT_LEVEL, Math.round(raw.level ?? 1)));
  const t = Math.max(0, Math.min(3, Math.round(raw.transcendence ?? 0))) as 0 | 1 | 2 | 3;
  return {
    level,
    transcendence: t,
    awakened: Boolean(raw.awakened),
    evolved: Boolean(raw.evolved),
  };
}

export function romanNumeral(t: 0 | 1 | 2 | 3): string {
  if (t === 1) return 'I';
  if (t === 2) return 'II';
  if (t === 3) return 'III';
  return '';
}

export function getUnitDisplayName(def: TrapDefinition, progress?: UnitProgress | null): string {
  if (progress?.evolved && def.evolvedName) {
    return def.evolvedName;
  }
  return def.name;
}

export function getUnitLevelUpCost(grade: UnitGrade, currentLevel: number): number | null {
  if (currentLevel >= MAX_UNIT_LEVEL) return null;
  const w = GRADE_COST_WEIGHT[grade] ?? 1;
  return Math.round((80 + currentLevel * 65) * w);
}

export interface GrowthRequirement {
  gold: number;
  materials: Partial<MaterialInventory>;
}

export function getTranscendenceRequirement(
  grade: UnitGrade,
  currentTranscendence: 0 | 1 | 2 | 3,
  element: DamageElement
): (GrowthRequirement & { targetTier: 1 | 2 | 3 }) | null {
  if (currentTranscendence >= 3) return null;
  const targetTier = (currentTranscendence + 1) as 1 | 2 | 3;
  const w = GRADE_COST_WEIGHT[grade] ?? 1;
  const stoneKey = ELEMENT_STONE_KEY[element];
  const tierFactor = targetTier === 1 ? 1 : targetTier === 2 ? 2 : 3.5;

  const gold = Math.round(450 * tierFactor * Math.sqrt(w));
  const transcendenceStone = targetTier === 1 ? 1 : targetTier === 2 ? 2 : 4;
  const elementStone =
    (targetTier === 1 ? 3 : targetTier === 2 ? 6 : 10) + (w >= 4 ? targetTier : 0);

  return {
    targetTier,
    gold,
    materials: {
      transcendence_stone: transcendenceStone,
      [stoneKey]: elementStone,
    },
  };
}

export function getAwakeningRequirement(
  grade: UnitGrade,
  element: DamageElement
): GrowthRequirement {
  const w = GRADE_COST_WEIGHT[grade] ?? 1;
  const stoneKey = ELEMENT_STONE_KEY[element];
  const highGradeExtra = w >= 4.5 ? 1 : 0;

  return {
    gold: Math.round(1800 * Math.sqrt(w)),
    materials: {
      awakening_stone: 2 + highGradeExtra,
      [stoneKey]: 12 + highGradeExtra * 3,
      element_enhance_stone: 3 + highGradeExtra,
    },
  };
}

export function getEvolutionRequirement(grade: UnitGrade): GrowthRequirement {
  const w = GRADE_COST_WEIGHT[grade] ?? 1;
  const highGradeExtra = w >= 4.5 ? 1 : 0;

  return {
    gold: Math.round(3500 * Math.sqrt(w)),
    materials: {
      stone_physical: 5 + highGradeExtra,
      stone_fire: 5 + highGradeExtra,
      stone_frost: 5 + highGradeExtra,
      stone_poison: 5 + highGradeExtra,
      stone_electric: 5 + highGradeExtra,
      element_enhance_stone: 4 + highGradeExtra,
      transcendence_stone: 5 + highGradeExtra,
      awakening_stone: 3 + highGradeExtra,
      token_power: 1 + highGradeExtra,
      token_speed: 1 + highGradeExtra,
      token_wisdom: 1 + highGradeExtra,
    },
  };
}

export interface UnitStatMultipliers {
  powerMult: number;
  speedMult: number;
  rangeBonus: number;
  skillPowerMult: number;
  skillCooldownMult: number;
  extraPlaceLimit: number;
}

export function getUnitStatMultipliers(
  progress: UnitProgress,
  category: TrapCategory
): UnitStatMultipliers {
  const lvl = Math.max(1, Math.min(MAX_UNIT_LEVEL, progress.level));
  const t = progress.transcendence;
  const awakened = progress.awakened;
  const evolved = progress.evolved;

  if (category === 'economy') {
    const lvlMult = 1 + (lvl - 1) * 0.05;
    const tMult = t === 0 ? 1 : t === 1 ? 1.15 : t === 2 ? 1.32 : 1.55;
    const awkMult = awakened ? 1.3 : 1;
    const evoMult = evolved ? 1.4 : 1;
    return {
      powerMult: lvlMult * tMult * awkMult * evoMult,
      speedMult: 1,
      rangeBonus: 0,
      skillPowerMult: (t >= 3 ? 1.45 : 1) * (awakened ? 1.3 : 1) * (evolved ? 1.35 : 1),
      skillCooldownMult: (t >= 3 ? 0.85 : 1) * (evolved ? 0.9 : 1),
      extraPlaceLimit: awakened ? 1 : 0,
    };
  }

  if (category === 'support') {
    const lvlMult = 1 + (lvl - 1) * 0.025;
    const tMult = t === 0 ? 1 : t === 1 ? 1.08 : t === 2 ? 1.18 : 1.3;
    const awkMult = awakened ? 1.2 : 1;
    const evoMult = evolved ? 1.25 : 1;
    return {
      powerMult: lvlMult * tMult * awkMult * evoMult,
      speedMult: 1,
      rangeBonus: (awakened ? 0.25 : 0) + (evolved ? 0.35 : 0),
      skillPowerMult: (t >= 3 ? 1.45 : 1) * (awakened ? 1.3 : 1) * (evolved ? 1.35 : 1),
      skillCooldownMult: (t >= 3 ? 0.85 : 1) * (evolved ? 0.9 : 1),
      extraPlaceLimit: awakened ? 1 : 0,
    };
  }

  // Combat traps: ranged, melee, slash, sniper, chain, debuff
  const lvlMult = 1 + (lvl - 1) * 0.08;
  const tMult = t === 0 ? 1 : t === 1 ? 1.25 : t === 2 ? 1.55 : 1.95;
  const awkMult = awakened ? 1.6 : 1;
  const evoMult = evolved ? 1.75 : 1;

  return {
    powerMult: lvlMult * tMult * awkMult * evoMult,
    speedMult: (1 + (lvl - 1) * 0.015) * (evolved ? 1.15 : 1),
    rangeBonus: (awakened ? 0.2 : 0) + (evolved ? 0.5 : 0),
    skillPowerMult: (t >= 3 ? 1.45 : 1) * (awakened ? 1.3 : 1) * (evolved ? 1.35 : 1),
    skillCooldownMult: (t >= 3 ? 0.85 : 1) * (evolved ? 0.9 : 1),
    extraPlaceLimit: awakened ? 1 : 0,
  };
}
