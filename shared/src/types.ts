export type TrapCategory = 'ranged' | 'melee' | 'slash' | 'economy' | 'support';
export type PlacementRule = 'ground' | 'path';
export type DamageElement = 'physical' | 'poison' | 'frost' | 'fire';
export type MaterialTier = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type UnlockSource = 'starter' | 'shop' | 'level' | 'gacha';
export type UnitGrade = 'common' | 'rare' | 'epic' | 'legendary';
export type GachaTicketType = 'normal' | 'lucky';

export interface MaterialInfo {
  tier: MaterialTier;
  name: string;
  key: string;
  color: string;
  accentColor: string;
  statMultiplier: number;
  upgradeCostMultiplier: number;
}

export interface SupportBuffSpec {
  attackPct?: number;   // e.g. 0.15 = +15%
  speedPct?: number;    // e.g. 0.15 = +15% faster attack
  rangePct?: number;    // e.g. 0.15 = +15% range
  economyPct?: number;  // e.g. 0.25 = +25% economy gold output
}

export interface TrapDefinition {
  id: string;
  name: string;
  grade: UnitGrade;
  maxPlaceCount: number;
  category: TrapCategory;
  placement: PlacementRule;
  element: DamageElement;
  isAoe: boolean;
  aoeRadius?: number; // in grid tiles
  slashArcRad?: number; // fan sweep angle in radians for slash traps
  cost: number;
  baseDamage: number;
  baseCooldown: number; // seconds
  baseRange: number; // in grid tiles (for melee, trigger/hit radius)
  baseIncome?: number; // gold per tick for economy traps
  incomeInterval?: number; // seconds
  supportBuff?: SupportBuffSpec;
  unlockSource: UnlockSource;
  shopPrice?: number;
  unlockLevel?: number;
  description: string;
  shape:
    | 'crossbow'
    | 'brazier'
    | 'frost_spire'
    | 'poison_sprayer'
    | 'soul_cannon'
    | 'hell_obelisk'
    | 'spikes'
    | 'sawblade'
    | 'bear_trap'
    | 'poison_swamp'
    | 'lava_plate'
    | 'farm'
    | 'ranch'
    | 'bank'
    | 'war_drum'
    | 'anvil'
    | 'abundance_altar'
    | 'lighthouse'
    | 'iron_blade'
    | 'frost_greatsword'
    | 'flame_katana'
    | 'abyss_scythe';
}

export type EnemyStyle =
  | 'skeleton'
  | 'zombie'
  | 'ghoul'
  | 'witch'
  | 'pumpkin'
  | 'knight'
  | 'warlock'
  | 'boss_mid'
  | 'boss_major'
  | 'boss_final';

export interface EnemyDefinition {
  id: string;
  name: string;
  style: EnemyStyle;
  baseHp: number;
  speed: number; // tiles per second
  rewardGold: number;
  towerDamage: number;
  attackCooldown: number;
  isBoss: boolean;
  bossTier?: 'mid' | 'major' | 'final';
  color: string;
  radius: number; // relative to tile size
}

export interface GridCoord {
  x: number;
  y: number;
}

export interface StageTheme {
  bg: string;
  groundA: string;
  groundB: string;
  pathFill: string;
  pathStroke: string;
}

export interface StageDefinition {
  id: string;
  name: string;
  subtitle: string;
  cols: number;
  rows: number;
  waypoints: GridCoord[];
  startGold: number;
  prepSeconds: number;
  towerMaxHp: number;
  baseTrapLimit: number;
  wave50MaxExtraLimit: number;
  wave50ExpandCost: number;
  difficulty?: 1 | 2 | 3 | 4 | 5;
  maxWaves?: number;
  isCustom?: boolean;
  theme?: StageTheme;
}

export type RelicType =
  | 'ranged_dmg_pct'
  | 'melee_dmg_pct'
  | 'economy_gain_pct'
  | 'support_power_pct'
  | 'start_gold_flat';

export interface RelicDefinition {
  type: RelicType;
  name: string;
  description: string;
  bonusPerStack: number;
  unit: '%' | '원';
}

export interface BossDropItem {
  id: string;
  kind: 'gold_potion' | 'xp_potion' | 'gacha_ticket' | 'lucky_gacha_ticket' | 'relic';
  name: string;
  description: string;
  relicType?: RelicType;
  amount: number;
  rarity: 'common' | 'rare' | 'mythic';
}

