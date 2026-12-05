import { EnemyDefinition, StageDefinition } from './types.js';

export const ENEMIES: EnemyDefinition[] = [
  {
    id: 'skeleton',
    name: '해골 병사',
    style: 'skeleton',
    baseHp: 65,
    speed: 1.85,
    rewardGold: 13,
    towerDamage: 7,
    attackCooldown: 1.2,
    isBoss: false,
    color: '#E2E8F0',
    radius: 0.3,
    traits: ['swarm'],
  },
  {
    id: 'zombie',
    name: '부패 좀비',
    style: 'zombie',
    baseHp: 130,
    speed: 1.25,
    rewardGold: 18,
    towerDamage: 10,
    attackCooldown: 1.4,
    isBoss: false,
    color: '#65A30D',
    radius: 0.34,
    traits: ['regen'],
    regenPerSec: 0.015,
  },
  {
    id: 'ghoul',
    name: '굶주린 구울',
    style: 'ghoul',
    baseHp: 75,
    speed: 2.75,
    rewardGold: 16,
    towerDamage: 8,
    attackCooldown: 0.95,
    isBoss: false,
    color: '#9F1239',
    radius: 0.28,
    traits: ['fast'],
  },
  {
    id: 'apprentice_witch',
    name: '견습 마녀',
    style: 'witch',
    baseHp: 105,
    speed: 2.15,
    rewardGold: 22,
    towerDamage: 11,
    attackCooldown: 1.3,
    isBoss: false,
    color: '#9333EA',
    radius: 0.32,
    traits: ['shielded'],
    magicResist: 0.3,
  },
  {
    id: 'pumpkin_wraith',
    name: '호박 망령',
    style: 'pumpkin',
    baseHp: 165,
    speed: 1.75,
    rewardGold: 26,
    towerDamage: 13,
    attackCooldown: 1.35,
    isBoss: false,
    color: '#EA580C',
    radius: 0.35,
    traits: ['regen'],
    regenPerSec: 0.018,
  },
  {
    id: 'bone_knight',
    name: '뼈 기사',
    style: 'knight',
    baseHp: 280,
    speed: 1.4,
    rewardGold: 34,
    towerDamage: 15,
    attackCooldown: 1.4,
    isBoss: false,
    color: '#94A3B8',
    radius: 0.37,
    traits: ['armored'],
    armor: 0.38,
  },
  {
    id: 'curse_warlock',
    name: '저주 흑마법사',
    style: 'warlock',
    baseHp: 225,
    speed: 1.95,
    rewardGold: 38,
    towerDamage: 16,
    attackCooldown: 1.3,
    isBoss: false,
    color: '#6D28D9',
    radius: 0.35,
    traits: ['shielded'],
    magicResist: 0.35,
  },

  // === 중간 보스 (5, 15, 25, 35, 45 웨이브) ===
  {
    id: 'mid_boss_pumpkin',
    name: '거대 호박 골렘',
    style: 'boss_mid',
    baseHp: 1100,
    speed: 0.78,
    rewardGold: 120,
    towerDamage: 24,
    attackCooldown: 1.5,
    isBoss: true,
    bossTier: 'mid',
    color: '#F97316',
    radius: 0.45,
    traits: ['armored', 'regen'],
    armor: 0.25,
    regenPerSec: 0.01,
  },
  {
    id: 'mid_boss_necromancer',
    name: '강령술사 말라카이',
    style: 'boss_mid',
    baseHp: 1300,
    speed: 0.85,
    rewardGold: 140,
    towerDamage: 26,
    attackCooldown: 1.4,
    isBoss: true,
    bossTier: 'mid',
    color: '#7E22CE',
    radius: 0.44,
    traits: ['shielded'],
    magicResist: 0.25,
  },

  // === 큰 보스 (10, 20, 30, 40 웨이브) ===
  {
    id: 'boss_lich_king',
    name: '리치 로드',
    style: 'boss_major',
    baseHp: 2600,
    speed: 0.72,
    rewardGold: 240,
    towerDamage: 34,
    attackCooldown: 1.5,
    isBoss: true,
    bossTier: 'major',
    color: '#0EA5E9',
    radius: 0.5,
    traits: ['armored', 'shielded'],
    armor: 0.2,
    magicResist: 0.2,
  },
  {
    id: 'boss_morgana',
    name: '대마녀 모르가나',
    style: 'boss_major',
    baseHp: 3000,
    speed: 0.8,
    rewardGold: 280,
    towerDamage: 36,
    attackCooldown: 1.4,
    isBoss: true,
    bossTier: 'major',
    color: '#C026D3',
    radius: 0.5,
    traits: ['shielded', 'regen'],
    magicResist: 0.25,
    regenPerSec: 0.01,
  },

  // === 50 웨이브 최종 보스 ===
  {
    id: 'final_boss_abyss_queen',
    name: '심연의 마녀 여왕 릴리스',
    style: 'boss_final',
    baseHp: 25000,
    speed: 0.55,
    rewardGold: 900,
    towerDamage: 45,
    attackCooldown: 1.6,
    isBoss: true,
    bossTier: 'final',
    color: '#EC4899',
    radius: 0.58,
    traits: ['armored', 'shielded', 'regen'],
    armor: 0.25,
    magicResist: 0.25,
    regenPerSec: 0.008,
  },
];

