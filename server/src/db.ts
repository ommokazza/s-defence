import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  BossDropItem,
  LEVEL_REWARDS,
  PlayerProfile,
  RelicType,
  STARTER_TRAP_IDS,
  TRAP_MAP,
  TRAPS,
  xpNeededForLevel,
} from '@s-defence/shared';

const dataDir = path.resolve(process.cwd(), 'data');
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
    unlocked_traps TEXT NOT NULL,
    deck_traps TEXT NOT NULL,
    claimed_rewards TEXT NOT NULL DEFAULT '[]',
    gold_potions INTEGER NOT NULL DEFAULT 0,
    xp_potions INTEGER NOT NULL DEFAULT 0,
    active_gold_boost INTEGER NOT NULL DEFAULT 0,
    active_xp_boost INTEGER NOT NULL DEFAULT 0,
    relics TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
`);

interface PlayerRow {
  id: string;
  sync_code: string;
  nickname: string;
  level: number;
  xp: number;
  lobby_gold: number;
  gacha_tickets: number;
  unlocked_traps: string;
  deck_traps: string;
  claimed_rewards: string;
  gold_potions: number;
  xp_potions: number;
  active_gold_boost: number;
  active_xp_boost: number;
  relics: string;
}

const DEFAULT_RELICS: Record<RelicType, number> = {
  ranged_dmg_pct: 0,
  melee_dmg_pct: 0,
  economy_gain_pct: 0,
  support_power_pct: 0,
  start_gold_flat: 0,
};

function rowToProfile(row: PlayerRow): PlayerProfile {
  const parsedRelics = JSON.parse(row.relics || '{}') as Partial<Record<RelicType, number>>;
  return {
    id: row.id,
    syncCode: row.sync_code,
    nickname: row.nickname,
    level: row.level,
    xp: row.xp,
    xpToNext: xpNeededForLevel(row.level),
    lobbyGold: row.lobby_gold,
    gachaTickets: row.gacha_tickets,
    unlockedTrapIds: JSON.parse(row.unlocked_traps),
    deckTrapIds: JSON.parse(row.deck_traps),
    claimedLevelRewards: JSON.parse(row.claimed_rewards),
    potions: {
      goldBoostCharges: row.gold_potions,
      xpBoostCharges: row.xp_potions,
      activeGoldBoost: row.active_gold_boost === 1,
      activeXpBoost: row.active_xp_boost === 1,
    },
    relics: { ...DEFAULT_RELICS, ...parsedRelics },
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

export function getPlayer(playerId: string): PlayerProfile | null {
  const stmt = db.prepare('SELECT * FROM players WHERE id = ?');
  const row = stmt.get(playerId) as PlayerRow | undefined;
  return row ? rowToProfile(row) : null;
}

export function createPlayer(nickname = '수호자'): PlayerProfile {
  const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let syncCode = generateSyncCode();
  while (db.prepare('SELECT 1 FROM players WHERE sync_code = ?').get(syncCode)) {
    syncCode = generateSyncCode();
  }
  const starter = JSON.stringify(STARTER_TRAP_IDS);
  const stmt = db.prepare(`
    INSERT INTO players (
      id, sync_code, nickname, level, xp, lobby_gold, gacha_tickets,
      unlocked_traps, deck_traps, claimed_rewards, gold_potions, xp_potions,
      active_gold_boost, active_xp_boost, relics, created_at
    ) VALUES (?, ?, ?, 1, 0, 300, 1, ?, ?, '[]', 0, 0, 0, 0, ?, ?)
  `);
  stmt.run(
    id,
    syncCode,
    nickname,
    starter,
    starter,
    JSON.stringify(DEFAULT_RELICS),
    new Date().toISOString()
  );
  return getPlayer(id)!;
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

export function buyTrapFromShop(playerId: string, trapId: string): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const trap = TRAP_MAP[trapId];
  if (!trap || trap.unlockSource !== 'shop' || !trap.shopPrice) {
    throw new Error('상점에서 구매할 수 없는 유닛입니다.');
  }
  if (profile.unlockedTrapIds.includes(trapId)) {
    throw new Error('이미 보유한 유닛입니다.');
  }
  if (profile.lobbyGold < trap.shopPrice) {
    throw new Error('로비 골드가 부족합니다.');
  }
  const nextUnlocked = [...profile.unlockedTrapIds, trapId];
  const nextDeck =
    profile.deckTrapIds.length < 6 ? [...profile.deckTrapIds, trapId] : profile.deckTrapIds;
  db.prepare(
    'UPDATE players SET lobby_gold = ?, unlocked_traps = ?, deck_traps = ? WHERE id = ?'
  ).run(
    profile.lobbyGold - trap.shopPrice,
    JSON.stringify(nextUnlocked),
    JSON.stringify(nextDeck),
    playerId
  );
  return getPlayer(playerId)!;
}

export function updateDeck(playerId: string, deckTrapIds: string[]): PlayerProfile {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  const unique = Array.from(new Set(deckTrapIds)).filter((id) =>
    profile.unlockedTrapIds.includes(id)
  );
  if (unique.length < 1 || unique.length > 6) {
    throw new Error('덱은 1개 이상 최대 6개까지 편성할 수 있습니다.');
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
    profile.deckTrapIds.length < 6 && !profile.deckTrapIds.includes(reward.trapId)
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
  isDuplicate: boolean;
  refundGold: number;
}

export function useGachaTicket(playerId: string): GachaResult {
  const profile = getPlayer(playerId);
  if (!profile) throw new Error('플레이어를 찾을 수 없습니다.');
  if (profile.gachaTickets < 1) throw new Error('유닛 뽑기권이 부족합니다.');

  const pool = TRAPS.filter((t) => t.unlockSource === 'gacha' || t.unlockSource === 'shop');
  const gachaExclusive = TRAPS.filter((t) => t.unlockSource === 'gacha');
  const chosenPool = Math.random() < 0.55 && gachaExclusive.length > 0 ? gachaExclusive : pool;
  const picked = chosenPool[Math.floor(Math.random() * chosenPool.length)];

  const isDuplicate = profile.unlockedTrapIds.includes(picked.id);
  const refundGold = isDuplicate ? 150 : 0;
  const nextUnlocked = isDuplicate
    ? profile.unlockedTrapIds
    : [...profile.unlockedTrapIds, picked.id];
  const nextDeck =
    !isDuplicate && profile.deckTrapIds.length < 6
      ? [...profile.deckTrapIds, picked.id]
      : profile.deckTrapIds;

  db.prepare(
    'UPDATE players SET gacha_tickets = ?, lobby_gold = ?, unlocked_traps = ?, deck_traps = ? WHERE id = ?'
  ).run(
    profile.gachaTickets - 1,
    profile.lobbyGold + refundGold,
    JSON.stringify(nextUnlocked),
    JSON.stringify(nextDeck),
    playerId
  );

  return {
    profile: getPlayer(playerId)!,
    trapId: picked.id,
    isDuplicate,
    refundGold,
  };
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
  drops: BossDropItem[]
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
  const relics = { ...profile.relics };

  for (const drop of drops) {
    if (drop.kind === 'gold_potion') goldPotions += drop.amount;
    else if (drop.kind === 'xp_potion') xpPotions += drop.amount;
    else if (drop.kind === 'gacha_ticket') tickets += drop.amount;
    else if (drop.kind === 'relic' && drop.relicType) {
      relics[drop.relicType] = (relics[drop.relicType] || 0) + drop.amount;
    }
  }

  db.prepare(`
    UPDATE players SET
      level = ?,
      xp = ?,
      lobby_gold = lobby_gold + ?,
      gacha_tickets = ?,
      gold_potions = ?,
      xp_potions = ?,
      active_gold_boost = 0,
      active_xp_boost = 0,
      relics = ?
    WHERE id = ?
  `).run(
    level,
    xp,
    finalGold,
    tickets,
    goldPotions,
    xpPotions,
    JSON.stringify(relics),
    playerId
  );

  return {
    profile: getPlayer(playerId)!,
    finalGold,
    finalXp,
  };
}
