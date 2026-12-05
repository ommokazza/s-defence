import { GachaTicketType, PlayerProfile, TRAP_MAP, UnitGrade } from '@s-defence/shared';

const STORAGE_PLAYER_ID = 's_defence_player_id';

export function getSavedPlayerId(): string | undefined {
  return localStorage.getItem(STORAGE_PLAYER_ID) || undefined;
}

export function savePlayerId(id: string): void {
  localStorage.setItem(STORAGE_PLAYER_ID, id);
}

export function getBaseUrl(): string {
  const raw = import.meta.env.BASE_URL || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const targetUrl = url.startsWith('/') ? `${getBaseUrl()}${url.slice(1)}` : url;
  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || '요청 처리 중 오류가 발생했습니다.');
  }
  return data as T;
}

export async function initProfile(): Promise<PlayerProfile> {
  const profile = await postJson<PlayerProfile>('/api/profile/init', {
    playerId: getSavedPlayerId(),
  });
  savePlayerId(profile.id);
  return profile;
}

export async function syncProfileByCode(syncCode: string): Promise<PlayerProfile> {
  const profile = await postJson<PlayerProfile>('/api/profile/sync', { syncCode });
  savePlayerId(profile.id);
  return profile;
}

export function updateNickname(playerId: string, nickname: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/profile/nickname', { playerId, nickname });
}

export function buyTrap(playerId: string, trapId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/shop/buy', { playerId, trapId });
}

export function refreshShop(playerId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/shop/refresh', { playerId });
}

export function completeTutorial(playerId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/profile/tutorial-complete', { playerId });
}

export function updateDeck(playerId: string, deckTrapIds: string[]): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/deck/update', { playerId, deckTrapIds });
}

export function claimLevelReward(playerId: string, level: number): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/rewards/claim', { playerId, level });
}

export interface GachaResponse {
  profile: PlayerProfile;
  trapId: string;
  grade: UnitGrade;
  ticketType: GachaTicketType;
  isDuplicate: boolean;
  refundGold: number;
}

export function rollGacha(
  playerId: string,
  ticketType: GachaTicketType = 'normal'
): Promise<GachaResponse> {
  return postJson<GachaResponse>('/api/gacha/roll', { playerId, ticketType });
}

export interface RedeemCodeResponse {
  profile: PlayerProfile;
  message: string;
}

export function redeemPromoCode(playerId: string, code: string): Promise<RedeemCodeResponse> {
  return postJson<RedeemCodeResponse>('/api/profile/redeem-code', { playerId, code });
}

export function activatePotion(playerId: string, kind: 'gold' | 'xp'): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/potions/activate', { playerId, kind });
}

export function levelUpUnit(playerId: string, trapId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/units/level-up', { playerId, trapId });
}

export function transcendUnit(playerId: string, trapId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/units/transcend', { playerId, trapId });
}

export function awakenUnit(playerId: string, trapId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/units/awaken', { playerId, trapId });
}

export function evolveUnit(playerId: string, trapId: string): Promise<PlayerProfile> {
  return postJson<PlayerProfile>('/api/units/evolve', { playerId, trapId });
}

export function getTrapName(trapId: string): string {
  return TRAP_MAP[trapId]?.name || trapId;
}
