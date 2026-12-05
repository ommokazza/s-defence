import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  BossDropItem,
  DEFAULT_MATERIALS,
  GACHA_DUPLICATE_REFUND,
  GACHA_GRADE_ORDER,
  GachaTicketType,
  getAwakeningRequirement,
  getEvolutionRequirement,
  getTranscendenceRequirement,
  getUnitLevelUpCost,
  LastGameResult,
  LEVEL_REWARDS,
  MATERIAL_ITEM_META,
  MaterialInventory,
  MAX_DECK_SIZE,
  MAX_UNIT_LEVEL,
  normalizeUnitProgress,
  PlayerProfile,
  ProgressionMaterialKey,
  RelicType,
  rollGachaGrade,
  rollShopGrade,
  SHOP_RESTOCK_INTERVAL_MS,
  SHOP_SLOT_COUNT,
  ShopSlot,
  ShopState,
  STARTER_TRAP_IDS,
  TRAP_MAP,
  TRAPS,
  UnitGrade,
  UnitProgress,
  xpNeededForLevel,
} from '@s-defence/shared';

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 's-defence.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    sync_code TEXT UNIQUE NOT NULL,
    nickname TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    xp INTEGER NOT NULL DEFAULT 0,
    lobby_gold INTEGER NOT NULL DEFAULT 300,
    gacha_tickets INTEGER NOT NULL DEFAULT 1,
    lucky_gacha_tickets INTEGER NOT NULL DEFAULT 0,
    redeemed_codes TEXT NOT NULL DEFAULT '[]',
    unlocked_traps TEXT NOT NULL,
    deck_traps TEXT NOT NULL,
    claimed_rewards TEXT NOT NULL DEFAULT '[]',
    gold_potions INTEGER NOT NULL DEFAULT 0,
    xp_potions INTEGER NOT NULL DEFAULT 0,
    active_gold_boost INTEGER NOT NULL DEFAULT 0,
    active_xp_boost INTEGER NOT NULL DEFAULT 0,
    relics TEXT NOT NULL DEFAULT '{}',
    shop_cycle_id INTEGER NOT NULL DEFAULT 0,
    shop_slots TEXT NOT NULL DEFAULT '[]',
    tutorial_completed INTEGER NOT NULL DEFAULT 0,
    materials TEXT NOT NULL DEFAULT '{}',
    unit_progress TEXT NOT NULL DEFAULT '{}',
    last_game_result TEXT DEFAULT NULL,
    created_at TEXT NOT NULL
  );
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('players', 'lucky_gacha_tickets', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('players', 'redeemed_codes', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('players', 'shop_cycle_id', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('players', 'shop_slots', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('players', 'tutorial_completed', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('players', 'materials', "TEXT NOT NULL DEFAULT '{}'");
ensureColumn('players', 'unit_progress', "TEXT NOT NULL DEFAULT '{}'");
ensureColumn('players', 'last_game_result', 'TEXT DEFAULT NULL');

interface PlayerRow {
  id: string;
  sync_code: string;
  nickname: string;
  level: number;
  xp: number;
  lobby_gold: number;
  gacha_tickets: number;
  lucky_gacha_tickets: number;
  redeemed_codes: string;
  unlocked_traps: string;
  deck_traps: string;
  claimed_rewards: string;
  gold_potions: number;
  xp_potions: number;
  active_gold_boost: number;
  active_xp_boost: number;
  relics: string;
  shop_cycle_id: number;
  shop_slots: string;
  tutorial_completed: number;
  materials: string;
  unit_progress: string;
  last_game_result: string | null;
}

const DEFAULT_RELICS: Record<RelicType, number> = {
  ranged_dmg_pct: 0,
  melee_dmg_pct: 0,
  economy_gain_pct: 0,
  support_power_pct: 0,
  start_gold_flat: 0,
};

export function getCurrentShopCycle(nowMs = Date.now()): {
  cycleId: number;
  nextRestockAt: number;
} {
  const cycleId = Math.floor(nowMs / SHOP_RESTOCK_INTERVAL_MS);
  const nextRestockAt = (cycleId + 1) * SHOP_RESTOCK_INTERVAL_MS;
  return { cycleId, nextRestockAt };
}

export function generateShopSlots(unlockedTrapIds: string[]): ShopSlot[] {
  const ownedSet = new Set(unlockedTrapIds);
  const candidates = TRAPS.filter(
    (t) =>
      t.unlockSource !== 'starter' &&
      t.unlockSource !== 'level' &&
      Boolean(t.shopPrice) &&
      !ownedSet.has(t.id)
  );

  const pickedIds = new Set<string>();
  const slots: ShopSlot[] = [];
  const targetCount = Math.min(SHOP_SLOT_COUNT, candidates.length);

  for (let i = 0; i < targetCount; i++) {
    const rolledGrade = rollShopGrade();
    const rolledIdx = GACHA_GRADE_ORDER.indexOf(rolledGrade);

    let pool = candidates.filter((t) => t.grade === rolledGrade && !pickedIds.has(t.id));

    // Fallback to nearest lower grade first, then higher grade if empty
    if (pool.length === 0) {
      for (let dist = 1; dist < GACHA_GRADE_ORDER.length && pool.length === 0; dist++) {
        if (rolledIdx - dist >= 0) {
          const lowerGrade = GACHA_GRADE_ORDER[rolledIdx - dist];
          pool = candidates.filter((t) => t.grade === lowerGrade && !pickedIds.has(t.id));
        }
        if (pool.length === 0 && rolledIdx + dist < GACHA_GRADE_ORDER.length) {
          const upperGrade = GACHA_GRADE_ORDER[rolledIdx + dist];
          pool = candidates.filter((t) => t.grade === upperGrade && !pickedIds.has(t.id));
        }
      }
    }

    if (pool.length === 0) break;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    pickedIds.add(picked.id);
    slots.push({
      trapId: picked.id,
      price: picked.shopPrice!,
      sold: false,
    });
  }

  return slots;
}

function ensureShopSyncedForRow(row: PlayerRow, nowMs = Date.now()): ShopState {
  const { cycleId, nextRestockAt } = getCurrentShopCycle(nowMs);
  const unlockedTrapIds = JSON.parse(row.unlocked_traps) as string[];
  let slots: ShopSlot[] = [];
  try {
    slots = JSON.parse(row.shop_slots || '[]') as ShopSlot[];
  } catch {
    slots = [];
  }

  // Filter out any invalid/removed trap IDs from stale DB rows
  const validSlots = slots.filter((s) => Boolean(TRAP_MAP[s.trapId]));
  const needsRestock =
    row.shop_cycle_id !== cycleId ||
    validSlots.length !== slots.length ||
    (row.shop_cycle_id === 0 && validSlots.length === 0);

  if (needsRestock) {
    const freshSlots = generateShopSlots(unlockedTrapIds);
    db.prepare('UPDATE players SET shop_cycle_id = ?, shop_slots = ? WHERE id = ?').run(
      cycleId,
      JSON.stringify(freshSlots),
      row.id
    );
    row.shop_cycle_id = cycleId;
    row.shop_slots = JSON.stringify(freshSlots);
    return { cycleId, nextRestockAt, slots: freshSlots };
  }

  return { cycleId, nextRestockAt, slots: validSlots };
}

function rowToProfile(row: PlayerRow, nowMs = Date.now()): PlayerProfile {
  const parsedRelics = JSON.parse(row.relics || '{}') as Partial<Record<RelicType, number>>;
  const parsedMaterials = JSON.parse(row.materials || '{}') as Partial<MaterialInventory>;
  const rawProgress = JSON.parse(row.unit_progress || '{}') as Record<
    string,
    Partial<UnitProgress>
  >;
  const unitProgress: Record<string, UnitProgress> = {};
  for (const [trapId, prog] of Object.entries(rawProgress)) {
    unitProgress[trapId] = normalizeUnitProgress(prog);
  }
  let lastGameResult: LastGameResult | null = null;
  if (row.last_game_result) {
    try {
      lastGameResult = JSON.parse(row.last_game_result) as LastGameResult;
    } catch {
      lastGameResult = null;
    }
  }
  const shop = ensureShopSyncedForRow(row, nowMs);
  return {
    id: row.id,
    syncCode: row.sync_code,
    nickname: row.nickname,
    level: row.level,
    xp: row.xp,
    xpToNext: xpNeededForLevel(row.level),
    lobbyGold: row.lobby_gold,
    gachaTickets: row.gacha_tickets,
    luckyGachaTickets: row.lucky_gacha_tickets ?? 0,
    redeemedCodes: JSON.parse(row.redeemed_codes || '[]'),
    unlockedTrapIds: JSON.parse(row.unlocked_traps),
    deckTrapIds: JSON.parse(row.deck_traps),
    claimedLevelRewards: JSON.parse(row.claimed_rewards),
    tutorialCompleted: (row.tutorial_completed ?? 0) === 1,
    shop,
    potions: {
      goldBoostCharges: row.gold_potions,
      xpBoostCharges: row.xp_potions,
      activeGoldBoost: row.active_gold_boost === 1,
      activeXpBoost: row.active_xp_boost === 1,
    },
    relics: { ...DEFAULT_RELICS, ...parsedRelics },
    materials: { ...DEFAULT_MATERIALS, ...parsedMaterials },
    unitProgress,
    lastGameResult,
  };
}

function generateSyncCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function getPlayer(playerId: string, nowMs = Date.now()): PlayerProfile | null {
  const stmt = db.prepare('SELECT * FROM players WHERE id = ?');
  const row = stmt.get(playerId) as PlayerRow | undefined;
  return row ? rowToProfile(row, nowMs) : null;
}

export function refreshShopForPlayer(playerId: string, nowMs = Date.now()): PlayerProfile {
  const profile = getPlayer(playerId, nowMs);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  return profile;
}

export function createPlayer(nickname = '수호자', nowMs = Date.now()): PlayerProfile {
  const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let syncCode = generateSyncCode();
  while (db.prepare('SELECT 1 FROM players WHERE sync_code = ?').get(syncCode)) {
    syncCode = generateSyncCode();
  }
  const starter = JSON.stringify(STARTER_TRAP_IDS);
  const { cycleId } = getCurrentShopCycle(nowMs);
  const initialSlots = generateShopSlots(STARTER_TRAP_IDS);

  const stmt = db.prepare(`
    INSERT INTO players (
      id, sync_code, nickname, level, xp, lobby_gold, gacha_tickets,
      lucky_gacha_tickets, redeemed_codes,
      unlocked_traps, deck_traps, claimed_rewards, gold_potions, xp_potions,
      active_gold_boost, active_xp_boost, relics,
      shop_cycle_id, shop_slots, tutorial_completed, materials, unit_progress, created_at
    ) VALUES (?, ?, ?, 1, 0, 300, 1, 0, '[]', ?, ?, '[]', 0, 0, 0, 0, ?, ?, ?, 0, ?, '{}', ?)
  `);
  stmt.run(
    id,
    syncCode,
    nickname,
    starter,
    starter,
    JSON.stringify(DEFAULT_RELICS),
    cycleId,
    JSON.stringify(initialSlots),
    JSON.stringify(DEFAULT_MATERIALS),
    new Date(nowMs).toISOString()
  );
  return getPlayer(id, nowMs)!;
}

export function getOrCreatePlayer(playerId?: string): PlayerProfile {
  if (playerId) {
    const existing = getPlayer(playerId);
    if (existing) return existing;
  }
  return createPlayer();
}

export function getPlayerBySyncCode(syncCode: string): PlayerProfile | null {
  const stmt = db.prepare('SELECT * FROM players WHERE sync_code = ?');
  const row = stmt.get(syncCode.trim().toUpperCase()) as PlayerRow | undefined;
  return row ? rowToProfile(row) : null;
}

export function updateNickname(playerId: string, nickname: string): PlayerProfile {
  const clean = nickname.trim().slice(0, 16) || '수호자';
  db.prepare('UPDATE players SET nickname = ? WHERE id = ?').run(clean, playerId);
  return getPlayer(playerId)!;
}

export function completeTutorial(playerId: string): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  db.prepare('UPDATE players SET tutorial_completed = 1 WHERE id = ?').run(playerId);
  return getPlayer(playerId)!;
}

export function buyTrapFromShop(
  playerId: string,
  trapId: string,
  nowMs = Date.now()
): PlayerProfile {
  const profile = getPlayer(playerId, nowMs);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const trap = TRAP_MAP[trapId];
  if (!trap) {
    throw new Error('상점에서 구매할 수 없는 유닛입니다.');
  }

  const slotIdx = profile.shop.slots.findIndex((s) => s.trapId === trapId);
  if (slotIdx === -1) {
    throw new Error('현재 상점에 진열된 유닛이 아닙니다. 다음 재입고를 기다려주세요.');
  }
  const slot = profile.shop.slots[slotIdx];
  if (slot.sold || profile.unlockedTrapIds.includes(trapId)) {
    throw new Error('이미 구매하거나 보유한 유닛입니다.');
  }
  if (profile.lobbyGold < slot.price) {
    throw new Error('로비 골드가 부족합니다.');
  }

  const nextSlots = profile.shop.slots.map((s, i) => (i === slotIdx ? { ...s, sold: true } : s));
  const nextUnlocked = [...profile.unlockedTrapIds, trapId];
  const nextDeck =
    profile.deckTrapIds.length < MAX_DECK_SIZE
      ? [...profile.deckTrapIds, trapId]
      : profile.deckTrapIds;

  db.prepare(
    'UPDATE players SET lobby_gold = ?, unlocked_traps = ?, deck_traps = ?, shop_slots = ? WHERE id = ?'
  ).run(
    profile.lobbyGold - slot.price,
    JSON.stringify(nextUnlocked),
    JSON.stringify(nextDeck),
    JSON.stringify(nextSlots),
    playerId
  );
  return getPlayer(playerId, nowMs)!;
}

export function updateDeck(playerId: string, deckTrapIds: string[]): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const unique = Array.from(new Set(deckTrapIds)).filter((id) =>
    profile.unlockedTrapIds.includes(id)
  );
  if (unique.length < 1 || unique.length > MAX_DECK_SIZE) {
    throw new Error(`덱은 1개 이상 최대 ${MAX_DECK_SIZE}개까지 편성할 수 있습니다.`);
  }
  db.prepare('UPDATE players SET deck_traps = ? WHERE id = ?').run(
    JSON.stringify(unique),
    playerId
  );
  return getPlayer(playerId)!;
}

export function claimLevelReward(playerId: string, level: number): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const reward = LEVEL_REWARDS.find((r) => r.level === level);
  if (!reward) throw new Error('존재하지 않는 레벨 보상입니다.');
  if (profile.level < level) throw new Error(`레벨 ${level} 달성 후 수령할 수 있습니다.`);
  if (profile.claimedLevelRewards.includes(level)) {
    throw new Error('이미 수령한 보상입니다.');
  }
  const nextUnlocked = Array.from(new Set([...profile.unlockedTrapIds, reward.trapId]));
  const nextClaimed = [...profile.claimedLevelRewards, level];
  const nextDeck =
    profile.deckTrapIds.length < MAX_DECK_SIZE && !profile.deckTrapIds.includes(reward.trapId)
      ? [...profile.deckTrapIds, reward.trapId]
      : profile.deckTrapIds;
  db.prepare(
    'UPDATE players SET unlocked_traps = ?, claimed_rewards = ?, deck_traps = ? WHERE id = ?'
  ).run(
    JSON.stringify(nextUnlocked),
    JSON.stringify(nextClaimed),
    JSON.stringify(nextDeck),
    playerId
  );
  return getPlayer(playerId)!;
}

export interface GachaResult {
  profile: PlayerProfile;
  trapId: string;
  grade: UnitGrade;
  ticketType: GachaTicketType;
  isDuplicate: boolean;
  refundGold: number;
}

export function useGachaTicket(
  playerId: string,
  ticketType: GachaTicketType = 'normal'
): GachaResult {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');

  if (ticketType === 'lucky') {
    if (profile.luckyGachaTickets < 1) throw new Error('행운 유닛 뽑기권이 부족합니다.');
  } else {
    if (profile.gachaTickets < 1) throw new Error('일반 유닛 뽑기권이 부족합니다.');
  }

  const rolledGrade = rollGachaGrade(ticketType);
  const gradePool = TRAPS.filter((t) => t.grade === rolledGrade);
  const pool = gradePool.length > 0 ? gradePool : TRAPS;
  const picked = pool[Math.floor(Math.random() * pool.length)];

  const isDuplicate = profile.unlockedTrapIds.includes(picked.id);
  const refundGold = isDuplicate ? GACHA_DUPLICATE_REFUND[picked.grade] : 0;
  const nextUnlocked = isDuplicate
    ? profile.unlockedTrapIds
    : [...profile.unlockedTrapIds, picked.id];
  const nextDeck =
    !isDuplicate && profile.deckTrapIds.length < MAX_DECK_SIZE
      ? [...profile.deckTrapIds, picked.id]
      : profile.deckTrapIds;

  const nextNormal = ticketType === 'normal' ? profile.gachaTickets - 1 : profile.gachaTickets;
  const nextLucky =
    ticketType === 'lucky' ? profile.luckyGachaTickets - 1 : profile.luckyGachaTickets;

  db.prepare(
    'UPDATE players SET gacha_tickets = ?, lucky_gacha_tickets = ?, lobby_gold = ?, unlocked_traps = ?, deck_traps = ? WHERE id = ?'
  ).run(
    nextNormal,
    nextLucky,
    profile.lobbyGold + refundGold,
    JSON.stringify(nextUnlocked),
    JSON.stringify(nextDeck),
    playerId
  );

  return {
    profile: getPlayer(playerId)!,
    trapId: picked.id,
    grade: picked.grade,
    ticketType,
    isDuplicate,
    refundGold,
  };
}

export interface RedeemCodeResult {
  profile: PlayerProfile;
  message: string;
}

export function redeemPromoCode(playerId: string, rawCode: string): RedeemCodeResult {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');

  const code = rawCode.trim().toLowerCase();
  if (!code) throw new Error('코드를 입력해주세요.');

  if (code === 'hello') {
    if (profile.redeemedCodes.includes('hello')) {
      throw new Error('이미 사용한 코드입니다.');
    }
    const nextCodes = [...profile.redeemedCodes, 'hello'];
    db.prepare(
      'UPDATE players SET lucky_gacha_tickets = lucky_gacha_tickets + 5, redeemed_codes = ? WHERE id = ?'
    ).run(JSON.stringify(nextCodes), playerId);
    return {
      profile: getPlayer(playerId)!,
      message: '코드 적용 완료! 행운 유닛 뽑기권 5장이 지급되었습니다.',
    };
  }

  if (code === 'dbtldnjs') {
    if (profile.redeemedCodes.includes('dbtldnjs')) {
      throw new Error('이미 사용한 코드입니다.');
    }
    const rewardTraps = TRAPS.filter(
      (t) => t.grade === 'transcendent' || t.grade === 'god'
    ).map((t) => t.id);
    const newlyUnlocked = rewardTraps.filter((id) => !profile.unlockedTrapIds.includes(id));
    const nextUnlocked = Array.from(new Set([...profile.unlockedTrapIds, ...rewardTraps]));
    const nextDeck = [...profile.deckTrapIds];
    for (const id of rewardTraps) {
      if (nextDeck.length >= MAX_DECK_SIZE) break;
      if (!nextDeck.includes(id)) nextDeck.push(id);
    }
    const nextCodes = [...profile.redeemedCodes, 'dbtldnjs'];
    db.prepare(
      'UPDATE players SET unlocked_traps = ?, deck_traps = ?, redeemed_codes = ? WHERE id = ?'
    ).run(
      JSON.stringify(nextUnlocked),
      JSON.stringify(nextDeck),
      JSON.stringify(nextCodes),
      playerId
    );
    return {
      profile: getPlayer(playerId)!,
      message: `코드 적용 완료! 모든 초월·신 등급 유닛 ${rewardTraps.length}종(신규 ${newlyUnlocked.length}종)이 지급되었습니다.`,
    };
  }

  throw new Error('유효하지 않은 코드입니다.');
}

function assertOwnedUnit(profile: PlayerProfile, trapId: string) {
  const def = TRAP_MAP[trapId];
  if (!def) throw new Error('존재하지 않는 유닛입니다.');
  if (!profile.unlockedTrapIds.includes(trapId)) {
    throw new Error('보유하지 않은 유닛입니다.');
  }
  return def;
}

function consumeGrowthCost(
  profile: PlayerProfile,
  goldCost: number,
  materialsCost: Partial<MaterialInventory>
): { nextGold: number; nextMaterials: MaterialInventory } {
  if (profile.lobbyGold < goldCost) {
    throw new Error(`로비 골드가 부족합니다. (필요: ${goldCost.toLocaleString()}G)`);
  }
  const nextMaterials = { ...profile.materials };
  for (const [key, reqAmt] of Object.entries(materialsCost) as Array<
    [ProgressionMaterialKey, number]
  >) {
    if (!reqAmt || reqAmt <= 0) continue;
    const have = nextMaterials[key] ?? 0;
    if (have < reqAmt) {
      const meta = MATERIAL_ITEM_META[key];
      throw new Error(`${meta.name}이(가) 부족합니다. (보유 ${have} / 필요 ${reqAmt})`);
    }
    nextMaterials[key] = have - reqAmt;
  }
  return {
    nextGold: profile.lobbyGold - goldCost,
    nextMaterials,
  };
}

function saveUnitGrowth(
  playerId: string,
  nextGold: number,
  nextMaterials: MaterialInventory,
  nextProgressMap: Record<string, UnitProgress>
): PlayerProfile {
  db.prepare(
    'UPDATE players SET lobby_gold = ?, materials = ?, unit_progress = ? WHERE id = ?'
  ).run(nextGold, JSON.stringify(nextMaterials), JSON.stringify(nextProgressMap), playerId);
  return getPlayer(playerId)!;
}

export function levelUpUnit(playerId: string, trapId: string): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const def = assertOwnedUnit(profile, trapId);
  const current = normalizeUnitProgress(profile.unitProgress[trapId]);
  const cost = getUnitLevelUpCost(def.grade, current.level);
  if (cost === null) {
    throw new Error(`이미 최대 레벨(Lv.${MAX_UNIT_LEVEL})에 도달했습니다.`);
  }
  const { nextGold, nextMaterials } = consumeGrowthCost(profile, cost, {});
  const nextProgressMap = {
    ...profile.unitProgress,
    [trapId]: { ...current, level: current.level + 1 },
  };
  return saveUnitGrowth(playerId, nextGold, nextMaterials, nextProgressMap);
}

export function transcendUnit(playerId: string, trapId: string): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const def = assertOwnedUnit(profile, trapId);
  const current = normalizeUnitProgress(profile.unitProgress[trapId]);
  if (current.level < MAX_UNIT_LEVEL) {
    throw new Error(`초월하려면 먼저 유닛 레벨 ${MAX_UNIT_LEVEL}을 달성해야 합니다.`);
  }
  const req = getTranscendenceRequirement(def.grade, current.transcendence, def.element);
  if (!req) {
    throw new Error('이미 최대 초월(III) 단계입니다.');
  }
  const { nextGold, nextMaterials } = consumeGrowthCost(profile, req.gold, req.materials);
  const nextProgressMap = {
    ...profile.unitProgress,
    [trapId]: { ...current, transcendence: req.targetTier },
  };
  return saveUnitGrowth(playerId, nextGold, nextMaterials, nextProgressMap);
}

