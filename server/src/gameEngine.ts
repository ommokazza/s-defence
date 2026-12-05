import {
  AWAKENED_ELEMENT_META,
  BossDropItem,
  buildPathTileSet,
  computeStageClearMaterials,
  DamageElement,
  DebuffSpec,
  DEFAULT_UNIT_PROGRESS,
  ENEMY_MAP,
  EnemyTrait,
  GamePlayerState,
  GameSnapshot,
  getUnitDisplayName,
  getUnitSkills,
  getUnitStatMultipliers,
  getUpgradeCost,
  getWavePlan,
  MaterialInventory,
  MATERIALS,
  MaterialTier,
  NextWavePreview,
  normalizeUnitProgress,
  PlacedSkillCooldown,
  PlacedTrapSnapshot,
  PlayerProfile,
  ProgressionMaterialKey,
  RELICS,
  RelicType,
  rollBossDrop,
  rollBossTranscendenceStone,
  STAGE_MAP,
  StageDefinition,
  SupportBuffSpec,
  TowerStatsSnapshot,
  TowerUpgradeStat,
  TRAP_MAP,
  TrapDefinition,
  TrapTargetMode,
  UnitProgress,
  UnitSkillDef,
  validateCustomStage,
} from '@s-defence/shared';

interface InternalTrap {
  id: string;
  trapId: string;
  ownerId: string;
  ownerIndex: 0 | 1;
  gx: number;
  gy: number;
  materialTier: MaterialTier;
  targetMode: TrapTargetMode;
  investedGold: number;
  totalDamage: number;
  totalGoldEarned: number;
  cooldownTimer: number;
  incomeTimer: number;
  lastFireAt: number;
  skillTimers: Record<1 | 2 | 3, number>;
}

interface InternalEnemy {
  id: string;
  defId: string;
  name: string;
  style: GameSnapshot['enemies'][number]['style'];
  x: number;
  y: number;
  waypointIndex: number;
  hp: number;
  maxHp: number;
  speed: number;
  rewardGold: number;
  towerDamage: number;
  attackCooldown: number;
  attackTimer: number;
  isAttackingTower: boolean;
  isBoss: boolean;
  bossTier?: 'mid' | 'major' | 'final';
  traits: EnemyTrait[];
  armor: number;
  magicResist: number;
  regenPerSec: number;
  poisonRemaining: number;
  poisonDps: number;
  frostRemaining: number;
  burnRemaining: number;
  burnDps: number;
  shockRemaining: number;
  shockDps: number;
  stunRemaining: number;
  meleeSlowRemaining: number;
  vulnRemaining: number;
  vulnPct: number;
  debuffSlowRemaining: number;
  debuffSlowPct: number;
  antiHealRemaining: number;
  dotTickTimer: number;
}

interface InternalProjectile {
  id: string;
  ownerId: string;
  trapId: string;
  sourceTrapInternalId: string;
  sourceKind: 'trap' | 'tower';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  targetEnemyId: string;
  damage: number;
  element: DamageElement;
  isAoe: boolean;
  aoeRadius: number;
  armorPierce?: boolean;
  isCrit?: boolean;
  debuffSpec?: DebuffSpec;
  awakened?: boolean;
  progress: number;
}

interface InternalEffect {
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

interface SpawnQueueItem {
  enemyId: string;
  hpMultiplier: number;
  delay: number;
}

export class GameEngine {
  public readonly roomCode: string;
  public readonly stage: StageDefinition;
  public readonly mode: 'solo' | 'coop';
  private readonly pathSet: Set<string>;

  public status: 'lobby' | 'playing' | 'victory' | 'defeat' = 'lobby';
  public phase: 'prep' | 'combat' = 'prep';
  public prepRemaining: number;
  public wave = 0;
  public readonly maxWaves: number;
  public wave50ExpandUnlocked = false;
  public towerHp: number;
  public towerMaxHp: number;
  public towerAttackLevel = 0;
  public towerSpeedLevel = 0;
  public towerHpLevel = 0;
  private readonly towerMaxUpgradeLevel = 10;
  private towerCooldownTimer = 0;
  public gameSpeed: 1 | 2 | 3 = 1;

  public players: GamePlayerState[] = [];
  private playerRelics: Record<string, Record<RelicType, number>> = {};
  private playerUnitProgress: Record<string, Record<string, UnitProgress>> = {};
  private traps: InternalTrap[] = [];
  private enemies: InternalEnemy[] = [];
  private projectiles: InternalProjectile[] = [];
  private effects: InternalEffect[] = [];
  private spawnQueue: SpawnQueueItem[] = [];
  private bossDropsEarned: BossDropItem[] = [];
  private bossMaterialsEarned: Partial<MaterialInventory> = {};

  private passiveGoldTimer = 0;
  private spawnTimer = 0;
  private waveClearDelay = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private elapsedTime = 0;
  private nextIdCounter = 1;
  private onFinish?: (snapshot: GameSnapshot) => void;
  private finishedNotified = false;

  constructor(
    roomCode: string,
    stageId: string,
    mode: 'solo' | 'coop',
    onFinish?: (snapshot: GameSnapshot) => void,
    customStage?: StageDefinition
  ) {
    this.roomCode = roomCode;
    this.stage = customStage
      ? validateCustomStage(customStage)
      : STAGE_MAP[stageId] || STAGE_MAP['stage_1'];
    this.maxWaves = this.stage.maxWaves ?? 50;
    this.mode = mode;
    this.pathSet = buildPathTileSet(this.stage.waypoints);
    this.prepRemaining = this.stage.prepSeconds;
    this.towerMaxHp = this.stage.towerMaxHp;
    this.towerHp = this.stage.towerMaxHp;
    this.onFinish = onFinish;
  }

  private nextId(prefix: string): string {
    return `${prefix}_${this.nextIdCounter++}`;
  }

  private getTrapProgress(playerId: string, trapId: string): UnitProgress {
    return this.playerUnitProgress[playerId]?.[trapId] ?? DEFAULT_UNIT_PROGRESS;
  }

  private buildMaxPlaceMap(playerId: string, deckIds: string[], extraPurchased: number): Record<string, number> {
    const map: Record<string, number> = {};
    for (const id of deckIds) {
      const def = TRAP_MAP[id];
      if (!def) continue;
      const prog = this.getTrapProgress(playerId, id);
      map[id] = def.maxPlaceCount + (prog.awakened ? 1 : 0) + extraPurchased;
    }
    return map;
  }

  public addPlayer(profile: PlayerProfile): GamePlayerState {
    const existing = this.players.find((p) => p.playerId === profile.id);
    if (existing) return existing;
    if (this.players.length >= (this.mode === 'solo' ? 1 : 2)) {
      throw new Error('방이 가득 찼습니다.');
    }
    const idx = this.players.length as 0 | 1;
    const bonusGold = (profile.relics.start_gold_flat || 0) * RELICS.start_gold_flat.bonusPerStack;
    const progMap: Record<string, UnitProgress> = {};
    for (const [tid, p] of Object.entries(profile.unitProgress || {})) {
      progMap[tid] = normalizeUnitProgress(p);
    }
    this.playerUnitProgress[profile.id] = progMap;
    this.playerRelics[profile.id] = { ...profile.relics };

    const state: GamePlayerState = {
      playerId: profile.id,
      nickname: profile.nickname,
      playerIndex: idx,
      gold: this.stage.startGold + bonusGold,
      trapCount: 0,
      trapLimit: this.stage.baseTrapLimit,
      placedCountByTrap: {},
      maxPlaceByTrap: this.buildMaxPlaceMap(profile.id, profile.deckTrapIds, 0),
      extraLimitPurchased: 0,
      deckTrapIds: [...profile.deckTrapIds],
      ready: true,
    };
    this.players.push(state);
    return state;
  }

  public startGame(): void {
    if (this.status !== 'lobby') return;
    if (this.mode === 'coop' && this.players.length < 2) {
      throw new Error('2인 협동 모드는 2명이 모두 입장해야 시작할 수 있습니다.');
    }
    this.status = 'playing';
    this.phase = 'prep';
    this.prepRemaining = this.stage.prepSeconds;
    this.wave = 0;
    this.bannerText = `준비 시간 ${this.stage.prepSeconds}초! 함정을 배치하세요 (조기 시작 시 보너스 골드!)`;
    this.bannerTimer = 4.5;
  }

