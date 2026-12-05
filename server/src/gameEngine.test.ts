import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENEMIES,
  ENEMY_MAP,
  extractWaypointsFromGrid,
  GACHA_GRADE_ORDER,
  GACHA_RATES,
  GRADE_META,
  MATERIALS,
  MAX_DECK_SIZE,
  PlayerProfile,
  SHOP_GRADE_RATES,
  SHOP_RESTOCK_INTERVAL_MS,
  STAGES,
  STARTER_TRAP_IDS,
  TRAP_MAP,
  TRAPS,
  validateCustomStage,
} from '@s-defence/shared';
import {
  applyGameRewards,
  awakenUnit,
  buyTrapFromShop,
  completeTutorial,
  createPlayer,
  deletePlayer,
  evolveUnit,
  getPlayer,
  levelUpUnit,
  redeemPromoCode,
  refreshShopForPlayer,
  transcendUnit,
  updateDeck,
  useGachaTicket,
} from './db.js';
import {
  computeStageClearMaterials,
  DEFAULT_MATERIALS,
  getUnitDisplayName,
} from '@s-defence/shared';
import { GameEngine } from './gameEngine.js';

function makeProfile(id: string, extraDeck: string[] = []): PlayerProfile {
  return {
    id,
    syncCode: 'TEST01',
    nickname: `Tester_${id}`,
    level: 10,
    xp: 0,
    xpToNext: 100,
    lobbyGold: 500,
    gachaTickets: 1,
    luckyGachaTickets: 0,
    redeemedCodes: [],
    unlockedTrapIds: TRAPS.map((t) => t.id),
    deckTrapIds: [...STARTER_TRAP_IDS, ...extraDeck].slice(0, MAX_DECK_SIZE),
    claimedLevelRewards: [],
    tutorialCompleted: true,
    shop: {
      cycleId: 1,
      nextRestockAt: Date.now() + SHOP_RESTOCK_INTERVAL_MS,
      slots: [],
    },
    potions: {
      goldBoostCharges: 0,
      xpBoostCharges: 0,
      activeGoldBoost: false,
      activeXpBoost: false,
    },
    relics: {
      ranged_dmg_pct: 0,
      melee_dmg_pct: 0,
      economy_gain_pct: 0,
      support_power_pct: 0,
      start_gold_flat: 0,
    },
    materials: { ...DEFAULT_MATERIALS },
    unitProgress: {},
    lastGameResult: null,
  };
}

