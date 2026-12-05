export const MAX_DECK_SIZE = 7;

export type TrapCategory =
  | 'ranged'
  | 'melee'
  | 'slash'
  | 'sniper'
  | 'chain'
  | 'debuff'
  | 'economy'
  | 'support';

export type PlacementRule = 'ground' | 'path';
export type DamageElement = 'physical' | 'poison' | 'frost' | 'fire' | 'electric';
export type AwakenedElement =
  | 'destruction'
  | 'abyss_poison'
  | 'absolute_zero'
  | 'hellfire'
  | 'super_shock';
export type MaterialTier = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type UnlockSource = 'starter' | 'shop' | 'level' | 'gacha';
export type UnitGrade =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'ancient'
  | 'transcendent'
  | 'demon'
  | 'angel'
  | 'god';
export type GachaTicketType = 'normal' | 'lucky';
export type TrapTargetMode = 'first' | 'strong' | 'weak' | 'fast';
export type EnemyTrait = 'armored' | 'fast' | 'regen' | 'shielded' | 'swarm';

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

export interface DebuffSpec {
  vulnPct?: number;   // extra damage taken by enemy (e.g. 0.25 = +25%)
  slowPct?: number;   // extra move slow (e.g. 0.2 = 20% slow)
  antiHeal?: boolean; // reduces enemy regen by 70%
  duration: number;   // seconds
}

export type TrapShape =
  | 'crossbow'
  | 'hunter_bow'
  | 'brazier'
  | 'frost_spire'
  | 'poison_sprayer'
  | 'soul_cannon'
  | 'hell_obelisk'
  | 'meteor_altar'
  | 'ancient_cannon'
  | 'starlight_prism'
  | 'spikes'
  | 'barbed_wire'
  | 'sawblade'
  | 'bear_trap'
  | 'poison_swamp'
  | 'lava_plate'
  | 'abyss_maw'
  | 'ancient_mine'
  | 'iron_blade'
  | 'twin_dagger'
  | 'frost_greatsword'
  | 'flame_katana'
  | 'abyss_scythe'
  | 'celestial_blade'
  | 'longbow_post'
  | 'rail_ballista'
  | 'void_sniper'
  | 'spark_coil'
  | 'storm_pylon'
  | 'thunder_emperor'
  | 'ancient_arc'
  | 'cursed_totem'
  | 'plague_censer'
  | 'eclipse_monolith'
  | 'farm'
  | 'herb_garden'
  | 'ranch'
  | 'bank'
  | 'royal_mint'
  | 'philosopher_vault'
  | 'ancient_treasury'
  | 'war_drum'
  | 'scout_banner'
  | 'anvil'
  | 'abundance_altar'
  | 'lighthouse'
  | 'divine_sanctuary'
  | 'volt_turret'
  | 'shock_pad'
  | 'plasma_katana'
  | 'inferno_archfiend'
  | 'abyss_executioner'
  | 'demon_volt_spire'
  | 'hellgate_maw'
  | 'seraph_sniper'
  | 'archangel_blade'
  | 'cherub_prism'
  | 'heavenly_choir'
  | 'zeus_throne'
  | 'solaris_deity'
  | 'kronos_sanctum'
  | 'pantheon_vault';

export type SkillSlot = 1 | 2 | 3;

export type SkillKind =
  | 'burst_aoe'
  | 'pierce_shot'
  | 'whirlwind_slash'
  | 'chain_storm'
  | 'mass_debuff'
  | 'gold_surge'
  | 'support_overclock'
  | 'tower_heal'
  | 'ultimate_meteor'
  | 'ultimate_sniper'
  | 'ultimate_slash'
  | 'ultimate_storm'
  | 'ultimate_eclipse'
  | 'ultimate_treasury'
  | 'ultimate_sanctuary';

export interface UnitSkillDef {
  slot: SkillSlot;
  name: string;
  description: string;
  cooldown: number; // seconds
  kind: SkillKind;
  damageMult?: number;
  aoeRadius?: number;
  chainCount?: number;
  goldBonus?: number;
  towerHeal?: number;
  buffBoostPct?: number;
  duration?: number;
}

export interface UnitProgress {
  level: number; // 1..10
  transcendence: 0 | 1 | 2 | 3; // 0, I, II, III
  awakened: boolean;
  evolved: boolean;
}

export type ProgressionMaterialKey =
  | 'transcendence_stone'
  | 'stone_physical'
  | 'stone_fire'
  | 'stone_frost'
  | 'stone_poison'
  | 'stone_electric'
  | 'awakening_stone'
  | 'element_enhance_stone'
  | 'token_power'
  | 'token_speed'
  | 'token_wisdom';

export type MaterialInventory = Record<ProgressionMaterialKey, number>;