  public setSpeed(speed: 1 | 2 | 3): void {
    if (speed === 1 || speed === 2 || speed === 3) {
      this.gameSpeed = speed;
    }
  }

  public placeTrap(playerId: string, trapId: string, gx: number, gy: number): void {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    const player = this.players.find((p) => p.playerId === playerId);
    if (!player) throw new Error('플레이어를 찾을 수 없습니다.');
    if (!player.deckTrapIds.includes(trapId)) {
      throw new Error('덱에 편성된 함정만 설치할 수 있습니다.');
    }
    const def = TRAP_MAP[trapId];
    if (!def) throw new Error('존재하지 않는 함정입니다.');

    if (gx < 0 || gx >= this.stage.cols || gy < 0 || gy >= this.stage.rows) {
      throw new Error('맵 범위를 벗어났습니다.');
    }
    const isPath = this.pathSet.has(`${gx},${gy}`);
    if (def.placement === 'path' && !isPath) {
      throw new Error('근거리 함정은 적 이동 경로 위에만 설치할 수 있습니다.');
    }
    if (def.placement === 'ground' && isPath) {
      throw new Error('원거리·베기·저격·연쇄·약화·경제·지원 함정은 경로 밖 타일에만 설치할 수 있습니다.');
    }
    if (this.traps.some((t) => t.gx === gx && t.gy === gy)) {
      throw new Error('이미 다른 함정이 설치된 위치입니다.');
    }
    const prog = this.getTrapProgress(playerId, trapId);
    const currentForTrap = player.placedCountByTrap[trapId] || 0;
    const maxForTrap = def.maxPlaceCount + (prog.awakened ? 1 : 0) + player.extraLimitPurchased;
    if (currentForTrap >= maxForTrap) {
      throw new Error(`${getUnitDisplayName(def, prog)}의 최대 설치 한도(${maxForTrap}개)에 도달했습니다.`);
    }
    if (player.gold < def.cost) {
      throw new Error('골드가 부족합니다.');
    }

    const skills = getUnitSkills(def);
    const mults = getUnitStatMultipliers(prog, def.category);

    player.gold -= def.cost;
    player.trapCount += 1;
    player.placedCountByTrap[trapId] = currentForTrap + 1;
    this.traps.push({
      id: this.nextId('trap'),
      trapId,
      ownerId: playerId,
      ownerIndex: player.playerIndex,
      gx,
      gy,
      materialTier: 1,
      targetMode: def.category === 'sniper' ? 'strong' : 'first',
      investedGold: def.cost,
      totalDamage: 0,
      totalGoldEarned: 0,
      cooldownTimer: 0,
      incomeTimer: def.incomeInterval || 4.0,
      lastFireAt: -10,
      skillTimers: {
        1: Number((skills[0].cooldown * mults.skillCooldownMult * 0.45).toFixed(2)),
        2: Number((skills[1].cooldown * mults.skillCooldownMult * 0.55).toFixed(2)),
        3: Number((skills[2].cooldown * mults.skillCooldownMult * 0.65).toFixed(2)),
      },
    });
  }

  public setTrapTargetMode(playerId: string, placedId: string, targetMode: TrapTargetMode): void {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    const trap = this.traps.find((t) => t.id === placedId);
    if (!trap) throw new Error('함정을 찾을 수 없습니다.');
    if (trap.ownerId !== playerId) throw new Error('본인의 함정만 타겟팅을 변경할 수 있습니다.');
    const allowed: TrapTargetMode[] = ['first', 'strong', 'weak', 'fast'];
    if (!allowed.includes(targetMode)) throw new Error('잘못된 타겟팅 모드입니다.');
    trap.targetMode = targetMode;
  }

  public canCallNextWave(): boolean {
    if (this.status !== 'playing') return false;
    if (this.wave >= this.maxWaves) return false;
    if (this.phase === 'prep') return true;
    return this.phase === 'combat' && this.spawnQueue.length === 0 && this.enemies.length === 0;
  }

  public callNextWave(playerId: string): number {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    const player = this.players.find((p) => p.playerId === playerId);
    if (!player) throw new Error('플레이어를 찾을 수 없습니다.');
    if (!this.canCallNextWave()) {
      throw new Error('지금은 다음 웨이브를 조기 호출할 수 없습니다.');
    }

    let bonus = 15;
    if (this.phase === 'prep') {
      bonus = Math.max(10, Math.min(35, Math.round(10 + this.prepRemaining * 1.6)));
      this.prepRemaining = 0;
      this.phase = 'combat';
      this.passiveGoldTimer = 0;
    } else {
      this.waveClearDelay = 0;
    }

    for (const p of this.players) {
      p.gold += bonus;
    }
    this.startNextWave();
    this.bannerText = `Wave ${this.wave} 조기 시작! (+${bonus}G 보너스)`;
    this.bannerTimer = 3.0;
    return bonus;
  }

  public upgradeTrap(playerId: string, placedId: string): void {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    const trap = this.traps.find((t) => t.id === placedId);
    if (!trap) throw new Error('함정을 찾을 수 없습니다.');
    if (trap.ownerId !== playerId) throw new Error('본인의 함정만 업그레이드할 수 있습니다.');
    const def = TRAP_MAP[trap.trapId];
    const cost = getUpgradeCost(def, trap.materialTier);
    if (cost === null) throw new Error('이미 최고 단계(무지개)입니다.');

    const player = this.players.find((p) => p.playerId === playerId)!;
    if (player.gold < cost) throw new Error('업그레이드 골드가 부족합니다.');

    player.gold -= cost;
    trap.investedGold += cost;
    trap.materialTier = (trap.materialTier + 1) as MaterialTier;
  }

  public sellTrap(playerId: string, placedId: string): void {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    const idx = this.traps.findIndex((t) => t.id === placedId);
    if (idx === -1) throw new Error('함정을 찾을 수 없습니다.');
    const trap = this.traps[idx];
    if (trap.ownerId !== playerId) throw new Error('본인의 함정만 판매할 수 있습니다.');

    const player = this.players.find((p) => p.playerId === playerId)!;
    const refund = Math.round(trap.investedGold * 0.7);
    player.gold += refund;
    player.trapCount = Math.max(0, player.trapCount - 1);
    player.placedCountByTrap[trap.trapId] = Math.max(
      0,
      (player.placedCountByTrap[trap.trapId] || 1) - 1
    );
    this.traps.splice(idx, 1);
  }

  public expandTrapLimit(playerId: string): void {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    if (!this.wave50ExpandUnlocked) {
      throw new Error('50 웨이브 도달 시에만 설치 한도를 확장할 수 있습니다.');
    }
    const player = this.players.find((p) => p.playerId === playerId);
    if (!player) throw new Error('플레이어를 찾을 수 없습니다.');
    if (player.extraLimitPurchased >= this.stage.wave50MaxExtraLimit) {
      throw new Error('최대 확장 한도에 도달했습니다.');
    }
    if (player.gold < this.stage.wave50ExpandCost) {
      throw new Error('골드가 부족합니다.');
    }
    player.gold -= this.stage.wave50ExpandCost;
    player.extraLimitPurchased += 1;
    player.trapLimit += 1;
    player.maxPlaceByTrap = this.buildMaxPlaceMap(
      playerId,
      player.deckTrapIds,
      player.extraLimitPurchased
    );
  }

  public getTowerStats(): TowerStatsSnapshot {
    const maxLevel = this.towerMaxUpgradeLevel;
    return {
      attackLevel: this.towerAttackLevel,
      speedLevel: this.towerSpeedLevel,
      hpLevel: this.towerHpLevel,
      maxLevel,
      attack: 16 + this.towerAttackLevel * 10,
      cooldown: Number((1.15 / (1 + this.towerSpeedLevel * 0.14)).toFixed(2)),
      range: 3.4,
      upgradeCosts: {
        attack: this.towerAttackLevel >= maxLevel ? null : 100 + this.towerAttackLevel * 75,
        speed: this.towerSpeedLevel >= maxLevel ? null : 100 + this.towerSpeedLevel * 75,
        hp: this.towerHpLevel >= maxLevel ? null : 110 + this.towerHpLevel * 85,
      },
    };
  }

