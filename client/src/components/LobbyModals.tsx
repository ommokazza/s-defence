import React, { useState } from 'react';
import {
  GACHA_GRADE_ORDER,
  GACHA_RATES,
  GRADE_META,
  LEVEL_REWARDS,
  PlayerProfile,
  RELIC_LIST,
  TRAP_MAP,
  TRAPS,
} from '@s-defence/shared';
import { Check, Gift, Layers, Settings, ShoppingBag, Sparkles, X } from 'lucide-react';
import { TrapBadges } from './TrapBadges';
import {
  activatePotion,
  buyTrap,
  claimLevelReward,
  GachaResponse,
  redeemPromoCode,
  rollGacha,
  syncProfileByCode,
  updateDeck,
  updateNickname,
} from '../api/client';
import { sound } from '../game/sound';

export type ModalTab = 'shop' | 'deck' | 'rewards' | 'inventory' | 'settings' | null;

interface LobbyModalsProps {
  tab: ModalTab;
  profile: PlayerProfile;
  onClose: () => void;
  onProfileUpdate: (p: PlayerProfile) => void;
}

export const LobbyModals: React.FC<LobbyModalsProps> = ({
  tab,
  profile,
  onClose,
  onProfileUpdate,
}) => {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [gachaRes, setGachaRes] = useState<GachaResponse | null>(null);
  const [nickInput, setNickInput] = useState(profile.nickname);
  const [syncInput, setSyncInput] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [muted, setMuted] = useState(sound.muted);

  if (!tab) return null;

  const wrap = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    setSuccessMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg((e as Error).message);
      sound.playError();
    } finally {
      setBusy(false);
    }
  };

  const toggleDeckTrap = (trapId: string) => {
    const exists = profile.deckTrapIds.includes(trapId);
    let next: string[];
    if (exists) {
      if (profile.deckTrapIds.length <= 1) {
        setMsg('덱에는 최소 1개 이상의 유닛이 필요합니다.');
        return;
      }
      next = profile.deckTrapIds.filter((id) => id !== trapId);
    } else {
      if (profile.deckTrapIds.length >= 6) {
        setMsg('덱은 최대 6개까지 편성할 수 있습니다.');
        return;
      }
      next = [...profile.deckTrapIds, trapId];
    }
    wrap(async () => {
      const updated = await updateDeck(profile.id, next);
      onProfileUpdate(updated);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-lg font-bold text-amber-300">
            {tab === 'shop' && <ShoppingBag className="h-5 w-5" />}
            {tab === 'deck' && <Layers className="h-5 w-5" />}
            {tab === 'rewards' && <Gift className="h-5 w-5" />}
            {tab === 'inventory' && <Sparkles className="h-5 w-5" />}
            {tab === 'settings' && <Settings className="h-5 w-5" />}
            <span>
              {tab === 'shop' && '유닛 상점'}
              {tab === 'deck' && `전투 덱 편성 (${profile.deckTrapIds.length}/6)`}
              {tab === 'rewards' && '레벨업 보상'}
              {tab === 'inventory' && '뽑기 & 보스 전리품'}
              {tab === 'settings' && '게임 설정 & 계정 연동'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {msg && (
          <div className="border-b border-rose-500/30 bg-rose-500/10 px-5 py-2 text-xs font-medium text-rose-300">
            {msg}
          </div>
        )}
        {successMsg && (
          <div className="border-b border-emerald-500/30 bg-emerald-500/10 px-5 py-2 text-xs font-medium text-emerald-300">
            {successMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'shop' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {TRAPS.filter((t) => t.unlockSource === 'shop').map((trap) => {
                const owned = profile.unlockedTrapIds.includes(trap.id);
                return (
                  <div
                    key={trap.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-bold text-white">{trap.name}</span>
                        <span className="text-xs text-slate-400">배치 비용 {trap.cost}G</span>
                      </div>
                      <TrapBadges trap={trap} />
                      <p className="mt-2 text-xs text-slate-400">{trap.description}</p>
                    </div>
                    <button
                      disabled={owned || busy || profile.lobbyGold < (trap.shopPrice || 0)}
                      onClick={() =>
                        wrap(async () => {
                          const updated = await buyTrap(profile.id, trap.id);
                          onProfileUpdate(updated);
                          sound.playUpgrade();
                        })
                      }
                      className={`mt-3 w-full rounded-lg py-2 text-xs font-bold ${
                        owned
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40'
                      }`}
                    >
                      {owned ? '보유 중' : `구매하기 (${trap.shopPrice} 로비 골드)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'deck' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {profile.unlockedTrapIds.map((id) => {
                const trap = TRAP_MAP[id];
                if (!trap) return null;
                const equipped = profile.deckTrapIds.includes(id);
                return (
                  <button
                    key={id}
                    disabled={busy}
                    onClick={() => toggleDeckTrap(id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition ${
                      equipped
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-bold text-white">{trap.name}</span>
                      <span
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                          equipped
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {equipped && <Check className="h-3 w-3" />}
                        {equipped ? '장착됨' : '미장착'}
                      </span>
                    </div>
                    <TrapBadges trap={trap} />
                    <p className="text-xs text-slate-400">{trap.description}</p>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'rewards' && (
            <div className="space-y-3">
              {LEVEL_REWARDS.map((rw) => {
                const trap = TRAP_MAP[rw.trapId];
                const reached = profile.level >= rw.level;
                const claimed = profile.claimedLevelRewards.includes(rw.level);
                return (
                  <div
                    key={rw.level}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div>
                      <div className="font-bold text-white">{rw.title}</div>
                      {trap && (
                        <div className="mt-1">
                          <TrapBadges trap={trap} />
                          <p className="mt-1 text-xs text-slate-400">{trap.description}</p>
                        </div>
                      )}
                    </div>
                    <button
                      disabled={!reached || claimed || busy}
                      onClick={() =>
                        wrap(async () => {
                          const updated = await claimLevelReward(profile.id, rw.level);
                          onProfileUpdate(updated);
                          sound.playUpgrade();
                        })
                      }
                      className={`rounded-xl px-4 py-2 text-xs font-bold ${
                        claimed
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : reached
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {claimed ? '수령 완료' : reached ? '보상 수령' : `Lv.${rw.level} 필요`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-6">
              {/* Gacha */}
              <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/5 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-fuchsia-300">함정 유닛 뽑기</h3>
                    <p className="text-xs text-slate-400">
                      일반 뽑기권:{' '}
                      <span className="font-bold text-white">{profile.gachaTickets}장</span> · 행운
                      뽑기권:{' '}
                      <span className="font-bold text-amber-300">
                        {profile.luckyGachaTickets}장
                      </span>
                    </p>
                  </div>
                </div>

                {/* Grade probability table */}
                <div className="mb-4 overflow-hidden rounded-lg border border-slate-800 bg-slate-950/70">
                  <div className="grid grid-cols-5 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] font-bold text-slate-400">
                    <span>뽑기권 종류</span>
                    {GACHA_GRADE_ORDER.map((g) => (
                      <span key={g} className="text-center" style={{ color: GRADE_META[g].color }}>
                        {GRADE_META[g].label}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-5 border-b border-slate-800/60 px-3 py-1.5 text-xs">
                    <span className="font-semibold text-fuchsia-300">일반 뽑기권</span>
                    {GACHA_GRADE_ORDER.map((g) => (
                      <span key={g} className="text-center font-mono text-slate-200">
                        {GACHA_RATES.normal[g]}%
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-5 px-3 py-1.5 text-xs">
                    <span className="font-semibold text-amber-300">행운 뽑기권</span>
                    {GACHA_GRADE_ORDER.map((g) => (
                      <span key={g} className="text-center font-mono font-bold text-amber-200">
                        {GACHA_RATES.lucky[g]}%
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    disabled={busy || profile.gachaTickets < 1}
                    onClick={() =>
                      wrap(async () => {
                        const res = await rollGacha(profile.id, 'normal');
                        setGachaRes(res);
                        onProfileUpdate(res.profile);
                        sound.playUpgrade();
                      })
                    }
                    className="rounded-xl bg-fuchsia-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-fuchsia-500 disabled:opacity-40"
                  >
                    일반 뽑기권 1장 사용 ({profile.gachaTickets})
                  </button>
                  <button
                    disabled={busy || profile.luckyGachaTickets < 1}
                    onClick={() =>
                      wrap(async () => {
                        const res = await rollGacha(profile.id, 'lucky');
                        setGachaRes(res);
                        onProfileUpdate(res.profile);
                        sound.playUpgrade();
                      })
                    }
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 px-4 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-40"
                  >
                    ★ 행운 뽑기권 1장 사용 ({profile.luckyGachaTickets})
                  </button>
                </div>

                {gachaRes && (
                  <div className="mt-3 rounded-lg border border-fuchsia-500/40 bg-slate-950/80 p-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-slate-400">
                        [{gachaRes.ticketType === 'lucky' ? '행운 뽑기' : '일반 뽑기'}] 획득 유닛:
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                          GRADE_META[gachaRes.grade].bgClass
                        }`}
                      >
                        {GRADE_META[gachaRes.grade].label}
                      </span>
                      <span className="font-bold text-amber-300">
                        {TRAP_MAP[gachaRes.trapId]?.name}
                      </span>
                      {gachaRes.isDuplicate && (
                        <span className="text-emerald-300">
                          (중복 보유 → +{gachaRes.refundGold} 로비 골드 환급!)
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Potions */}
              <div>
                <h3 className="mb-2 text-sm font-bold text-slate-200">보스 드랍 포션</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                    <div>
                      <div className="font-bold text-amber-300">
                        황금 축복 포션 ({profile.potions.goldBoostCharges}개)
                      </div>
                      <div className="text-xs text-slate-400">다음 전투 로비 골드 2배</div>
                    </div>
                    <button
                      disabled={
                        busy ||
                        profile.potions.goldBoostCharges < 1 ||
                        profile.potions.activeGoldBoost
                      }
                      onClick={() =>
                        wrap(async () => {
                          onProfileUpdate(await activatePotion(profile.id, 'gold'));
                        })
                      }
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                    >
                      {profile.potions.activeGoldBoost ? '활성 중' : '사용'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                    <div>
                      <div className="font-bold text-sky-300">
                        지혜의 경험치 포션 ({profile.potions.xpBoostCharges}개)
                      </div>
                      <div className="text-xs text-slate-400">다음 전투 플레이어 XP 2배</div>
                    </div>
                    <button
                      disabled={
                        busy ||
                        profile.potions.xpBoostCharges < 1 ||
                        profile.potions.activeXpBoost
                      }
                      onClick={() =>
                        wrap(async () => {
                          onProfileUpdate(await activatePotion(profile.id, 'xp'));
                        })
                      }
                      className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                    >
                      {profile.potions.activeXpBoost ? '활성 중' : '사용'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Permanent Relics */}
              <div>
                <h3 className="mb-2 text-sm font-bold text-slate-200">
                  영구 능력치 유물 (극희박 보스 드랍)
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {RELIC_LIST.map((r) => {
                    const count = profile.relics[r.type] || 0;
                    return (
                      <div
                        key={r.type}
                        className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-emerald-300">
                          <span>{r.name}</span>
                          <span>
                            {count}스택 (+{count * r.bonusPerStack}
                            {r.unit})
                          </span>
                        </div>
                        <p className="mt-1 text-slate-400">{r.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-5 text-sm">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  플레이어 닉네임
                </label>
                <div className="flex gap-2">
                  <input
                    value={nickInput}
                    onChange={(e) => setNickInput(e.target.value)}
                    maxLength={16}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                  <button
                    disabled={busy}
                    onClick={() =>
                      wrap(async () => {
                        onProfileUpdate(await updateNickname(profile.id, nickInput));
                      })
                    }
                    className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    변경
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="mb-1 text-xs font-semibold text-slate-400">
                  내 계정 동기화 코드 (다른 기기/브라우저 연동용)
                </div>
                <div className="mb-3 font-mono text-lg font-bold tracking-widest text-amber-300">
                  {profile.syncCode}
                </div>
                <div className="flex gap-2">
                  <input
                    value={syncInput}
                    onChange={(e) => setSyncInput(e.target.value.toUpperCase())}
                    placeholder="다른 기기의 동기화 코드 입력"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm text-white"
                  />
                  <button
                    disabled={busy || !syncInput.trim()}
                    onClick={() =>
                      wrap(async () => {
                        const loaded = await syncProfileByCode(syncInput);
                        onProfileUpdate(loaded);
                        setNickInput(loaded.nickname);
                      })
                    }
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    불러오기
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <label className="mb-1.5 block text-xs font-semibold text-amber-300">
                  보상 코드 입력
                </label>
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="코드를 입력하세요 (예: hello)"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                  <button
                    disabled={busy || !promoInput.trim()}
                    onClick={() =>
                      wrap(async () => {
                        const res = await redeemPromoCode(profile.id, promoInput);
                        onProfileUpdate(res.profile);
                        setPromoInput('');
                        setSuccessMsg(res.message);
                        sound.playUpgrade();
                      })
                    }
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                  >
                    적용
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <span>효과음 음소거</span>
                <button
                  onClick={() => {
                    sound.muted = !muted;
                    setMuted(sound.muted);
                  }}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
                    muted ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {muted ? '음소거됨' : '켜짐'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