export function awakenUnit(playerId: string, trapId: string): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const def = assertOwnedUnit(profile, trapId);
  const current = normalizeUnitProgress(profile.unitProgress[trapId]);
  if (current.transcendence < 3) {
    throw new Error('각성하려면 먼저 초월 III을 달성해야 합니다.');
  }
  if (current.awakened) {
    throw new Error('이미 각성이 완료된 유닛입니다.');
  }
  const req = getAwakeningRequirement(def.grade, def.element);
  const { nextGold, nextMaterials } = consumeGrowthCost(profile, req.gold, req.materials);
  const nextProgressMap = {
    ...profile.unitProgress,
    [trapId]: { ...current, awakened: true },
  };
  return saveUnitGrowth(playerId, nextGold, nextMaterials, nextProgressMap);
}

export function evolveUnit(playerId: string, trapId: string): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const def = assertOwnedUnit(profile, trapId);
  const current = normalizeUnitProgress(profile.unitProgress[trapId]);
  if (!current.awakened) {
    throw new Error('진화하려면 먼저 각성을 완료해야 합니다.');
  }
  if (current.evolved) {
    throw new Error('이미 진화가 완료된 유닛입니다.');
  }
  const req = getEvolutionRequirement(def.grade);
  const { nextGold, nextMaterials } = consumeGrowthCost(profile, req.gold, req.materials);
  const nextProgressMap = {
    ...profile.unitProgress,
    [trapId]: { ...current, evolved: true },
  };
  return saveUnitGrowth(playerId, nextGold, nextMaterials, nextProgressMap);
}