  public upgradeTower(playerId: string, stat: TowerUpgradeStat): void {
    if (this.status !== 'playing') throw new Error('게임 진행 중이 아닙니다.');
    const player = this.players.find((p) => p.playerId === playerId);
    if (!player) throw new Error('플레이어를 찾을 수 없습니다.');

    const stats = this.getTowerStats();
    const cost = stats.upgradeCosts[stat];
    if (cost === null) throw new Error('이미 타워 최대 업그레이드 단계입니다.');
    if (player.gold < cost) throw new Error('골드가 부족합니다.');

    player.gold -= cost;
    if (stat === 'attack') {
      this.towerAttackLevel += 1;
    } else if (stat === 'speed') {
      this.towerSpeedLevel += 1;
    } else if (stat === 'hp') {
      this.towerHpLevel += 1;
      this.towerMaxHp += 60;
      this.towerHp = Math.min(this.towerMaxHp, this.towerHp + 60);
    }
  }

  private computeAppliedBuffs(trap: InternalTrap): SupportBuffSpec {
    const def = TRAP_MAP[trap.trapId];
    // Support traps CANNOT buff other support traps
    if (def.category === 'support') return {};

    const total: SupportBuffSpec = {};
    for (const other of this.traps) {
      if (other.id === trap.id) continue;
      const otherDef = TRAP_MAP[other.trapId];
      if (otherDef.category !== 'support' || !otherDef.supportBuff) continue;

      const dist = Math.hypot(other.gx - trap.gx, other.gy - trap.gy);
      const supportMatMult = MATERIALS[other.materialTier].statMultiplier;
      const otherProg = this.getTrapProgress(other.ownerId, other.trapId);
      const otherMults = getUnitStatMultipliers(otherProg, 'support');
      const relicMult =
        1 +
        ((this.playerRelics[other.ownerId]?.support_power_pct || 0) *
          RELICS.support_power_pct.bonusPerStack) /
          100;
      const effectiveSupportRange =
        otherDef.baseRange + (other.materialTier - 1) * 0.15 + otherMults.rangeBonus;

      if (dist <= effectiveSupportRange) {
        const tierFactor = (1 + (supportMatMult - 1) * 0.28) * relicMult * otherMults.powerMult;
        if (otherDef.supportBuff.attackPct) {
          total.attackPct = (total.attackPct || 0) + otherDef.supportBuff.attackPct * tierFactor;
        }
        if (otherDef.supportBuff.speedPct) {
          total.speedPct = (total.speedPct || 0) + otherDef.supportBuff.speedPct * tierFactor;
        }
        if (otherDef.supportBuff.rangePct) {
          total.rangePct = (total.rangePct || 0) + otherDef.supportBuff.rangePct * tierFactor;
        }
        if (otherDef.supportBuff.economyPct) {
          total.economyPct = (total.economyPct || 0) + otherDef.supportBuff.economyPct * tierFactor;
        }
      }
    }
    return total;
  }

  private getEffectiveStats(trap: InternalTrap) {
    const def = TRAP_MAP[trap.trapId];
    const prog = this.getTrapProgress(trap.ownerId, trap.trapId);
    const mults = getUnitStatMultipliers(prog, def.category);
    const matMult = MATERIALS[trap.materialTier].statMultiplier;
    const buffs = this.computeAppliedBuffs(trap);
    const relics = this.playerRelics[trap.ownerId] || {};

    let relicDmgMult = 1;
    if (
      def.category === 'ranged' ||
      def.category === 'sniper' ||
      def.category === 'chain' ||
      def.category === 'debuff'
    ) {
      relicDmgMult += ((relics.ranged_dmg_pct || 0) * RELICS.ranged_dmg_pct.bonusPerStack) / 100;
    } else if (def.category === 'melee' || def.category === 'slash') {
      relicDmgMult += ((relics.melee_dmg_pct || 0) * RELICS.melee_dmg_pct.bonusPerStack) / 100;
    }

    const relicEcoMult =
      1 + ((relics.economy_gain_pct || 0) * RELICS.economy_gain_pct.bonusPerStack) / 100;

    const effectiveDamage = Math.round(
      def.baseDamage * matMult * mults.powerMult * (1 + (buffs.attackPct || 0)) * relicDmgMult
    );
    const effectiveCooldown = Math.max(
      0.16,
      def.baseCooldown / ((1 + (buffs.speedPct || 0)) * mults.speedMult)
    );
    const effectiveRange = Number(
      (
        (def.baseRange + (trap.materialTier - 1) * 0.12 + mults.rangeBonus) *
        (1 + (buffs.rangePct || 0))
      ).toFixed(2)
    );
    const effectiveIncome = def.baseIncome
      ? Math.round(def.baseIncome * matMult * mults.powerMult * (1 + (buffs.economyPct || 0)) * relicEcoMult)
      : 0;

    return {
      effectiveDamage,
      effectiveCooldown,
      effectiveRange,
      effectiveIncome,
      appliedBuffs: buffs,
      progress: prog,
      mults,
    };
  }

  private getNextWavePreview(): NextWavePreview | undefined {
    const nextWave = this.wave + 1;
    if (nextWave > this.maxWaves) return undefined;
    const plan = getWavePlan(nextWave, Math.max(1, this.players.length), this.stage);
    const names = new Set<string>();
    const traits = new Set<EnemyTrait>();
    let isBoss = false;
    for (const entry of plan.entries) {
      const def = ENEMY_MAP[entry.enemyId];
      if (!def) continue;
      names.add(def.name);
      if (def.isBoss) isBoss = true;
      for (const tr of def.traits || []) traits.add(tr);
    }
    return {
      wave: nextWave,
      enemyNames: Array.from(names),
      traits: Array.from(traits),
      isBoss,
    };
  }

  private startNextWave(): void {
    this.wave += 1;
    if (this.wave === 50) {
      this.wave50ExpandUnlocked = true;
    }
    const plan = getWavePlan(this.wave, this.players.length, this.stage);
    this.spawnQueue = [];
    for (const entry of plan.entries) {
      for (let i = 0; i < entry.count; i++) {
        this.spawnQueue.push({
          enemyId: entry.enemyId,
          hpMultiplier: entry.hpMultiplier,
          delay: entry.interval,
        });
      }
    }
    this.spawnTimer = 0.2;
    if (plan.bossNotice) {
      this.bannerText = plan.bossNotice;
      this.bannerTimer = 5.0;
    } else {
      this.bannerText = `Wave ${this.wave} 시작!`;
      this.bannerTimer = 2.5;
    }
  }

  public step(rawDt: number): void {
    if (this.status !== 'playing') return;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    for (let s = 0; s < this.gameSpeed; s++) {
      if (this.status !== 'playing') break;
      this.stepSubTick(rawDt);
    }
  }

  private stepSubTick(dt: number): void {
    this.elapsedTime += dt;

    // Effects decay
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].ttl -= dt;
      if (this.effects[i].ttl <= 0) this.effects.splice(i, 1);
    }

    // Phase: 15s prep (NO passive gold, NO spawns)
    if (this.phase === 'prep') {
      this.prepRemaining = Math.max(0, this.prepRemaining - dt);
      if (this.prepRemaining <= 0) {
        this.phase = 'combat';
        this.passiveGoldTimer = 0;
        this.startNextWave();
      }
      return;
    }

    // Combat phase: +1 gold per 1 second
    this.passiveGoldTimer += dt;
    while (this.passiveGoldTimer >= 1.0) {
      this.passiveGoldTimer -= 1.0;
      for (const p of this.players) {
        p.gold += 1;
      }
    }

