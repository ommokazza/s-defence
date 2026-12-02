import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PlayerProfile, STARTER_TRAP_IDS, TRAPS } from '@s-defence/shared';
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
    assert.equal(engine.players[0].trapLimit, 13);
  });
});