export interface PlayerProfile {
  id: string;
  syncCode: string;
  nickname: string;
  level: number;
  xp: number;
  xpToNext: number;
  lobbyGold: number;
  gachaTickets: number;
  luckyGachaTickets: number;
  redeemedCodes: string[];
  unlockedTrapIds: string[];
  deckTrapIds: string[];
  claimedLevelRewards: number[];
  potions: {
    goldBoostCharges: number;
    xpBoostCharges: number;
    activeGoldBoost: boolean;
    activeXpBoost: boolean;
  };
  relics: Record<RelicType, number>;
}

export interface PlacedTrapSnapshot {
  id: string;
  trapId: string;
  ownerId: string;
  ownerIndex: 0 | 1;
  gx: number;
  gy: number;
  materialTier: MaterialTier;
  totalDamage: number;
  totalGoldEarned: number;
  effectiveDamage: number;
  effectiveCooldown: number;
  effectiveRange: number;
  effectiveIncome: number;
  appliedBuffs: SupportBuffSpec;
  upgradeCost: number | null; // null if max tier 7
  sellRefund: number;
  lastFireAt: number;
}

export interface EnemySnapshot {
  id: string;
  defId: string;
  name: string;
  style: EnemyStyle;
  x: number; // grid coordinate float
  y: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  bossTier?: 'mid' | 'major' | 'final';
  poisonRemaining: number;
  frostRemaining: number;
  burnRemaining: number;
  meleeSlowRemaining: number;
  isAttackingTower: boolean;
}

export interface ProjectileSnapshot {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  element: DamageElement;
  isAoe: boolean;
  aoeRadius?: number;
  progress: number; // 0..1
  sourceKind?: 'trap' | 'tower';
}

export interface EffectSnapshot {
  id: string;
  kind: 'aoe_ring' | 'hit' | 'gold_pop' | 'boss_spawn' | 'tower_hit' | 'slash_arc';
  x: number;
  y: number;
  radius: number;
  element: DamageElement;
  ttl: number;
  text?: string;
  angle?: number;
  arcSpan?: number;
}

export type TowerUpgradeStat = 'attack' | 'speed' | 'hp';

export interface TowerStatsSnapshot {
  attackLevel: number;
  speedLevel: number;
  hpLevel: number;
  maxLevel: number;
  attack: number;
  cooldown: number;
  range: number;
  upgradeCosts: {
    attack: number | null;
    speed: number | null;
    hp: number | null;
  };
}

export interface GamePlayerState {
  playerId: string;
  nickname: string;
  playerIndex: 0 | 1;
  gold: number;
  trapCount: number;
  trapLimit: number;
  placedCountByTrap: Record<string, number>;
  extraLimitPurchased: number;
  deckTrapIds: string[];
  ready: boolean;
}

export interface GameSnapshot {
  roomCode: string;
  stageId: string;
  stage: StageDefinition;
  mode: 'solo' | 'coop';
  status: 'lobby' | 'playing' | 'victory' | 'defeat';
  phase: 'prep' | 'combat';
  prepRemaining: number;
  wave: number;
  maxWaves: number;
  wave50ExpandUnlocked: boolean;
  towerHp: number;
  towerMaxHp: number;
  towerStats: TowerStatsSnapshot;
  players: GamePlayerState[];
  traps: PlacedTrapSnapshot[];
  enemies: EnemySnapshot[];
  projectiles: ProjectileSnapshot[];
  effects: EffectSnapshot[];
  bossDropsEarned: BossDropItem[];
  bannerText: string | null;
  gameSpeed: 1 | 2;
  resultSummary?: {
    victory: boolean;
    wavesCleared: number;
    lobbyGoldEarned: number;
    xpEarned: number;
    bossDrops: BossDropItem[];
  };
}

export type ClientWsMessage =
  | {
      type: 'create_room';
      playerId: string;
      mode: 'solo' | 'coop';
      stageId: string;
      customStage?: StageDefinition;
    }
  | { type: 'join_room'; playerId: string; roomCode: string }
  | { type: 'start_game'; playerId: string }
  | { type: 'place_trap'; playerId: string; trapId: string; gx: number; gy: number }
  | { type: 'upgrade_trap'; playerId: string; placedId: string }
  | { type: 'sell_trap'; playerId: string; placedId: string }
  | { type: 'expand_trap_limit'; playerId: string }
  | { type: 'upgrade_tower'; playerId: string; stat: TowerUpgradeStat }
  | { type: 'set_speed'; playerId: string; speed: 1 | 2 };

export type ServerWsMessage =
  | { type: 'room_joined'; roomCode: string; playerId: string; playerIndex: 0 | 1 }
  | { type: 'snapshot'; snapshot: GameSnapshot }
  | { type: 'error'; message: string };