    // Wave spawning
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.enemyId, next.hpMultiplier);
        this.spawnTimer = this.spawnQueue.length > 0 ? this.spawnQueue[0].delay : 0;
      }
    } else if (this.enemies.length === 0) {
      if (this.wave >= this.maxWaves) {
        this.finishGame(true);
        return;
      }
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 2.5) {
        this.waveClearDelay = 0;
        this.startNextWave();
      }
    }

    this.stepTraps(dt);
    this.stepTower(dt);
    this.stepProjectiles(dt);
    this.stepEnemies(dt);

    if (this.towerHp <= 0) {
      this.towerHp = 0;
      this.finishGame(false);
    }
  }

  private spawnEnemy(enemyId: string, hpMultiplier: number): void {
    const def = ENEMY_MAP[enemyId];
    if (!def) return;
    const start = this.stage.waypoints[0];
    const maxHp = Math.round(def.baseHp * hpMultiplier);
    const speedScale = this.stage.enemySpeedScale ?? 1.0;
    this.enemies.push({
      id: this.nextId('mob'),
      defId: def.id,
      name: def.name,
      style: def.style,
      x: start.x,
      y: start.y,
      waypointIndex: 1,
      hp: maxHp,
      maxHp,
      speed: def.speed * speedScale,
      rewardGold: def.rewardGold,
      towerDamage: def.towerDamage,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.35,
      isAttackingTower: false,
      isBoss: def.isBoss,
      bossTier: def.bossTier,
      traits: [...(def.traits || [])],
      armor: def.armor ?? 0,
      magicResist: def.magicResist ?? 0,
      regenPerSec: def.regenPerSec ?? 0,
      poisonRemaining: 0,
      poisonDps: 0,
      frostRemaining: 0,
      burnRemaining: 0,
      burnDps: 0,
      shockRemaining: 0,
      shockDps: 0,
      stunRemaining: 0,
      meleeSlowRemaining: 0,
      vulnRemaining: 0,
      vulnPct: 0,
      debuffSlowRemaining: 0,
      debuffSlowPct: 0,
      antiHealRemaining: 0,
      dotTickTimer: 0.5,
    });
    if (def.isBoss) {
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'boss_spawn',
        x: start.x,
        y: start.y,
        radius: 1.5,
        element: 'fire',
        ttl: 1.2,
      });
    }
  }

  private stepTraps(dt: number): void {
    for (const trap of this.traps) {
      const def = TRAP_MAP[trap.trapId];
      const stats = this.getEffectiveStats(trap);

      this.stepTrapSkills(trap, def, stats, dt);

      if (def.category === 'economy') {
        trap.incomeTimer -= dt;
        if (trap.incomeTimer <= 0) {
          trap.incomeTimer += def.incomeInterval || 4.0;
          const owner = this.players.find((p) => p.playerId === trap.ownerId);
          if (owner && stats.effectiveIncome > 0) {
            owner.gold += stats.effectiveIncome;
            trap.totalGoldEarned += stats.effectiveIncome;
            this.effects.push({
              id: this.nextId('fx'),
              kind: 'gold_pop',
              x: trap.gx,
              y: trap.gy - 0.3,
              radius: 0.4,
              element: 'physical',
              ttl: 0.8,
              text: `+${stats.effectiveIncome}G`,
            });
          }
        }
        continue;
      }

      if (def.category === 'support') continue;

      trap.cooldownTimer = Math.max(0, trap.cooldownTimer - dt);
      if (trap.cooldownTimer > 0) continue;

      if (def.category === 'ranged' || def.category === 'sniper' || def.category === 'debuff') {
        const target = this.findTargetInRange(
          trap.gx,
          trap.gy,
          stats.effectiveRange,
          trap.targetMode
        );
        if (target) {
          trap.cooldownTimer = stats.effectiveCooldown;
          trap.lastFireAt = this.elapsedTime;
          let dmg = stats.effectiveDamage;
          let isCrit = false;
          if (def.critChance && Math.random() < def.critChance) {
            dmg = Math.round(dmg * (def.critMultiplier ?? 2.0));
            isCrit = true;
          }
          this.projectiles.push({
            id: this.nextId('proj'),
            ownerId: trap.ownerId,
            trapId: trap.trapId,
            sourceTrapInternalId: trap.id,
            sourceKind: 'trap',
            fromX: trap.gx,
            fromY: trap.gy,
            toX: target.x,
            toY: target.y,
            targetEnemyId: target.id,
            damage: dmg,
            element: def.element,
            isAoe: def.isAoe,
            aoeRadius: def.aoeRadius || 1.2,
            armorPierce: def.armorPierce,
            isCrit,
            debuffSpec: def.debuffSpec,
            awakened: stats.progress.awakened,
            progress: 0,
          });
        }
      } else if (def.category === 'chain') {
        const primary = this.findTargetInRange(
          trap.gx,
          trap.gy,
          stats.effectiveRange,
          trap.targetMode
        );
        if (primary) {
          trap.cooldownTimer = stats.effectiveCooldown;
          trap.lastFireAt = this.elapsedTime;
          const maxHits = 1 + (def.chainCount ?? 3);
          const hopRange = def.chainRange ?? 2.4;
          const hitIds = new Set<string>();

          let current: InternalEnemy | null = primary;
          let prevX = trap.gx;
          let prevY = trap.gy;

          for (let hop = 0; hop < maxHits && current; hop++) {
            hitIds.add(current.id);
            const hopMult = Math.max(0.55, 1 - hop * 0.12);
            const hopDamage = Math.max(1, Math.round(stats.effectiveDamage * hopMult));
            this.applyDamageToEnemy(current, hopDamage, def.element, trap, {
              awakened: stats.progress.awakened,
            });
            this.effects.push({
              id: this.nextId('fx'),
              kind: 'chain_lightning',
              x: prevX,
              y: prevY,
              toX: current.x,
              toY: current.y,
              radius: 0.3,
              element: def.element,
              ttl: 0.28,
            });
            prevX = current.x;
            prevY = current.y;

            let nextTarget: InternalEnemy | null = null;
            let bestDist = Infinity;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || hitIds.has(cand.id)) continue;
              const d = Math.hypot(cand.x - prevX, cand.y - prevY);
              if (d <= hopRange && d < bestDist) {
                bestDist = d;
                nextTarget = cand;
              }
            }
            current = nextTarget;
          }
        }
      } else if (def.category === 'melee') {
        const inRange = this.enemies.filter(
          (e) => Math.hypot(e.x - trap.gx, e.y - trap.gy) <= stats.effectiveRange
        );
        if (inRange.length > 0) {
          trap.cooldownTimer = stats.effectiveCooldown;
          trap.lastFireAt = this.elapsedTime;
          const targets = def.isAoe ? inRange : [inRange[0]];
          for (const e of targets) {
            this.applyDamageToEnemy(e, stats.effectiveDamage, def.element, trap, {
              awakened: stats.progress.awakened,
            });
          }
          if (def.isAoe) {
            this.effects.push({
              id: this.nextId('fx'),
              kind: 'aoe_ring',
              x: trap.gx,
              y: trap.gy,
              radius: def.aoeRadius || stats.effectiveRange,
              element: def.element,
              ttl: 0.35,
            });
          } else {
            for (const e of targets) {
              this.effects.push({
                id: this.nextId('fx'),
                kind: 'hit',
                x: e.x,
                y: e.y,
                radius: 0.4,
                element: def.element,
                ttl: 0.25,
              });
            }
          }
        }
      } else if (def.category === 'slash') {
        const primary = this.findTargetInRange(
          trap.gx,
          trap.gy,
          stats.effectiveRange,
          trap.targetMode
        );
        if (primary) {
          trap.cooldownTimer = stats.effectiveCooldown;
          trap.lastFireAt = this.elapsedTime;
          const aimAngle = Math.atan2(primary.y - trap.gy, primary.x - trap.gx);
          const arcSpan = def.slashArcRad ?? 1.9;
          const halfArc = arcSpan / 2;
          const targets = this.enemies.filter((e) => {
            const dx = e.x - trap.gx;
            const dy = e.y - trap.gy;
            const dist = Math.hypot(dx, dy);
            if (dist > stats.effectiveRange) return false;
            if (dist <= 0.45) return true;
            const diff = Math.atan2(
              Math.sin(Math.atan2(dy, dx) - aimAngle),
              Math.cos(Math.atan2(dy, dx) - aimAngle)
            );
            return Math.abs(diff) <= halfArc;
          });
          for (const e of targets) {
            this.applyDamageToEnemy(e, stats.effectiveDamage, def.element, trap, {
              awakened: stats.progress.awakened,
            });
            this.effects.push({
              id: this.nextId('fx'),
              kind: 'hit',
              x: e.x,
              y: e.y,
              radius: 0.38,
              element: def.element,
              ttl: 0.24,
            });
          }
          this.effects.push({
            id: this.nextId('fx'),
            kind: 'slash_arc',
            x: trap.gx,
            y: trap.gy,
            radius: stats.effectiveRange,
            element: def.element,
            ttl: 0.32,
            angle: aimAngle,
            arcSpan,
            awakened: stats.progress.awakened,
          });
        }
      }
    }
  }

  private stepTrapSkills(
    trap: InternalTrap,
    def: TrapDefinition,
    stats: ReturnType<GameEngine['getEffectiveStats']>,
    dt: number
  ): void {
    const prog = stats.progress;
    const unlockedSlots: Array<1 | 2 | 3> = [];
    if (prog.transcendence >= 1) unlockedSlots.push(1);
    if (prog.transcendence >= 2) unlockedSlots.push(2);
    if (prog.evolved) unlockedSlots.push(3);
    if (unlockedSlots.length === 0) return;

    const skills = getUnitSkills(def);
    for (const slot of unlockedSlots) {
      trap.skillTimers[slot] = Math.max(0, trap.skillTimers[slot] - dt);
      if (trap.skillTimers[slot] > 0) continue;

      const skill = skills[slot - 1];
      const executed = this.executeTrapSkill(trap, def, stats, skill);
      if (executed) {
        trap.skillTimers[slot] = Number(
          (skill.cooldown * stats.mults.skillCooldownMult).toFixed(2)
        );
      }
    }
  }

  private executeTrapSkill(
    trap: InternalTrap,
    def: TrapDefinition,
    stats: ReturnType<GameEngine['getEffectiveStats']>,
    skill: UnitSkillDef
  ): boolean {
    const prog = stats.progress;
    const isUlt = skill.slot === 3;
    const skillDmg = Math.max(
      1,
      Math.round(stats.effectiveDamage * (skill.damageMult ?? 2.2) * stats.mults.skillPowerMult)
    );
    const radiusBoost = (prog.transcendence >= 3 ? 1.2 : 1) * (prog.awakened ? 1.15 : 1);
    const aoeRadius = (skill.aoeRadius ?? 2.0) * radiusBoost;

    if (skill.kind === 'gold_surge' || skill.kind === 'ultimate_treasury') {
      const owner = this.players.find((p) => p.playerId === trap.ownerId);
      if (!owner) return false;
      const bonusGold = Math.max(
        10,
        Math.round(stats.effectiveIncome * (skill.goldBonus ?? 1.8) * stats.mults.skillPowerMult)
      );
      owner.gold += bonusGold;
      trap.totalGoldEarned += bonusGold;
      if (skill.towerHeal) {
        this.towerHp = Math.min(this.towerMaxHp, this.towerHp + skill.towerHeal);
      }
      this.effects.push({
        id: this.nextId('fx'),
        kind: isUlt ? 'ultimate_cast' : 'skill_cast',
        x: trap.gx,
        y: trap.gy,
        radius: isUlt ? 2.0 : 1.2,
        element: def.element,
        ttl: isUlt ? 0.8 : 0.55,
        text: `${skill.name} +${bonusGold}G`,
        awakened: prog.awakened,
      });
      return true;
    }

    if (skill.kind === 'support_overclock' || skill.kind === 'tower_heal' || skill.kind === 'ultimate_sanctuary') {
      if (skill.goldBonus) {
        const owner = this.players.find((p) => p.playerId === trap.ownerId);
        if (owner) owner.gold += skill.goldBonus;
      }
      if (skill.towerHeal) {
        this.towerHp = Math.min(this.towerMaxHp, this.towerHp + skill.towerHeal);
      }
      if (skill.buffBoostPct) {
        const cdReduce = skill.buffBoostPct;
        for (const other of this.traps) {
          if (other.id === trap.id) continue;
          if (skill.kind === 'ultimate_sanctuary' || Math.hypot(other.gx - trap.gx, other.gy - trap.gy) <= stats.effectiveRange) {
            other.skillTimers[1] = Math.max(0, other.skillTimers[1] - cdReduce);
            other.skillTimers[2] = Math.max(0, other.skillTimers[2] - cdReduce);
            other.skillTimers[3] = Math.max(0, other.skillTimers[3] - cdReduce);
          }
        }
      }
      if (skill.damageMult) {
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - trap.gx, e.y - trap.gy) <= stats.effectiveRange) {
            this.applyDamageToEnemy(e, Math.round(120 * stats.mults.skillPowerMult), 'fire', trap, {
              awakened: prog.awakened,
            });
          }
        }
      }
      this.effects.push({
        id: this.nextId('fx'),
        kind: isUlt ? 'ultimate_cast' : 'skill_cast',
        x: trap.gx,
        y: trap.gy,
        radius: stats.effectiveRange,
        element: def.element,
        ttl: isUlt ? 0.85 : 0.55,
        text: skill.name,
        awakened: prog.awakened,
      });
      return true;
    }

    const searchRange = isUlt ? Math.max(stats.effectiveRange, 6.0) : stats.effectiveRange;
    const primary = this.findTargetInRange(trap.gx, trap.gy, searchRange, trap.targetMode);
    if (!primary) return false;

    trap.lastFireAt = this.elapsedTime;

    if (skill.kind === 'pierce_shot' || skill.kind === 'ultimate_sniper') {
      const shotCount = skill.chainCount ?? 1;
      const targets = this.enemies
        .filter((e) => e.hp > 0 && Math.hypot(e.x - trap.gx, e.y - trap.gy) <= searchRange)
        .sort((a, b) => b.hp - a.hp)
        .slice(0, shotCount);
      for (const t of targets) {
        this.applyDamageToEnemy(t, skillDmg, def.element, trap, {
          armorPierce: true,
          isCrit: true,
          awakened: prog.awakened,
        });
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'chain_lightning',
          x: trap.gx,
          y: trap.gy,
          toX: t.x,
          toY: t.y,
          radius: 0.4,
          element: def.element,
          ttl: 0.35,
          awakened: prog.awakened,
        });
        if (skill.aoeRadius) {
          for (const sub of this.enemies) {
            if (sub.id !== t.id && sub.hp > 0 && Math.hypot(sub.x - t.x, sub.y - t.y) <= skill.aoeRadius) {
              this.applyDamageToEnemy(sub, Math.round(skillDmg * 0.55), def.element, trap, {
                awakened: prog.awakened,
              });
            }
          }
        }
      }
      this.effects.push({
        id: this.nextId('fx'),
        kind: isUlt ? 'ultimate_cast' : 'skill_cast',
        x: primary.x,
        y: primary.y,
        radius: isUlt ? 2.2 : 1.1,
        element: def.element,
        ttl: isUlt ? 0.85 : 0.55,
        text: skill.name,
        awakened: prog.awakened,
      });
      return true;
    }

    if (skill.kind === 'chain_storm' || skill.kind === 'ultimate_storm') {
      const maxHits = skill.chainCount ?? 6;
      const hitIds = new Set<string>();
      let cur: InternalEnemy | null = primary;
      let px = trap.gx;
      let py = trap.gy;
      for (let i = 0; i < maxHits && cur; i++) {
        hitIds.add(cur.id);
        this.applyDamageToEnemy(cur, skillDmg, def.element, trap, {
          awakened: prog.awakened,
        });
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'chain_lightning',
          x: px,
          y: py,
          toX: cur.x,
          toY: cur.y,
          radius: 0.35,
          element: def.element,
          ttl: 0.35,
          awakened: prog.awakened,
        });
        px = cur.x;
        py = cur.y;
        cur =
          this.enemies.find(
            (cand) =>
              cand.hp > 0 &&
              !hitIds.has(cand.id) &&
              Math.hypot(cand.x - px, cand.y - py) <= 3.6
          ) ?? null;
      }
      this.effects.push({
        id: this.nextId('fx'),
        kind: isUlt ? 'ultimate_cast' : 'skill_cast',
        x: trap.gx,
        y: trap.gy,
        radius: isUlt ? 2.5 : 1.4,
        element: def.element,
        ttl: isUlt ? 0.85 : 0.55,
        text: skill.name,
        awakened: prog.awakened,
      });
      return true;
    }

    const centerX =
      skill.kind === 'whirlwind_slash' || skill.kind === 'ultimate_slash' ? trap.gx : primary.x;
    const centerY =
      skill.kind === 'whirlwind_slash' || skill.kind === 'ultimate_slash' ? trap.gy : primary.y;
    const debuffOverride: DebuffSpec | undefined =
      skill.kind === 'mass_debuff' || skill.kind === 'ultimate_eclipse'
        ? {
            vulnPct: skill.kind === 'ultimate_eclipse' ? 0.65 : 0.35,
            slowPct: skill.kind === 'ultimate_eclipse' ? 0.35 : 0.22,
            antiHeal: true,
            duration: skill.duration ?? 5.5,
          }
        : def.debuffSpec;

    for (const e of this.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - centerX, e.y - centerY) <= aoeRadius) {
        this.applyDamageToEnemy(e, skillDmg, def.element, trap, {
          debuffSpec: debuffOverride,
          awakened: prog.awakened,
        });
      }
    }

    this.effects.push({
      id: this.nextId('fx'),
      kind: isUlt ? 'ultimate_cast' : 'skill_cast',
      x: centerX,
      y: centerY,
      radius: aoeRadius,
      element: def.element,
      ttl: isUlt ? 0.9 : 0.6,
      text: skill.name,
      awakened: prog.awakened,
    });
    return true;
  }

  private stepTower(dt: number): void {
    this.towerCooldownTimer = Math.max(0, this.towerCooldownTimer - dt);
    if (this.towerCooldownTimer > 0) return;

    const tower = this.stage.waypoints[this.stage.waypoints.length - 1];
    const stats = this.getTowerStats();
    const target = this.findTargetInRange(tower.x, tower.y, stats.range, 'first');
    if (!target) return;

    this.towerCooldownTimer = stats.cooldown;
    this.projectiles.push({
      id: this.nextId('proj'),
      ownerId: '__tower__',
      trapId: '__tower__',
      sourceTrapInternalId: '__tower__',
      sourceKind: 'tower',
      fromX: tower.x,
      fromY: tower.y,
      toX: target.x,
      toY: target.y,
      targetEnemyId: target.id,
      damage: stats.attack,
      element: 'physical',
      isAoe: false,
      aoeRadius: 0,
      progress: 0,
    });
  }

  private findTargetInRange(
    gx: number,
    gy: number,
    range: number,
    mode: TrapTargetMode = 'first'
  ): InternalEnemy | null {
    let best: InternalEnemy | null = null;
    let bestScore = -Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dist = Math.hypot(e.x - gx, e.y - gy);
      if (dist > range) continue;

      let score: number;
      if (mode === 'strong') {
        score = e.hp + (e.isBoss ? 1_000_000 : 0);
      } else if (mode === 'weak') {
        score = -e.hp;
      } else if (mode === 'fast') {
        score = e.speed * this.getEnemyMoveSpeedMult(e);
      } else {
        score = e.waypointIndex * 100 - this.distToNextWaypoint(e);
      }

      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private distToNextWaypoint(e: InternalEnemy): number {
    const wp = this.stage.waypoints[e.waypointIndex];
    if (!wp) return 0;
    return Math.hypot(wp.x - e.x, wp.y - e.y);
  }

  private stepProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = this.enemies.find((e) => e.id === p.targetEnemyId);
      if (target) {
        p.toX = target.x;
        p.toY = target.y;
      }
      p.progress += dt * 4.5;
      if (p.progress >= 1) {
        const sourceTrap = this.traps.find((t) => t.id === p.sourceTrapInternalId);
        const dmgOpts = {
          armorPierce: p.armorPierce,
          isCrit: p.isCrit,
          debuffSpec: p.debuffSpec,
          awakened: p.awakened,
        };
        if (p.isAoe) {
          const hitList = this.enemies.filter(
            (e) => Math.hypot(e.x - p.toX, e.y - p.toY) <= p.aoeRadius
          );
          for (const e of hitList) {
            this.applyDamageToEnemy(e, p.damage, p.element, sourceTrap, dmgOpts);
          }
          this.effects.push({
            id: this.nextId('fx'),
            kind: 'aoe_ring',
            x: p.toX,
            y: p.toY,
            radius: p.aoeRadius,
            element: p.element,
            ttl: 0.4,
          });
        } else if (target) {
          this.applyDamageToEnemy(target, p.damage, p.element, sourceTrap, dmgOpts);
          this.effects.push({
            id: this.nextId('fx'),
            kind: 'hit',
            x: target.x,
            y: target.y,
            radius: p.isCrit ? 0.55 : 0.35,
            element: p.element,
            ttl: 0.25,
          });
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private applyDamageToEnemy(
    enemy: InternalEnemy,
    rawDamage: number,
    element: DamageElement,
    sourceTrap?: InternalTrap,
    options?: {
      armorPierce?: boolean;
      isCrit?: boolean;
      debuffSpec?: DebuffSpec;
      awakened?: boolean;
      skipSynergyChain?: boolean;
    }
  ): void {
    if (enemy.hp <= 0) return;

    const isAwakened = Boolean(options?.awakened);

    if (options?.debuffSpec) {
      const spec = options.debuffSpec;
      if (spec.vulnPct) {
        enemy.vulnRemaining = Math.max(enemy.vulnRemaining, spec.duration);
        enemy.vulnPct = Math.max(enemy.vulnPct, spec.vulnPct);
      }
      if (spec.slowPct) {
        enemy.debuffSlowRemaining = Math.max(enemy.debuffSlowRemaining, spec.duration);
        enemy.debuffSlowPct = Math.max(enemy.debuffSlowPct, spec.slowPct);
      }
      if (spec.antiHeal) {
        enemy.antiHealRemaining = Math.max(enemy.antiHealRemaining, spec.duration);
      }
    }

    let dmg = rawDamage;
    if (element === 'physical' && !options?.armorPierce && enemy.armor > 0) {
      const effArmor = isAwakened ? enemy.armor * 0.7 : enemy.armor;
      dmg *= 1 - effArmor;
    }
    if (element !== 'physical' && enemy.magicResist > 0) {
      dmg *= 1 - enemy.magicResist;
    }

    let synergyText: string | null = null;
    let synergyElem: DamageElement = element;
    if (element === 'physical' && enemy.frostRemaining > 0) {
      dmg *= isAwakened ? 1.45 : 1.25;
      synergyText = isAwakened ? '파괴 쇄빙!' : '쇄빙!';
      synergyElem = 'frost';
    }

    if (
      (element === 'electric' && enemy.frostRemaining > 0) ||
      (element === 'frost' && enemy.shockRemaining > 0)
    ) {
      dmg *= 1.3;
      enemy.stunRemaining = Math.max(enemy.stunRemaining, enemy.isBoss ? 0.15 : 0.35);
      synergyText = '초전도!';
      synergyElem = 'electric';
    }

    const triggerOverload =
      !options?.skipSynergyChain &&
      ((element === 'electric' && enemy.burnRemaining > 0) ||
        (element === 'fire' && enemy.shockRemaining > 0));

    if (enemy.vulnRemaining > 0 && enemy.vulnPct > 0) {
      dmg *= 1 + enemy.vulnPct;
    }

    const finalDamage = Math.max(1, Math.round(dmg));
    enemy.hp -= finalDamage;

    if (synergyText) {
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'synergy_pop',
        x: enemy.x,
        y: enemy.y - 0.35,
        radius: 0.4,
        element: synergyElem,
        ttl: 0.65,
        text: synergyText,
      });
    } else if (options?.isCrit) {
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'synergy_pop',
        x: enemy.x,
        y: enemy.y - 0.35,
        radius: 0.4,
        element: 'fire',
        ttl: 0.65,
        text: '치명타!',
      });
    }

    if (sourceTrap) {
      sourceTrap.totalDamage += finalDamage;
      const sourceDef = TRAP_MAP[sourceTrap.trapId];
      if (sourceDef?.category === 'melee') {
        enemy.meleeSlowRemaining = Math.max(enemy.meleeSlowRemaining, 1.2);
      }
    }

    if (element === 'poison') {
      enemy.poisonRemaining = isAwakened ? 4.5 : 4.0;
      enemy.poisonDps = Math.max(
        enemy.poisonDps,
        Math.round(finalDamage * (isAwakened ? 0.72 : 0.45))
      );
      if (isAwakened) {
        enemy.vulnRemaining = Math.max(enemy.vulnRemaining, 3.0);
        enemy.vulnPct = Math.max(enemy.vulnPct, 0.15);
        enemy.antiHealRemaining = Math.max(enemy.antiHealRemaining, 3.0);
      }
    } else if (element === 'frost') {
      enemy.frostRemaining = isAwakened ? 3.5 : 3.0;
      if (isAwakened && Math.random() < 0.25) {
        enemy.stunRemaining = Math.max(enemy.stunRemaining, enemy.isBoss ? 0.25 : 0.6);
      }
    } else if (element === 'fire') {
      enemy.burnRemaining = isAwakened ? 3.5 : 3.0;
      enemy.burnDps = Math.max(
        enemy.burnDps,
        Math.round(finalDamage * (isAwakened ? 0.85 : 0.55))
      );
    } else if (element === 'electric') {
      enemy.shockRemaining = isAwakened ? 3.0 : 2.5;
      enemy.shockDps = Math.max(
        enemy.shockDps,
        Math.round(finalDamage * (isAwakened ? 0.65 : 0.4))
      );
      if (isAwakened && !options?.skipSynergyChain) {
        if (Math.random() < 0.3) {
          enemy.stunRemaining = Math.max(enemy.stunRemaining, enemy.isBoss ? 0.15 : 0.4);
        }
        const extraTargets = this.enemies
          .filter((e) => e.id !== enemy.id && e.hp > 0 && Math.hypot(e.x - enemy.x, e.y - enemy.y) <= 2.2)
          .slice(0, 2);
        for (const sub of extraTargets) {
          this.applyDamageToEnemy(sub, Math.round(rawDamage * 0.45), 'electric', sourceTrap, {
            skipSynergyChain: true,
          });
          this.effects.push({
            id: this.nextId('fx'),
            kind: 'chain_lightning',
            x: enemy.x,
            y: enemy.y,
            toX: sub.x,
            toY: sub.y,
            radius: 0.25,
            element: 'electric',
            ttl: 0.22,
            awakened: true,
          });
        }
      }
    }

    if (triggerOverload) {
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'synergy_pop',
        x: enemy.x,
        y: enemy.y - 0.5,
        radius: 1.3,
        element: 'fire',
        ttl: 0.65,
        text: '과부하!',
      });
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'aoe_ring',
        x: enemy.x,
        y: enemy.y,
        radius: 1.3,
        element: 'electric',
        ttl: 0.35,
      });
      const blastDmg = Math.max(1, Math.round(rawDamage * 0.4));
      for (const other of this.enemies) {
        if (other.hp > 0 && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 1.3) {
          this.applyDamageToEnemy(other, blastDmg, 'electric', sourceTrap, {
            skipSynergyChain: true,
          });
        }
      }
    }

    if (enemy.hp <= 0) {
      if (element === 'fire' && isAwakened && !options?.skipSynergyChain) {
        const deathBlast = Math.max(1, Math.round(finalDamage * 0.5));
        for (const other of this.enemies) {
          if (other.id !== enemy.id && other.hp > 0 && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 1.35) {
            this.applyDamageToEnemy(other, deathBlast, 'fire', sourceTrap, {
              skipSynergyChain: true,
            });
          }
        }
      }
      this.handleEnemyKilled(enemy);
    }
  }

  private handleEnemyKilled(enemy: InternalEnemy): void {
    const waveBonus = 1 + Math.floor(this.wave / 10) * 0.15;
    const baseReward = Math.round(enemy.rewardGold * waveBonus);
    const reward =
      this.players.length >= 2 ? Math.max(2, Math.round(baseReward * 0.75)) : baseReward;
    for (const p of this.players) {
      p.gold += reward;
    }
    if (enemy.isBoss && enemy.bossTier) {
      const drop = rollBossDrop(enemy.bossTier);
      this.bossDropsEarned.push(drop);
      const stones = rollBossTranscendenceStone(this.stage, enemy.bossTier);
      if (stones > 0) {
        this.bossMaterialsEarned.transcendence_stone =
          (this.bossMaterialsEarned.transcendence_stone || 0) + stones;
        this.bannerText = `보스 처치! ${drop.name} + 초월석 x${stones} 획득!`;
      } else {
        this.bannerText = `보스 처치 보상 획득: ${drop.name}!`;
      }
      this.bannerTimer = 4.5;
    }
  }

  public getMaterialsEarned(victory: boolean, wavesCleared: number): Partial<MaterialInventory> {
    const merged: Partial<MaterialInventory> = { ...this.bossMaterialsEarned };
    const stageMats = computeStageClearMaterials(this.stage, victory, wavesCleared);
    for (const [k, amt] of Object.entries(stageMats) as Array<[ProgressionMaterialKey, number]>) {
      if (amt && amt > 0) {
        merged[k] = (merged[k] || 0) + amt;
      }
    }
    return merged;
  }

  private getEnemyMoveSpeedMult(e: InternalEnemy): number {
    if (e.stunRemaining > 0) return e.isBoss ? 0.35 : 0;
    let mult = 1.0;
    if (e.frostRemaining > 0) mult *= 0.45;
    if (e.poisonRemaining > 0) mult *= 0.82;
    if (e.shockRemaining > 0) mult *= 0.82;
    if (e.meleeSlowRemaining > 0) mult *= 0.9;
    if (e.debuffSlowRemaining > 0 && e.debuffSlowPct > 0) {
      mult *= Math.max(0.5, 1 - e.debuffSlowPct);
    }
    return Math.max(0.25, mult);
  }

  private getEnemyAttackSpeedMult(e: InternalEnemy): number {
    let mult = 1.0;
    if (e.frostRemaining > 0) mult *= 0.45;
    if (e.burnRemaining > 0) mult *= 0.78;
    return Math.max(0.3, mult);
  }

  private stepEnemies(dt: number): void {
    const towerPos = this.stage.waypoints[this.stage.waypoints.length - 1];
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Status effects decay
      if (e.frostRemaining > 0) e.frostRemaining = Math.max(0, e.frostRemaining - dt);
      if (e.poisonRemaining > 0) e.poisonRemaining = Math.max(0, e.poisonRemaining - dt);
      if (e.burnRemaining > 0) e.burnRemaining = Math.max(0, e.burnRemaining - dt);
      if (e.shockRemaining > 0) e.shockRemaining = Math.max(0, e.shockRemaining - dt);
      if (e.stunRemaining > 0) e.stunRemaining = Math.max(0, e.stunRemaining - dt);
      if (e.meleeSlowRemaining > 0) e.meleeSlowRemaining = Math.max(0, e.meleeSlowRemaining - dt);
      if (e.vulnRemaining > 0) {
        e.vulnRemaining = Math.max(0, e.vulnRemaining - dt);
        if (e.vulnRemaining === 0) e.vulnPct = 0;
      }
      if (e.debuffSlowRemaining > 0) {
        e.debuffSlowRemaining = Math.max(0, e.debuffSlowRemaining - dt);
        if (e.debuffSlowRemaining === 0) e.debuffSlowPct = 0;
      }
      if (e.antiHealRemaining > 0) {
        e.antiHealRemaining = Math.max(0, e.antiHealRemaining - dt);
      }

      e.dotTickTimer -= dt;
      if (e.dotTickTimer <= 0) {
        e.dotTickTimer += 0.5;

        // Regen trait (reduced by 70% if burning, poisoned, or antiHeal active)
        if (e.regenPerSec > 0 && e.hp < e.maxHp) {
          const suppressed =
            e.burnRemaining > 0 || e.poisonRemaining > 0 || e.antiHealRemaining > 0;
          const healFactor = suppressed ? 0.3 : 1.0;
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.regenPerSec * 0.5 * healFactor);
        }

        let dot = 0;
        if (e.poisonRemaining > 0) dot += e.poisonDps * 0.5;
        if (e.burnRemaining > 0) dot += e.burnDps * 0.5;
        if (e.shockRemaining > 0) dot += e.shockDps * 0.5;
        // Toxic Blast synergy: burn + poison together => +20% DoT damage
        if (e.burnRemaining > 0 && e.poisonRemaining > 0) {
          dot *= 1.2;
        }
        if (e.vulnRemaining > 0 && e.vulnPct > 0) {
          dot *= 1 + e.vulnPct;
        }
        if (dot > 0) {
          e.hp -= dot;
          if (e.hp <= 0) {
            this.handleEnemyKilled(e);
            this.enemies.splice(i, 1);
            continue;
          }
        }
      }

      // Continuous attack at the tower front
      if (e.isAttackingTower) {
        const atkMult = this.getEnemyAttackSpeedMult(e);
        e.attackTimer -= dt * atkMult;
        if (e.attackTimer <= 0) {
          e.attackTimer += e.attackCooldown;
          this.towerHp = Math.max(0, this.towerHp - e.towerDamage);
          this.effects.push({
            id: this.nextId('fx'),
            kind: 'tower_hit',
            x: towerPos.x,
            y: towerPos.y,
            radius: 0.75,
            element: 'fire',
            ttl: 0.35,
            text: `-${e.towerDamage}`,
          });
        }
        continue;
      }

      // Movement along waypoints
      const speedMult = this.getEnemyMoveSpeedMult(e);
      let moveDist = e.speed * speedMult * dt;
      while (moveDist > 0 && e.waypointIndex < this.stage.waypoints.length) {
        const target = this.stage.waypoints[e.waypointIndex];
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const dist = Math.hypot(dx, dy);
        const isLastSegment = e.waypointIndex === this.stage.waypoints.length - 1;
        const stopDistance = isLastSegment ? 0.52 : 0;

        if (isLastSegment && dist <= stopDistance) {
          e.isAttackingTower = true;
          e.attackTimer = Math.min(e.attackTimer, 0.35);
          moveDist = 0;
          break;
        }

        const effectiveDist = dist - stopDistance;
        if (effectiveDist <= moveDist) {
          if (isLastSegment && dist > 0) {
            e.x = target.x - (dx / dist) * stopDistance;
            e.y = target.y - (dy / dist) * stopDistance;
            e.isAttackingTower = true;
            e.attackTimer = Math.min(e.attackTimer, 0.35);
            moveDist = 0;
            break;
          }
          e.x = target.x;
          e.y = target.y;
          moveDist -= Math.max(0, effectiveDist);
          e.waypointIndex += 1;
        } else {
          e.x += (dx / dist) * moveDist;
          e.y += (dy / dist) * moveDist;
          moveDist = 0;
        }
      }

      if (e.waypointIndex >= this.stage.waypoints.length) {
        e.isAttackingTower = true;
        e.attackTimer = Math.min(e.attackTimer, 0.35);
      }
    }
  }

  private finishGame(victory: boolean): void {
    if (this.finishedNotified) return;
    this.finishedNotified = true;
    this.status = victory ? 'victory' : 'defeat';
    this.bannerText = victory ? '승리! 모든 50 웨이브를 막아냈습니다!' : '패배... 타워가 파괴되었습니다.';
    this.bannerTimer = 10;

    if (this.onFinish) {
      this.onFinish(this.getSnapshot());
    }
  }

  public getSnapshot(resultSummary?: GameSnapshot['resultSummary']): GameSnapshot {
    const trapsSnapshot: PlacedTrapSnapshot[] = this.traps.map((t) => {
      const def = TRAP_MAP[t.trapId];
      const stats = this.getEffectiveStats(t);
      const prog = stats.progress;
      const skills = getUnitSkills(def);
      const skillCooldowns: PlacedSkillCooldown[] = [];
      if (prog.transcendence >= 1) {
        skillCooldowns.push({
          slot: 1,
          name: skills[0].name,
          cooldown: Number((skills[0].cooldown * stats.mults.skillCooldownMult).toFixed(1)),
          remaining: Number(t.skillTimers[1].toFixed(1)),
        });
      }
      if (prog.transcendence >= 2) {
        skillCooldowns.push({
          slot: 2,
          name: skills[1].name,
          cooldown: Number((skills[1].cooldown * stats.mults.skillCooldownMult).toFixed(1)),
          remaining: Number(t.skillTimers[2].toFixed(1)),
        });
      }
      if (prog.evolved) {
        skillCooldowns.push({
          slot: 3,
          name: skills[2].name,
          cooldown: Number((skills[2].cooldown * stats.mults.skillCooldownMult).toFixed(1)),
          remaining: Number(t.skillTimers[3].toFixed(1)),
        });
      }

      return {
        id: t.id,
        trapId: t.trapId,
        displayName: getUnitDisplayName(def, prog),
        ownerId: t.ownerId,
        ownerIndex: t.ownerIndex,
        gx: t.gx,
        gy: t.gy,
        materialTier: t.materialTier,
        targetMode: t.targetMode,
        totalDamage: Math.round(t.totalDamage),
        totalGoldEarned: t.totalGoldEarned,
        effectiveDamage: stats.effectiveDamage,
        effectiveCooldown: Number(stats.effectiveCooldown.toFixed(2)),
        effectiveRange: stats.effectiveRange,
        effectiveIncome: stats.effectiveIncome,
        appliedBuffs: stats.appliedBuffs,
        upgradeCost: getUpgradeCost(def, t.materialTier),
        sellRefund: Math.round(t.investedGold * 0.7),
        lastFireAt: t.lastFireAt,
        progress: prog,
        awakenedElement: prog.awakened ? AWAKENED_ELEMENT_META[def.element].key : undefined,
        skillCooldowns,
      };
    });

    return {
      roomCode: this.roomCode,
      stageId: this.stage.id,
      stage: this.stage,
      mode: this.mode,
      status: this.status,
      phase: this.phase,
      prepRemaining: Number(this.prepRemaining.toFixed(1)),
      wave: this.wave,
      maxWaves: this.maxWaves,
      wave50ExpandUnlocked: this.wave50ExpandUnlocked,
      nextWavePreview: this.getNextWavePreview(),
      canCallNextWave: this.canCallNextWave(),
      towerHp: Math.round(this.towerHp),
      towerMaxHp: this.towerMaxHp,
      towerStats: this.getTowerStats(),
      players: this.players.map((p) => ({
        ...p,
        placedCountByTrap: { ...p.placedCountByTrap },
        maxPlaceByTrap: this.buildMaxPlaceMap(p.playerId, p.deckTrapIds, p.extraLimitPurchased),
      })),
      traps: trapsSnapshot,
      enemies: this.enemies.map((e) => ({
        id: e.id,
        defId: e.defId,
        name: e.name,
        style: e.style,
        x: Number(e.x.toFixed(3)),
        y: Number(e.y.toFixed(3)),
        hp: Math.max(0, Math.round(e.hp)),
        maxHp: e.maxHp,
        isBoss: e.isBoss,
        bossTier: e.bossTier,
        traits: [...e.traits],
        poisonRemaining: Number(e.poisonRemaining.toFixed(1)),
        frostRemaining: Number(e.frostRemaining.toFixed(1)),
        burnRemaining: Number(e.burnRemaining.toFixed(1)),
        shockRemaining: Number(e.shockRemaining.toFixed(1)),
        meleeSlowRemaining: Number(e.meleeSlowRemaining.toFixed(1)),
        vulnRemaining: Number(e.vulnRemaining.toFixed(1)),
        antiHealRemaining: Number(e.antiHealRemaining.toFixed(1)),
        isAttackingTower: e.isAttackingTower,
      })),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        fromX: p.fromX,
        fromY: p.fromY,
        toX: p.toX,
        toY: p.toY,
        element: p.element,
        isAoe: p.isAoe,
        aoeRadius: p.aoeRadius,
        progress: p.progress,
        sourceKind: p.sourceKind,
      })),
      effects: this.effects.map((fx) => ({ ...fx })),
      bossDropsEarned: [...this.bossDropsEarned],
      bannerText: this.bannerText,
      gameSpeed: this.gameSpeed,
      resultSummary,
    };
  }
}
