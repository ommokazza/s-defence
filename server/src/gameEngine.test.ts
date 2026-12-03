import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENEMY_MAP,
  extractWaypointsFromGrid,
  GACHA_RATES,
  MATERIALS,
  PlayerProfile,
  STAGES,
  STARTER_TRAP_IDS,
  TRAPS,
  validateCustomStage,
} from '@s-defence/shared';
import { createPlayer, deletePlayer, redeemPromoCode, useGachaTicket } from './db.js';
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
    deckTrapIds: [...STARTER_TRAP_IDS, ...extraDeck].slice(0, 6),
    claimedLevelRewards: [],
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

  it('enforces per-unit placement limits scaled by grade (common 8, legendary 2)', () => {
    const engine = new GameEngine('ROOM07', 'stage_1', 'solo');
    engine.addPlayer(makeProfile('p1', ['hell_obelisk']));
    engine.startGame();
    engine.players[0].gold = 50000;

    // Common unit (auto_crossbow): up to 8 allowed
    for (let x = 0; x < 8; x++) {
      engine.placeTrap('p1', 'auto_crossbow', x, 0);
    }
    assert.equal(engine.players[0].placedCountByTrap['auto_crossbow'], 8);
    assert.throws(() => engine.placeTrap('p1', 'auto_crossbow', 8, 0));

    // Another unit can still be placed independently (not capped at 12 total)
    for (let x = 0; x < 6; x++) {
      engine.placeTrap('p1', 'scarecrow_farm', x, 2);
    }
    assert.equal(engine.players[0].trapCount, 14);

    // Legendary unit (hell_obelisk): max 2 allowed
    engine.placeTrap('p1', 'hell_obelisk', 8, 2);
    engine.placeTrap('p1', 'hell_obelisk', 9, 2);
    assert.throws(() => engine.placeTrap('p1', 'hell_obelisk', 10, 2));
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
    assert.equal(eng.getEnemyMoveSpeedMult(e), 0.75);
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

  it('supports normal/lucky gacha probabilities and hello promo code granting 5 lucky tickets once', () => {
    const normalSum = Object.values(GACHA_RATES.normal).reduce((a, b) => a + b, 0);
    const luckySum = Object.values(GACHA_RATES.lucky).reduce((a, b) => a + b, 0);
    assert.equal(normalSum, 100);
    assert.equal(luckySum, 100);
    assert.ok(GACHA_RATES.lucky.legendary > GACHA_RATES.normal.legendary);

    const p = createPlayer('GachaTester');
    try {
      assert.equal(p.gachaTickets, 1);
      assert.equal(p.luckyGachaTickets, 0);

      const redeemed = redeemPromoCode(p.id, 'hello');
      assert.equal(redeemed.profile.luckyGachaTickets, 5);
      assert.throws(() => redeemPromoCode(p.id, 'HELLO'));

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

  it('defines 5 valid stages with orthogonal in-bounds waypoints and 300 tower HP', () => {
    assert.ok(STAGES.length >= 5);
    for (const st of STAGES) {
      assert.equal(st.towerMaxHp, 300);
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
});