export function deletePlayer(playerId: string): void {
  db.prepare('DELETE FROM players WHERE id = ?').run(playerId);
}

export function activatePotion(playerId: string, kind: 'gold' | 'xp'): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  if (kind === 'gold') {
    if (profile.potions.goldBoostCharges < 1) throw new Error('골드 포션이 부족합니다.');
    if (profile.potions.activeGoldBoost) throw new Error('이미 골드 부스트가 활성화되어 있습니다.');
    db.prepare(
      'UPDATE players SET gold_potions = gold_potions - 1, active_gold_boost = 1 WHERE id = ?'
    ).run(playerId);
  } else {
    if (profile.potions.xpBoostCharges < 1) throw new Error('경험치 포션이 부족합니다.');
    if (profile.potions.activeXpBoost) throw new Error('이미 경험치 부스트가 활성화되어 있습니다.');
    db.prepare(
      'UPDATE players SET xp_potions = xp_potions - 1, active_xp_boost = 1 WHERE id = ?'
    ).run(playerId);
  }
  return getPlayer(playerId)!;
}

export function applyGameRewards(
  playerId: string,
  baseLobbyGold: number,
  baseXp: number,
  drops: BossDropItem[],
  materialsEarned: Partial<MaterialInventory> = {},
  lastResultMeta?: Omit<
    LastGameResult,
    'lobbyGoldEarned' | 'xpEarned' | 'bossDrops' | 'materialsEarned'
  >
): { profile: PlayerProfile; finalGold: number; finalXp: number } {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');

  const finalGold = profile.potions.activeGoldBoost ? baseLobbyGold * 2 : baseLobbyGold;
  const finalXp = profile.potions.activeXpBoost ? baseXp * 2 : baseXp;

  let level = profile.level;
  let xp = profile.xp + finalXp;
  while (xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level);
    level += 1;
  }

  let goldPotions = profile.potions.goldBoostCharges;
  let xpPotions = profile.potions.xpBoostCharges;
  let tickets = profile.gachaTickets;
  let luckyTickets = profile.luckyGachaTickets;
  const relics = { ...profile.relics };
  const materials = { ...profile.materials };

  for (const drop of drops) {
    if (drop.kind === 'gold_potion') goldPotions += drop.amount;
    else if (drop.kind === 'xp_potion') xpPotions += drop.amount;
    else if (drop.kind === 'gacha_ticket') tickets += drop.amount;
    else if (drop.kind === 'lucky_gacha_ticket') luckyTickets += drop.amount;
    else if (drop.kind === 'relic' && drop.relicType) {
      relics[drop.relicType] = (relics[drop.relicType] || 0) + drop.amount;
    }
  }

  for (const [k, amt] of Object.entries(materialsEarned) as Array<
    [ProgressionMaterialKey, number]
  >) {
    if (amt && amt > 0) {
      materials[k] = (materials[k] || 0) + amt;
    }
  }

  const nextLastResult: LastGameResult | null = lastResultMeta
    ? {
        ...lastResultMeta,
        lobbyGoldEarned: finalGold,
        xpEarned: finalXp,
        bossDrops: drops,
        materialsEarned,
      }
    : profile.lastGameResult;

  db.prepare(`
    UPDATE players SET
      level = ?,
      xp = ?,
      lobby_gold = lobby_gold + ?,
      gacha_tickets = ?,
      lucky_gacha_tickets = ?,
      gold_potions = ?,
      xp_potions = ?,
      active_gold_boost = 0,
      active_xp_boost = 0,
      relics = ?,
      materials = ?,
      last_game_result = ?
    WHERE id = ?
  `).run(
    level,
    xp,
    finalGold,
    tickets,
    luckyTickets,
    goldPotions,
    xpPotions,
    JSON.stringify(relics),
    JSON.stringify(materials),
    nextLastResult ? JSON.stringify(nextLastResult) : null,
    playerId
  );

  return {
    profile: getPlayer(playerId)!,
    finalGold,
    finalXp,
  };
}
