import { EnemyDefinition } from './types.js';

export const ENEMIES: EnemyDefinition[] = [
  {
    id: 'skeleton',
    name: '해골 병사',
    style: 'skeleton',
    baseHp: 42,
    speed: 1.55,
    rewardGold: 7,
    towerDamage: 4,
    isBoss: false,
    color: '#E2E8F0',
    radius: 0.3,
  },
  {
    id: 'zombie',
    name: '부패 좀비',
    style: 'zombie',
    baseHp: 85,
    speed: 1.05,
    rewardGold: 10,
    towerDamage: 6,
    isBoss: false,
    color: '#65A30D',
    radius: 0.34,
  },
  {
    id: 'ghoul',
    name: '굶주린 구울',
    style: 'ghoul',
    baseHp: 50,
    speed: 2.35,
    rewardGold: 9,
    towerDamage: 5,
    isBoss: false,
    color: '#9F1239',
    radius: 0.28,
  },
  {
    id: 'apprentice_witch',
    name: '견습 마녀',
    style: 'witch',
    baseHp: 70,
    speed: 1.85,
    rewardGold: 12,
    towerDamage: 7,
    isBoss: false,
    color: '#9333EA',
    radius: 0.32,
  },
  {
    id: 'pumpkin_wraith',
    name: '호박 망령',
    style: 'pumpkin',
    baseHp: 110,
    speed: 1.45,
    rewardGold: 14,
    towerDamage: 8,
    isBoss: false,
    color: '#EA580C',
    radius: 0.35,
  },
  {
    id: 'bone_knight',
    name: '뼈 기사',
    style: 'knight',
    baseHp: 185,
    speed: 1.15,
    rewardGold: 18,
    towerDamage: 10,
    isBoss: false,
    color: '#94A3B8',
    radius: 0.37,
  },
  {
    id: 'curse_warlock',
    name: '저주 흑마법사',
    style: 'warlock',
    baseHp: 150,
    speed: 1.65,
    rewardGold: 20,
    towerDamage: 11,
    isBoss: false,
    color: '#6D28D9',
    radius: 0.35,
  },

  // === 중간 보스 (5, 15, 25, 35, 45 웨이브) ===
  {
    id: 'mid_boss_pumpkin',
    name: '거대 호박 골렘',
    style: 'boss_mid',
    baseHp: 750,
    speed: 0.95,
    rewardGold: 65,
    towerDamage: 22,
    isBoss: true,
    bossTier: 'mid',
    color: '#F97316',
    radius: 0.45,
  },
  {
    id: 'mid_boss_necromancer',
    name: '강령술사 말라카이',
    style: 'boss_mid',
    baseHp: 900,
    speed: 1.1,
    rewardGold: 75,
    towerDamage: 24,
    isBoss: true,
    bossTier: 'mid',
    color: '#7E22CE',
    radius: 0.44,
  },

  // === 큰 보스 (10, 20, 30, 40 웨이브) ===
  {
    id: 'boss_lich_king',
    name: '리치 로드',
    style: 'boss_major',
    baseHp: 1800,
    speed: 0.9,
    rewardGold: 130,
    towerDamage: 35,
    isBoss: true,
    bossTier: 'major',
    color: '#0EA5E9',
    radius: 0.5,
  },
  {
    id: 'boss_morgana',
    name: '대마녀 모르가나',
    style: 'boss_major',
    baseHp: 2100,
    speed: 1.05,
    rewardGold: 150,
    towerDamage: 38,
    isBoss: true,
    bossTier: 'major',
    color: '#C026D3',
    radius: 0.5,
  },

  // === 50 웨이브 최종 보스 ===
  {
    id: 'final_boss_abyss_queen',
    name: '심연의 마녀 여왕 릴리스',
    style: 'boss_final',
    baseHp: 18000,
    speed: 0.72,
    rewardGold: 500,
    towerDamage: 100,
    isBoss: true,
    bossTier: 'final',
    color: '#EC4899',
    radius: 0.58,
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

export function getWavePlan(wave: number, playerCount: number): WaveSpawnPlan {
  const coopScale = playerCount >= 2 ? 1.7 : 1.0;
  const hpMultiplier = Math.pow(1.135, wave - 1) * coopScale;

  if (wave === 50) {
    return {
      wave,
      bossNotice: '최종 보스 출현! 심연의 마녀 여왕 릴리스 (설치 한도 확장 가능!)',
      entries: [
        { enemyId: 'bone_knight', count: 8, interval: 0.7, hpMultiplier: hpMultiplier * 0.9 },
        { enemyId: 'curse_warlock', count: 8, interval: 0.7, hpMultiplier: hpMultiplier * 0.9 },
        { enemyId: 'final_boss_abyss_queen', count: 1, interval: 1.5, hpMultiplier: coopScale * 2.2 },
      ],
    };
  }

  if (wave % 10 === 0) {
    const bossId = (wave / 10) % 2 === 1 ? 'boss_lich_king' : 'boss_morgana';
    return {
      wave,
      bossNotice: `웨이브 ${wave} 대보스 출현!`,
      entries: [
        { enemyId: 'skeleton', count: 6 + Math.floor(wave / 5), interval: 0.65, hpMultiplier },
        { enemyId: bossId, count: 1, interval: 1.2, hpMultiplier: Math.pow(1.11, wave - 1) * coopScale },
      ],
    };
  }

  if (wave % 5 === 0) {
    const midId = ((wave - 5) / 10) % 2 === 0 ? 'mid_boss_pumpkin' : 'mid_boss_necromancer';
    return {
      wave,
      bossNotice: `웨이브 ${wave} 중간 보스 출현!`,
      entries: [
        { enemyId: 'apprentice_witch', count: 5 + Math.floor(wave / 6), interval: 0.75, hpMultiplier },
        { enemyId: midId, count: 1, interval: 1.2, hpMultiplier: Math.pow(1.11, wave - 1) * coopScale },
      ],
    };
  }

  // Normal waves 1..49
  const count = 6 + Math.floor(wave * 0.7);
  const interval = Math.max(0.42, 1.05 - wave * 0.012);
  const pool: string[] = ['skeleton'];
  if (wave >= 2) pool.push('zombie');
  if (wave >= 4) pool.push('ghoul');
  if (wave >= 7) pool.push('apprentice_witch');
  if (wave >= 12) pool.push('pumpkin_wraith');
  if (wave >= 18) pool.push('bone_knight');
  if (wave >= 24) pool.push('curse_warlock');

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