export const ENEMY_MAP: Record<string, EnemyDefinition> = Object.fromEntries(
  ENEMIES.map((e) => [e.id, e])
);

export interface WaveSpawnPlan {
  wave: number;
  entries: Array<{ enemyId: string; count: number; interval: number; hpMultiplier: number }>;
  bossNotice?: string;
}

export function getWavePlan(
  wave: number,
  playerCount: number,
  stage?: StageDefinition
): WaveSpawnPlan {
  const coopScale = playerCount >= 2 ? 1.7 : 1.0;
  const stageHpScale = stage?.enemyHpScale ?? 1.0;
  const maxWaves = stage?.maxWaves ?? 50;
  const stageKind = stage?.stageKind ?? 'normal';
  const hpMultiplier = Math.pow(1.135, wave - 1) * coopScale * stageHpScale;

  // For shorter 20/25 wave dungeons, scale wave intensity slightly faster per wave
  const effectiveWave = maxWaves <= 25 ? Math.min(50, Math.round(wave * (50 / maxWaves))) : wave;

  if (wave === maxWaves) {
    return {
      wave,
      bossNotice:
        maxWaves === 50
          ? '최종 보스 출현! 심연의 마녀 여왕 릴리스 (설치 한도 확장 가능!)'
          : `던전 최종 보스 출현! 심연의 마녀 여왕 릴리스`,
      entries: [
        { enemyId: 'bone_knight', count: 8, interval: 0.65, hpMultiplier: hpMultiplier * 0.95 },
        { enemyId: 'curse_warlock', count: 8, interval: 0.65, hpMultiplier: hpMultiplier * 0.95 },
        {
          enemyId: 'final_boss_abyss_queen',
          count: 1,
          interval: 1.5,
          hpMultiplier: coopScale * stageHpScale * (maxWaves <= 25 ? 1.45 : 2.2),
        },
      ],
    };
  }

  if (wave % 10 === 0) {
    const bossId = (wave / 10) % 2 === 1 ? 'boss_lich_king' : 'boss_morgana';
    return {
      wave,
      bossNotice: `웨이브 ${wave} 대보스 출현!`,
      entries: [
        {
          enemyId: stageKind === 'trial_speed' ? 'ghoul' : 'skeleton',
          count: 6 + Math.floor(effectiveWave / 5),
          interval: 0.6,
          hpMultiplier,
        },
        {
          enemyId: bossId,
          count: 1,
          interval: 1.2,
          hpMultiplier: Math.pow(1.11, effectiveWave - 1) * coopScale * stageHpScale,
        },
      ],
    };
  }

  if (wave % 5 === 0) {
    const midId = ((wave - 5) / 10) % 2 === 0 ? 'mid_boss_pumpkin' : 'mid_boss_necromancer';
    return {
      wave,
      bossNotice: `웨이브 ${wave} 중간 보스 출현!`,
      entries: [
        {
          enemyId: stageKind === 'trial_power' ? 'bone_knight' : 'apprentice_witch',
          count: 5 + Math.floor(effectiveWave / 6),
          interval: 0.7,
          hpMultiplier,
        },
        {
          enemyId: midId,
          count: 1,
          interval: 1.2,
          hpMultiplier: Math.pow(1.11, effectiveWave - 1) * coopScale * stageHpScale,
        },
      ],
    };
  }

  // Normal / Dungeon waves
  const count =
    stageKind === 'trial_speed'
      ? 10 + Math.floor(effectiveWave * 0.85)
      : 6 + Math.floor(effectiveWave * 0.7);
  const interval =
    stageKind === 'trial_speed'
      ? Math.max(0.28, 0.8 - effectiveWave * 0.01)
      : Math.max(0.42, 1.05 - effectiveWave * 0.012);

  let pool: string[] = ['skeleton'];
  if (stageKind === 'trial_power') {
    pool = ['zombie', 'pumpkin_wraith', 'bone_knight', 'curse_warlock'];
  } else if (stageKind === 'trial_speed') {
    pool = ['skeleton', 'ghoul', 'apprentice_witch'];
  } else if (stageKind === 'trial_wisdom') {
    pool = ['bone_knight', 'curse_warlock', 'pumpkin_wraith', 'ghoul'];
  } else {
    if (effectiveWave >= 2) pool.push('zombie');
    if (effectiveWave >= 4) pool.push('ghoul');
    if (effectiveWave >= 7) pool.push('apprentice_witch');
    if (effectiveWave >= 12) pool.push('pumpkin_wraith');
    if (effectiveWave >= 18) pool.push('bone_knight');
    if (effectiveWave >= 24) pool.push('curse_warlock');
  }

  const primary = pool[(wave - 1) % pool.length];
  const secondary = pool[Math.max(0, pool.length - 2)];
  return {
    wave,
    entries: [
      { enemyId: primary, count: Math.ceil(count * 0.65), interval, hpMultiplier },
      { enemyId: secondary, count: Math.floor(count * 0.35), interval, hpMultiplier },
    ],
  };
}