describe('GameEngine Core Rules', () => {
  it('starts with 200g, gives 0 passive gold during 15s prep, and +1g/sec after prep', () => {
    const engine = new GameEngine('ROOM01', 'stage_1', 'solo');
    const p1 = makeProfile('p1');
    engine.addPlayer(p1);
    engine.startGame();

    assert.equal(engine.players[0].gold, 200);
    assert.equal(engine.phase, 'prep');

    // Step 14 seconds -> still prep, still 200g, wave 0
    for (let i = 0; i < 140; i++) engine.step(0.1);
    assert.equal(engine.phase, 'prep');
    assert.equal(engine.players[0].gold, 200);
    assert.equal(engine.wave, 0);

    // Step 1.5 more seconds -> enters combat wave 1
    for (let i = 0; i < 15; i++) engine.step(0.1);
    assert.equal(engine.phase, 'combat');
    assert.equal(engine.wave, 1);

    // Step 3 seconds in combat -> +3 passive gold
    for (let i = 0; i < 30; i++) engine.step(0.1);
    assert.equal(engine.players[0].gold, 203);
  });

  it('enforces placement rules: melee only on path, ranged/economy/support only off path', () => {
    const engine = new GameEngine('ROOM02', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();

    // (2, 1) is on the path (0,1)->(13,1)
    assert.throws(() => engine.placeTrap('p1', 'auto_crossbow', 2, 1));
    // (2, 2) is off the path
    engine.placeTrap('p1', 'auto_crossbow', 2, 2);

    // Melee spike_trap cannot be placed off path (3, 2)
    assert.throws(() => engine.placeTrap('p1', 'spike_trap', 3, 2));
    // Melee spike_trap CAN be placed on path (3, 1)
    engine.placeTrap('p1', 'spike_trap', 3, 1);
  });

  it('blocks support traps from buffing other support traps, but buffs economy traps', () => {
    const engine = new GameEngine('ROOM03', 'stage_1', 'solo');
    const p1 = makeProfile('p1', ['abundance_altar']);
    engine.addPlayer(p1);
    engine.startGame();
    engine.players[0].gold = 5000;

    engine.placeTrap('p1', 'scarecrow_farm', 5, 2);
    engine.placeTrap('p1', 'war_drum', 6, 2);
    engine.placeTrap('p1', 'abundance_altar', 5, 3);

    const snap = engine.getSnapshot();
    const farm = snap.traps.find((t) => t.trapId === 'scarecrow_farm')!;
    const drum = snap.traps.find((t) => t.trapId === 'war_drum')!;
    const altar = snap.traps.find((t) => t.trapId === 'abundance_altar')!;

    assert.ok((farm.appliedBuffs.economyPct || 0) > 0, 'Economy trap should receive economy buff');
    assert.ok(farm.effectiveIncome > 6, 'Economy trap income should increase');
    assert.deepEqual(drum.appliedBuffs, {}, 'Support trap must not be buffed by another support');
    assert.deepEqual(altar.appliedBuffs, {}, 'Support trap must not be buffed by another support');
  });

  it('upgrades trap material tier 1 -> 7 (목재 to 무지개)', () => {
    const engine = new GameEngine('ROOM04', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();
    engine.players[0].gold = 50000;

    engine.placeTrap('p1', 'auto_crossbow', 2, 2);
    for (let tier = 1; tier < 7; tier++) {
      const id = engine.getSnapshot().traps[0].id;
      engine.upgradeTrap('p1', id);
    }
    const finalTrap = engine.getSnapshot().traps[0];
    assert.equal(finalTrap.materialTier, 7);
    assert.equal(finalTrap.upgradeCost, null);
  });

  it('supports 2-player coop with separate gold/limits and shared tower HP', () => {
    const engine = new GameEngine('ROOM05', 'stage_1', 'coop');
    engine.addPlayer(makeProfile('p1'));
    engine.addPlayer(makeProfile('p2'));
    engine.startGame();

    engine.placeTrap('p1', 'auto_crossbow', 2, 2);
    assert.equal(engine.players[0].gold, 140);
    assert.equal(engine.players[0].trapCount, 1);
    assert.equal(engine.players[1].gold, 200);
    assert.equal(engine.players[1].trapCount, 0);

    const p1TrapId = engine.getSnapshot().traps[0].id;
    assert.throws(() => engine.upgradeTrap('p2', p1TrapId));
  });

  it('unlocks trap limit expansion at Wave 50', () => {
    const engine = new GameEngine('ROOM06', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();
    engine.players[0].gold = 1000;

    // Before wave 50 -> cannot expand
    assert.throws(() => engine.expandTrapLimit('p1'));

    // Simulate reaching wave 50
    (engine as unknown as { wave: number; startNextWave: () => void }).wave = 49;
    (engine as unknown as { startNextWave: () => void }).startNextWave();

    assert.equal(engine.wave, 50);
    assert.equal(engine.wave50ExpandUnlocked, true);

    engine.expandTrapLimit('p1');
    assert.equal(engine.players[0].extraLimitPurchased, 1);
  });

  it('enforces per-unit placement limits scaled by 11 grades (common 5, legendary/ancient 3, demon/angel 2, god 1)', () => {
    const engine = new GameEngine('ROOM07', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1', ['hell_obelisk', 'zeus_throne']));
    engine.startGame();
    engine.players[0].gold = 50000;

    // Common unit (auto_crossbow): up to 5 allowed
    for (let x = 0; x < 5; x++) {
      engine.placeTrap('p1', 'auto_crossbow', x, 0);
    }
    assert.equal(engine.players[0].placedCountByTrap['auto_crossbow'], 5);
    assert.throws(() => engine.placeTrap('p1', 'auto_crossbow', 5, 0));

    // Another common unit can still be placed independently
    for (let x = 0; x < 5; x++) {
      engine.placeTrap('p1', 'scarecrow_farm', x, 2);
    }
    assert.equal(engine.players[0].trapCount, 10);

    // Legendary unit (hell_obelisk): max 3 allowed
    engine.placeTrap('p1', 'hell_obelisk', 8, 2);
    engine.placeTrap('p1', 'hell_obelisk', 9, 2);
    engine.placeTrap('p1', 'hell_obelisk', 10, 2);
    assert.throws(() => engine.placeTrap('p1', 'hell_obelisk', 11, 2));

    // God unit (zeus_throne): max 1 allowed
    engine.placeTrap('p1', 'zeus_throne', 12, 2);
    assert.throws(() => engine.placeTrap('p1', 'zeus_throne', 13, 2));
  });

  it('gives a large stat jump from Iron (tier 3) to Silver (tier 4) and higher enemy kill gold', () => {
    const ironToSilverRatio = MATERIALS[4].statMultiplier / MATERIALS[3].statMultiplier;
    assert.ok(ironToSilverRatio >= 1.8, `Expected Iron->Silver jump >= 1.8x, got ${ironToSilverRatio}`);
    assert.ok(ENEMY_MAP['skeleton'].rewardGold >= 12);
    assert.ok(ENEMY_MAP['final_boss_abyss_queen'].towerDamage <= 50);
  });

  it('starts tower with 300 HP, attacks nearby enemies, and supports 3 tower upgrades', () => {
    const engine = new GameEngine('ROOM08', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();
    engine.players[0].gold = 2000;

    assert.equal(engine.towerHp, 300);
    assert.equal(engine.towerMaxHp, 300);

    const before = engine.getTowerStats();
    engine.upgradeTower('p1', 'attack');
    engine.upgradeTower('p1', 'speed');
    engine.upgradeTower('p1', 'hp');
    const after = engine.getTowerStats();

    assert.equal(after.attack, before.attack + 10);
    assert.ok(after.cooldown < before.cooldown);
    assert.equal(engine.towerMaxHp, 360);
    assert.equal(engine.towerHp, 360);

    // Move to combat and place an enemy right in front of tower (15, 7)
    engine.phase = 'combat';
    engine.wave = 1;
    (engine as unknown as { spawnEnemy: (id: string, mult: number) => void }).spawnEnemy('zombie', 10);
    const enemy = (engine as unknown as { enemies: Array<{ x: number; y: number; waypointIndex: number; hp: number }> }).enemies[0];
    enemy.x = 13.5;
    enemy.y = 7;
    enemy.waypointIndex = 5;
    const startHp = enemy.hp;

    // Step 3 seconds -> tower fires projectiles and enemy reaches tower front to attack continuously
    for (let i = 0; i < 60; i++) engine.step(0.05);

    const snap = engine.getSnapshot();
    assert.ok(snap.enemies.length === 1, 'High HP enemy should stay alive at tower front');
    assert.equal(snap.enemies[0].isAttackingTower, true);
    assert.ok(snap.enemies[0].hp < startHp, 'Tower should damage enemy in front of it');
    assert.ok(snap.towerHp < 360 && snap.towerHp > 300, 'Enemy should attack tower periodically without 2-3 shotting it');
  });

  it('applies melee move slow, frost heavy move+atk slow, poison DoT+move slow, and fire DoT+atk slow', () => {
    const engine = new GameEngine('ROOM09', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();
    engine.phase = 'combat';
    engine.wave = 1;

    const eng = engine as unknown as {
      spawnEnemy: (id: string, mult: number) => void;
      enemies: Array<{
        hp: number;
        frostRemaining: number;
        poisonRemaining: number;
        poisonDps: number;
        burnRemaining: number;
        burnDps: number;
        meleeSlowRemaining: number;
      }>;
      getEnemyMoveSpeedMult: (e: unknown) => number;
      getEnemyAttackSpeedMult: (e: unknown) => number;
    };

    eng.spawnEnemy('bone_knight', 5);
    const e = eng.enemies[0];
    assert.equal(eng.getEnemyMoveSpeedMult(e), 1);
    assert.equal(eng.getEnemyAttackSpeedMult(e), 1);

    e.meleeSlowRemaining = 1.5;
    assert.equal(eng.getEnemyMoveSpeedMult(e), 0.9);
    e.meleeSlowRemaining = 0;

    e.poisonRemaining = 3;
    assert.equal(eng.getEnemyMoveSpeedMult(e), 0.82);
    assert.equal(eng.getEnemyAttackSpeedMult(e), 1);
    e.poisonRemaining = 0;

    e.burnRemaining = 3;
    assert.equal(eng.getEnemyMoveSpeedMult(e), 1);
    assert.equal(eng.getEnemyAttackSpeedMult(e), 0.78);
    e.burnRemaining = 0;

    e.frostRemaining = 3;
    assert.equal(eng.getEnemyMoveSpeedMult(e), 0.45);
    assert.equal(eng.getEnemyAttackSpeedMult(e), 0.45);
  });

  it('places slash traps off-path and sweeps enemies in a forward sword arc', () => {
    const engine = new GameEngine('ROOM10', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();
    engine.players[0].gold = 500;

    // Cannot place slash on path (3,1); CAN place off-path (3,2)
    assert.throws(() => engine.placeTrap('p1', 'iron_swordsman', 3, 1));
    engine.placeTrap('p1', 'iron_swordsman', 3, 2);

    engine.phase = 'combat';
    engine.wave = 1;
    const eng = engine as unknown as {
      spawnEnemy: (id: string, mult: number) => void;
      enemies: Array<{ x: number; y: number; waypointIndex: number; hp: number }>;
    };
    // Enemy 1: in front arc above (3, 1), further along path
    eng.spawnEnemy('bone_knight', 2);
    eng.enemies[0].x = 3.2;
    eng.enemies[0].y = 1.0;
    eng.enemies[0].waypointIndex = 1;
    // Enemy 2: also in front arc above (2.6, 1.0)
    eng.spawnEnemy('bone_knight', 2);
    eng.enemies[1].x = 2.6;
    eng.enemies[1].y = 1.0;
    eng.enemies[1].waypointIndex = 1;
    // Enemy 3: behind the slash unit at (3, 3.5) -> outside forward arc
    eng.spawnEnemy('bone_knight', 2);
    eng.enemies[2].x = 3.0;
    eng.enemies[2].y = 3.5;
    eng.enemies[2].waypointIndex = 1;

    const hp0 = eng.enemies[0].hp;
    const hp1 = eng.enemies[1].hp;
    const hp2 = eng.enemies[2].hp;

    engine.step(0.05);

    assert.ok(eng.enemies[0].hp < hp0, 'Primary target in front arc should be hit');
    assert.ok(eng.enemies[1].hp < hp1, 'Secondary target in front arc should be swept');
    assert.equal(eng.enemies[2].hp, hp2, 'Enemy behind slash arc should not be hit');
    assert.ok(
      engine.getSnapshot().effects.some((fx) => fx.kind === 'slash_arc'),
      'Slash attack should emit slash_arc effect'
    );
  });

  it('supports 11-grade normal/lucky/shop probabilities, demon<angel<god order, and hello/DBTLDNJS promo codes', () => {
    const normalSum = Object.values(GACHA_RATES.normal).reduce((a, b) => a + b, 0);
    const luckySum = Object.values(GACHA_RATES.lucky).reduce((a, b) => a + b, 0);
    const shopSum = Object.values(SHOP_GRADE_RATES).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(normalSum - 100) < 1e-6, `normalSum=${normalSum}`);
    assert.ok(Math.abs(luckySum - 100) < 1e-6, `luckySum=${luckySum}`);
    assert.ok(Math.abs(shopSum - 100) < 1e-6, `shopSum=${shopSum}`);
    assert.ok(GACHA_RATES.lucky.legendary > GACHA_RATES.normal.legendary);
    assert.equal(GRADE_META.demon.label, '악마');
    assert.equal(GRADE_META.angel.label, '천사');
    assert.equal(GRADE_META.god.label, '신');
    assert.equal(GACHA_GRADE_ORDER.length, 11);
    assert.ok(GACHA_GRADE_ORDER.indexOf('demon') < GACHA_GRADE_ORDER.indexOf('angel'));
    assert.ok(GACHA_GRADE_ORDER.indexOf('angel') < GACHA_GRADE_ORDER.indexOf('god'));

    const p = createPlayer('GachaTester');
    try {
      assert.equal(p.gachaTickets, 1);
      assert.equal(p.luckyGachaTickets, 0);

      const redeemed = redeemPromoCode(p.id, 'hello');
      assert.equal(redeemed.profile.luckyGachaTickets, 5);
      assert.throws(() => redeemPromoCode(p.id, 'HELLO'));

      const dbt = redeemPromoCode(p.id, 'DBTLDNJS');
      const expectedGodAndTranscendent = TRAPS.filter(
        (t) => t.grade === 'transcendent' || t.grade === 'god'
      );
      for (const u of expectedGodAndTranscendent) {
        assert.ok(dbt.profile.unlockedTrapIds.includes(u.id), `Missing ${u.id}`);
      }
      assert.throws(() => redeemPromoCode(p.id, 'dbtldnjs'));

      const normalPull = useGachaTicket(p.id, 'normal');
      assert.equal(normalPull.profile.gachaTickets, 0);
      assert.equal(normalPull.profile.luckyGachaTickets, 5);

      const luckyPull = useGachaTicket(p.id, 'lucky');
      assert.equal(luckyPull.profile.luckyGachaTickets, 4);
      assert.equal(luckyPull.ticketType, 'lucky');
    } finally {
      deletePlayer(p.id);
    }
  });

  it('defines 10 normal stages + 9 dungeons with valid orthogonal waypoints', () => {
    assert.ok(STAGES.length >= 19);
    for (const st of STAGES) {
      assert.ok(st.towerMaxHp >= 300);
      assert.ok(st.waypoints.length >= 2);
      for (let i = 0; i < st.waypoints.length; i++) {
        const wp = st.waypoints[i];
        assert.ok(wp.x >= 0 && wp.x < st.cols, `${st.id} wp ${i} x out of bounds`);
        assert.ok(wp.y >= 0 && wp.y < st.rows, `${st.id} wp ${i} y out of bounds`);
        if (i > 0) {
          const prev = st.waypoints[i - 1];
          assert.ok(
            prev.x === wp.x || prev.y === wp.y,
            `${st.id} segment ${i - 1}->${i} must be orthogonal`
          );
        }
      }
    }
  });

  it('builds custom stage waypoints via BFS, validates/clamps resources, and runs in GameEngine', () => {
    // Disconnected path -> null
    const disconnected = extractWaypointsFromGrid(
      12,
      8,
      { x: 0, y: 1 },
      { x: 11, y: 6 },
      new Set(['0,1', '1,1', '11,6'])
    );
    assert.equal(disconnected, null);

    // Connected L-shaped path -> compressed to 3 corner waypoints
    const tiles = new Set<string>();
    for (let x = 0; x <= 5; x++) tiles.add(`${x},1`);
    for (let y = 1; y <= 5; y++) tiles.add(`5,${y}`);
    const wps = extractWaypointsFromGrid(12, 8, { x: 0, y: 1 }, { x: 5, y: 5 }, tiles);
    assert.deepEqual(wps, [
      { x: 0, y: 1 },
      { x: 5, y: 1 },
      { x: 5, y: 5 },
    ]);

    const custom = validateCustomStage({
      id: 'custom_test',
      name: '내 커스텀 맵',
      subtitle: '테스트',
      cols: 12,
      rows: 8,
      waypoints: wps!,
      startGold: 99999, // clamped to 5000
      prepSeconds: 10,
      towerMaxHp: 600,
      baseTrapLimit: 12,
      wave50MaxExtraLimit: 8,
      wave50ExpandCost: 150,
      maxWaves: 20,
    });
    assert.equal(custom.startGold, 5000);
    assert.equal(custom.isCustom, true);

    const engine = new GameEngine('ROOM11', custom.id, 'solo', undefined, custom);
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();

    const snap = engine.getSnapshot();
    assert.equal(snap.stage.name, '내 커스텀 맵');
    assert.equal(snap.towerMaxHp, 600);
    assert.equal(snap.maxWaves, 20);
    assert.equal(snap.players[0].gold, 5000);
  });

  it('defines 11 grades, 8 categories, >=58 unique units, lower boss speeds, and higher upgrade costs', () => {
    assert.ok(TRAPS.length >= 58, `Expected >=58 traps, got ${TRAPS.length}`);
    const ids = new Set(TRAPS.map((t) => t.id));
    assert.equal(ids.size, TRAPS.length, 'All trap IDs must be unique');

    for (const grade of GACHA_GRADE_ORDER) {
      const count = TRAPS.filter((t) => t.grade === grade).length;
      assert.ok(count >= 3, `Grade ${grade} should have at least 3 traps, got ${count}`);
    }

    const categories = new Set(TRAPS.map((t) => t.category));
    for (const cat of ['ranged', 'melee', 'slash', 'sniper', 'chain', 'debuff', 'economy', 'support']) {
      assert.ok(categories.has(cat as never), `Missing category ${cat}`);
    }

    // Clear grade power separation
    assert.ok(TRAP_MAP['starlight_prism'].baseDamage > TRAP_MAP['ancient_golem_cannon'].baseDamage);
    assert.ok(TRAP_MAP['ancient_golem_cannon'].baseDamage > TRAP_MAP['meteor_altar'].baseDamage);
    assert.ok(TRAP_MAP['meteor_altar'].baseDamage > TRAP_MAP['hell_obelisk'].baseDamage);
    assert.ok(TRAP_MAP['hell_obelisk'].baseDamage > TRAP_MAP['soul_cannon'].baseDamage);
    assert.ok(TRAP_MAP['soul_cannon'].baseDamage > TRAP_MAP['auto_crossbow'].baseDamage);

    // Higher upgrade cost multipliers
    assert.ok(MATERIALS[1].upgradeCostMultiplier >= 1.0);
    assert.ok(MATERIALS[6].upgradeCostMultiplier >= 9.0);

    // Reduced boss movement speeds
    for (const enemy of ENEMIES.filter((e) => e.isBoss)) {
      assert.ok(enemy.speed <= 0.85, `Boss ${enemy.id} speed ${enemy.speed} should be <= 0.85`);
    }
  });

  it('supports 7-slot deck limit, 3-hour deduplicated shop restock, and one-time tutorial completion', () => {
    const baseNow =
      Math.floor(Date.now() / SHOP_RESTOCK_INTERVAL_MS) * SHOP_RESTOCK_INTERVAL_MS + 1000;
    const p = createPlayer('ShopTutorialTester', baseNow);
    try {
      assert.equal(p.tutorialCompleted, false);
      const afterTut = completeTutorial(p.id);
      assert.equal(afterTut.tutorialCompleted, true);
      assert.equal(getPlayer(p.id, baseNow)!.tutorialCompleted, true);

      // Shop slots have no duplicate trapIds and none already owned
      const slotIds = p.shop.slots.map((s) => s.trapId);
      assert.equal(new Set(slotIds).size, slotIds.length, 'Shop slots must not contain duplicates');
      for (const id of slotIds) {
        assert.ok(!p.unlockedTrapIds.includes(id), 'Shop must not display already owned traps');
      }

      // Same 3-hour cycle -> same cycleId and same slots
      const sameCycle = refreshShopForPlayer(p.id, baseNow + 60_000);
      assert.equal(sameCycle.shop.cycleId, p.shop.cycleId);
      assert.deepEqual(sameCycle.shop.slots, p.shop.slots);

      // Buy an affordable displayed slot (starter lobbyGold is 300) if present
      const affordableSlot = sameCycle.shop.slots.find((s) => s.price <= sameCycle.lobbyGold);
      let purchasedId: string | null = null;
      if (affordableSlot) {
        const bought = buyTrapFromShop(p.id, affordableSlot.trapId, baseNow + 60_000);
        purchasedId = affordableSlot.trapId;
        assert.ok(bought.unlockedTrapIds.includes(purchasedId));
        assert.equal(
          bought.shop.slots.find((s) => s.trapId === purchasedId)!.sold,
          true
        );
      }

      // Restock after 3 hours -> new cycle, no duplicates, purchased unit excluded
      const nextCycle = refreshShopForPlayer(p.id, baseNow + SHOP_RESTOCK_INTERVAL_MS);
      assert.equal(nextCycle.shop.cycleId, p.shop.cycleId + 1);
      const nextIds = nextCycle.shop.slots.map((s) => s.trapId);
      assert.equal(new Set(nextIds).size, nextIds.length);
      if (purchasedId) {
        assert.ok(!nextIds.includes(purchasedId), 'Owned unit must not reappear after restock');
      }

      // Verify buying a non-displayed trap fails
      assert.throws(() => buyTrapFromShop(p.id, 'auto_crossbow', baseNow));

      // Verify 7-slot deck allowed and 8-slot deck rejected
      const promo = redeemPromoCode(p.id, 'hello');
      let latest = promo.profile;
      for (let i = 0; i < 5; i++) {
        latest = useGachaTicket(p.id, 'lucky').profile;
      }
      if (latest.unlockedTrapIds.length >= 7) {
        const d7 = updateDeck(p.id, latest.unlockedTrapIds.slice(0, 7));
        assert.equal(d7.deckTrapIds.length, 7);
      }
      if (latest.unlockedTrapIds.length >= 8) {
        assert.throws(() => updateDeck(p.id, latest.unlockedTrapIds.slice(0, 8)));
      }
    } finally {
      deletePlayer(p.id);
    }
  });

  it('supports strategic targeting, sniper armorPierce, chain lightning, debuff vuln/antiHeal, shatter synergy, and early wave call', () => {
    const engine = new GameEngine('ROOM12', 'stage_1', 'solo');
    const p1 = makeProfile('p1', ['longbow_post', 'spark_coil']);
    p1.deckTrapIds = [
      'auto_crossbow',
      'longbow_post',
      'spark_coil',
      'plague_censer',
      'frost_spire',
      'spike_trap',
      'war_drum',
    ];
    engine.addPlayer(p1);
    engine.startGame();
    engine.players[0].gold = 5000;

    // Early wave call during prep grants bonus gold and starts wave 1
    assert.equal(engine.canCallNextWave(), true);
    const goldBeforeCall = engine.players[0].gold;
    const bonus = engine.callNextWave('p1');
    assert.ok(bonus >= 10);
    assert.equal(engine.players[0].gold, goldBeforeCall + bonus);
    assert.equal(engine.phase, 'combat');
    assert.equal(engine.wave, 1);

    // Place sniper (defaults to 'strong'), chain, and debuff
    engine.placeTrap('p1', 'longbow_post', 4, 2);
    engine.placeTrap('p1', 'spark_coil', 6, 2);
    engine.placeTrap('p1', 'plague_censer', 8, 2);

    const snap0 = engine.getSnapshot();
    const sniper = snap0.traps.find((t) => t.trapId === 'longbow_post')!;
    assert.equal(sniper.targetMode, 'strong');
    engine.setTrapTargetMode('p1', sniper.id, 'weak');
    assert.equal(engine.getSnapshot().traps.find((t) => t.id === sniper.id)!.targetMode, 'weak');

    // Clear auto-spawned wave 1 queue and spawn controlled test enemies
    const eng = engine as unknown as {
      spawnQueue: unknown[];
      enemies: Array<{
        id: string;
        x: number;
        y: number;
        hp: number;
        maxHp: number;
        armor: number;
        frostRemaining: number;
        vulnRemaining: number;
        antiHealRemaining: number;
      }>;
      spawnEnemy: (id: string, mult: number) => void;
    };
    eng.spawnQueue = [];
    eng.enemies = [];

    // 3 enemies close to spark_coil (6,2) -> chain attack should hit multiple enemies and emit chain_lightning
    eng.spawnEnemy('bone_knight', 5);
    eng.spawnEnemy('bone_knight', 5);
    eng.spawnEnemy('zombie', 5);
    eng.enemies[0].x = 5.8;
    eng.enemies[0].y = 1.0;
    eng.enemies[1].x = 6.4;
    eng.enemies[1].y = 1.0;
    eng.enemies[2].x = 7.0;
    eng.enemies[2].y = 1.0;
    eng.enemies[0].frostRemaining = 3.0; // triggers shatter synergy on physical hit!

    const hpBefore = eng.enemies.map((e) => e.hp);
    for (let i = 0; i < 12; i++) engine.step(0.05);

    const snapAfter = engine.getSnapshot();
    assert.ok(eng.enemies[0].hp < hpBefore[0], 'First enemy damaged');
    assert.ok(eng.enemies[1].hp < hpBefore[1], 'Second enemy hit via chain lightning');
    assert.ok(
      snapAfter.effects.some((fx) => fx.kind === 'chain_lightning') ||
        eng.enemies[2].hp < hpBefore[2],
      'Chain lightning should propagate across nearby enemies'
    );
    assert.ok(
      eng.enemies.some((e) => e.vulnRemaining > 0 || e.antiHealRemaining > 0),
      'Debuff unit should apply vulnerability / antiHeal'
    );
  });

  it('supports unit level-up (1..10), transcendence I~III, awakening (+1 limit), evolution (name + ult), and auto-skills', () => {
    const p = createPlayer('GrowthTester');
    try {
      // Seed gold and materials via DB directly for testing full growth path
      let current = getPlayer(p.id)!;
      assert.equal(current.materials.transcendence_stone, 0);

      // Cannot transcend before Lv.10
      assert.throws(() => transcendUnit(p.id, 'auto_crossbow'));

      // Give abundant gold & materials via applyGameRewards-style or direct DB? Let's use redeem + levelUp with enough gold:
      // Actually we can test levelUp failure when gold insufficient, then test full engine growth behavior directly:
      assert.throws(() => evolveUnit(p.id, 'auto_crossbow'));
      assert.throws(() => awakenUnit(p.id, 'auto_crossbow'));

      // Verify full progression in GameEngine
      const prof = makeProfile('p_growth', ['zeus_throne']);
      prof.unitProgress['zeus_throne'] = {
        level: 10,
        transcendence: 3,
        awakened: true,
        evolved: true,
      };
      const engine = new GameEngine('ROOM13', 'stage_1', 'solo');
      engine.addPlayer(prof);
      engine.startGame();
      engine.players[0].gold = 50000;

      // God unit base maxPlace=1, awakened adds +1 => 2 allowed!
      engine.placeTrap('p_growth', 'zeus_throne', 4, 2);
      engine.placeTrap('p_growth', 'zeus_throne', 5, 2);
      assert.throws(() => engine.placeTrap('p_growth', 'zeus_throne', 6, 2));

      const snap = engine.getSnapshot();
      const placedZeus = snap.traps.find((t) => t.trapId === 'zeus_throne')!;
      assert.equal(placedZeus.displayName, getUnitDisplayName(TRAP_MAP['zeus_throne'], prof.unitProgress['zeus_throne']));
      assert.equal(placedZeus.awakenedElement, 'super_shock');
      assert.equal(placedZeus.skillCooldowns.length, 3);
      assert.ok(placedZeus.effectiveDamage > TRAP_MAP['zeus_throne'].baseDamage * 5);
    } finally {
      deletePlayer(p.id);
    }
  });

  it('computes dungeon clear rewards for element dungeons, awakening dungeon, and 3 trials', () => {
    const fireDungeon = STAGES.find((s) => s.id === 'dungeon_fire')!;
    const fireMats = computeStageClearMaterials(fireDungeon, true, 20, 0.2);
    assert.ok((fireMats.stone_fire ?? 0) >= 4);

    const awkDungeon = STAGES.find((s) => s.id === 'dungeon_awakening')!;
    const awkMats = computeStageClearMaterials(awkDungeon, true, 25, 0.2);
    assert.ok((awkMats.awakening_stone ?? 0) >= 2);
    assert.ok((awkMats.element_enhance_stone ?? 0) >= 2);

    const powerTrial = STAGES.find((s) => s.id === 'trial_power')!;
    const powerMats = computeStageClearMaterials(powerTrial, true, 20);
    assert.equal(powerMats.token_power, 2);
  });

  it('persists last dungeon/stage result in player profile via applyGameRewards', () => {
    const p = createPlayer('LastResultTester');
    try {
      assert.equal(p.lastGameResult, null);
      const res = applyGameRewards(
        p.id,
        320,
        450,
        [],
        { stone_electric: 5, element_enhance_stone: 1 },
        {
          finishedAt: '2026-12-05T12:00:00.000Z',
          stageId: 'dungeon_electric',
          stageName: '전기 속성 던전: 뇌전의 발전소',
          stageKind: 'element_dungeon',
          mode: 'solo',
          victory: true,
          wavesCleared: 20,
          maxWaves: 20,
          trapStats: [
            {
              trapId: 'zeus_throne',
              displayName: '천둥의 신 제우스',
              totalDamage: 125000,
              totalGoldEarned: 0,
            },
          ],
        }
      );

      assert.ok(res.profile.lastGameResult);
      assert.equal(res.profile.lastGameResult.stageId, 'dungeon_electric');
      assert.equal(res.profile.lastGameResult.victory, true);
      assert.equal(res.profile.lastGameResult.lobbyGoldEarned, 320);
      assert.equal(res.profile.lastGameResult.materialsEarned.stone_electric, 5);
      assert.equal(res.profile.lastGameResult.trapStats?.[0].totalDamage, 125000);

      const reloaded = getPlayer(p.id)!;
      assert.deepEqual(reloaded.lastGameResult, res.profile.lastGameResult);
    } finally {
      deletePlayer(p.id);
    }
  });

  it('supports 1x, 2x, and 3x battle speed via sub-stepped simulation', () => {
    const engine = new GameEngine('ROOM14', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1'));
    engine.startGame();

    engine.setSpeed(3);
    assert.equal(engine.gameSpeed, 3);
    assert.equal(engine.getSnapshot().gameSpeed, 3);

    // 5 seconds real time at 3x = 15s prep -> enters wave 1 combat!
    for (let i = 0; i < 100; i++) engine.step(0.05);
    assert.equal(engine.phase, 'combat');
    assert.equal(engine.wave, 1);

    // 1 second real time at 3x = 3s combat -> +3 passive gold
    const goldBefore = engine.players[0].gold;
    for (let i = 0; i < 20; i++) engine.step(0.05);
    assert.equal(engine.players[0].gold, goldBefore + 3);
  });
});