export interface TrapDefinition {
  id: string;
  name: string;
  evolvedName?: string;
  grade: UnitGrade;
  maxPlaceCount: number;
  category: TrapCategory;
  placement: PlacementRule;
  element: DamageElement;
  isAoe: boolean;
  aoeRadius?: number; // in grid tiles
  slashArcRad?: number; // fan sweep angle in radians for slash traps
  armorPierce?: boolean; // ignores enemy armor (sniper)
  critChance?: number; // 0..1
  critMultiplier?: number; // e.g. 2.0
  chainCount?: number; // extra chain hops for chain traps
  chainRange?: number; // search radius per hop in grid tiles
  debuffSpec?: DebuffSpec;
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
  shape: TrapShape;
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
  traits?: EnemyTrait[];
  armor?: number;       // physical damage reduction (0..0.6)
  magicResist?: number; // elemental damage reduction (0..0.6)
  regenPerSec?: number; // maxHp fraction healed per second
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

export type StageKind =
  | 'normal'
  | 'element_dungeon'
  | 'awakening_dungeon'
  | 'trial_power'
  | 'trial_speed'
  | 'trial_wisdom';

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
  difficulty?: number; // 1..12
  maxWaves?: number;
  stageKind?: StageKind;
  enemyHpScale?: number;
  enemySpeedScale?: number;
  dungeonElement?: DamageElement;
  rewardPreview?: string;
  transcendenceStoneDropBase?: number;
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

export interface ShopSlot {
  trapId: string;
  price: number;
  sold: boolean;
}

export interface ShopState {
  cycleId: number;
  nextRestockAt: number; // epoch ms
  slots: ShopSlot[];
}

export interface LastGameTrapStat {
  trapId: string;
  displayName: string;
  totalDamage: number;
  totalGoldEarned: number;
}

export interface LastGameResult {
  finishedAt: string;
  stageId: string;
  stageName: string;
  stageKind: StageKind | 'custom';
  mode: 'solo' | 'coop';
  victory: boolean;
  wavesCleared: number;
  maxWaves: number;
  lobbyGoldEarned: number;
  xpEarned: number;
  bossDrops: BossDropItem[];
  materialsEarned: Partial<MaterialInventory>;
  trapStats?: LastGameTrapStat[];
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
  tutorialCompleted: boolean;
  shop: ShopState;
  potions: {
    goldBoostCharges: number;
    xpBoostCharges: number;
    activeGoldBoost: boolean;
    activeXpBoost: boolean;
  };
  relics: Record<RelicType, number>;
  materials: MaterialInventory;
  unitProgress: Record<string, UnitProgress>;
  lastGameResult: LastGameResult | null;
}

export interface PlacedSkillCooldown {
  slot: SkillSlot;
  name: string;
  cooldown: number;
  remaining: number;
}

export interface PlacedTrapSnapshot {
  id: string;
  trapId: string;
  displayName: string;
  ownerId: string;
  ownerIndex: 0 | 1;
  gx: number;
  gy: number;
  materialTier: MaterialTier;
  targetMode: TrapTargetMode;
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
  progress: UnitProgress;
  awakenedElement?: AwakenedElement;
  skillCooldowns: PlacedSkillCooldown[];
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
  traits: EnemyTrait[];
  poisonRemaining: number;
  frostRemaining: number;
  burnRemaining: number;
  shockRemaining: number;
  meleeSlowRemaining: number;
  vulnRemaining: number;
  antiHealRemaining: number;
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
  kind:
    | 'aoe_ring'
    | 'hit'
    | 'gold_pop'
    | 'boss_spawn'
    | 'tower_hit'
    | 'slash_arc'
    | 'chain_lightning'
    | 'synergy_pop'
    | 'skill_cast'
    | 'ultimate_cast';
  x: number;
  y: number;
  toX?: number;
  toY?: number;
  radius: number;
  element: DamageElement;
  ttl: number;
  text?: string;
  angle?: number;
  arcSpan?: number;
  awakened?: boolean;
}

export interface NextWavePreview {
  wave: number;
  enemyNames: string[];
  traits: EnemyTrait[];
  isBoss: boolean;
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
  maxPlaceByTrap: Record<string, number>;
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
  nextWavePreview?: NextWavePreview;
  canCallNextWave: boolean;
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
  gameSpeed: 1 | 2 | 3;
  resultSummary?: {
    victory: boolean;
    wavesCleared: number;
    lobbyGoldEarned: number;
    xpEarned: number;
    bossDrops: BossDropItem[];
    materialsEarned?: Partial<MaterialInventory>;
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
  | { type: 'set_trap_target'; playerId: string; placedId: string; targetMode: TrapTargetMode }
  | { type: 'call_next_wave'; playerId: string }
  | { type: 'expand_trap_limit'; playerId: string }
  | { type: 'upgrade_tower'; playerId: string; stat: TowerUpgradeStat }
  | { type: 'set_speed'; playerId: string; speed: 1 | 2 | 3 };

export type ServerWsMessage =
  | { type: 'room_joined'; roomCode: string; playerId: string; playerIndex: 0 | 1 }
  | { type: 'snapshot'; snapshot: GameSnapshot }
  | { type: 'error'; message: string };
