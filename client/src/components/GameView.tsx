import React, { useMemo, useState } from 'react';
import {
  GameSnapshot,
  MATERIALS,
  STAGE_MAP,
  TRAP_MAP,
} from '@s-defence/shared';
import {
  ArrowUpCircle,
  Coins,
  FastForward,
  Heart,
  LogOut,
  PlusCircle,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { GameCanvas } from '../game/GameCanvas';
import { TrapBadges } from './TrapBadges';

interface GameViewProps {
  snapshot: GameSnapshot;
  myPlayerId: string;
  onStartGame: () => void;
  onPlaceTrap: (trapId: string, gx: number, gy: number) => void;
  onUpgradeTrap: (placedId: string) => void;
  onSellTrap: (placedId: string) => void;
  onExpandLimit: () => void;
  onSetSpeed: (speed: 1 | 2) => void;
  onExitToLobby: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  snapshot,
  myPlayerId,
  onStartGame,
  onPlaceTrap,
  onUpgradeTrap,
  onSellTrap,
  onExpandLimit,
  onSetSpeed,
  onExitToLobby,
}) => {
  const [selectedTrapDefId, setSelectedTrapDefId] = useState<string | null>(null);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);

  const stage = STAGE_MAP[snapshot.stageId] || STAGE_MAP['stage_1'];
  const me = snapshot.players.find((p) => p.playerId === myPlayerId);
  const partner = snapshot.players.find((p) => p.playerId !== myPlayerId);

  const selectedPlaced = useMemo(
    () => snapshot.traps.find((t) => t.id === selectedPlacedId) || null,
    [snapshot.traps, selectedPlacedId]
  );

  const selectedPlacedDef = selectedPlaced ? TRAP_MAP[selectedPlaced.trapId] : null;

  const handleTileClick = (gx: number, gy: number) => {
    const existing = snapshot.traps.find((t) => t.gx === gx && t.gy === gy);
    if (existing) {
      setSelectedPlacedId(existing.id);
      setSelectedTrapDefId(null);
      return;
    }
    if (selectedTrapDefId) {
      onPlaceTrap(selectedTrapDefId, gx, gy);
    } else {
      setSelectedPlacedId(null);
    }
  };

  if (snapshot.status === 'lobby') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-amber-400">2인 협동 대기실</h2>
            <span className="rounded-lg bg-slate-800 px-3 py-1 font-mono text-sm font-bold tracking-widest text-sky-300">
              방 코드: {snapshot.roomCode}
            </span>
          </div>
          <p className="mb-4 text-sm text-slate-400">
            함께 플레이할 친구에게 위 방 코드를 공유하세요. 2명이 모두 입장하면 게임을 시작할 수 있습니다.
          </p>
          <div className="mb-6 space-y-2">
            {snapshot.players.map((p, idx) => (
              <div
                key={p.playerId}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
              >
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-400" />
                  <span className="font-semibold">{p.nickname}</span>
                </div>
                <span className="text-xs font-medium text-emerald-400">
                  플레이어 {idx + 1} 준비 완료
                </span>
              </div>
            ))}
            {snapshot.players.length < 2 && (
              <div className="rounded-xl border border-dashed border-slate-700 px-4 py-3 text-center text-sm text-slate-500">
                두 번째 플레이어 입장 대기 중...
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onExitToLobby}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-700"
            >
              나가기
            </button>
            <button
              onClick={onStartGame}
              disabled={snapshot.players.length < 2}
              className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              전투 시작
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top HUD */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-2.5">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-sky-400" />
            <div>
              <div className="text-xs text-slate-400">{stage.name}</div>
              <div className="text-sm font-bold">
                {snapshot.phase === 'prep' ? (
                  <span className="text-amber-400">
                    준비 시간 {snapshot.prepRemaining.toFixed(1)}s (수입 대기)
                  </span>
                ) : (
                  <span className="text-emerald-400">
                    Wave {snapshot.wave} / {snapshot.maxWaves}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1">
            <Heart className="h-4 w-4 text-rose-400" />
            <span className="text-sm font-bold text-rose-200">
              타워 HP {snapshot.towerHp} / {snapshot.towerMaxHp}
            </span>
          </div>

          {me && (
            <>
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1">
                <Coins className="h-4 w-4 text-amber-400" />
                <span className="text-sm font-bold text-amber-200">{me.gold} G</span>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold">
                설치 수: <span className="text-sky-300">{me.trapCount}</span> / {me.trapLimit}
              </div>
            </>
          )}

          {partner && (
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1 text-xs text-slate-300 lg:flex">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              <span>{partner.nickname}: {partner.gold}G</span>
              <span className="text-slate-500">({partner.trapCount}/{partner.trapLimit})</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {snapshot.wave50ExpandUnlocked &&
            me &&
            me.extraLimitPurchased < stage.wave50MaxExtraLimit && (
              <button
                onClick={onExpandLimit}
                className="flex items-center gap-1.5 rounded-lg bg-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-fuchsia-600/30 hover:bg-fuchsia-500"
              >
                <PlusCircle className="h-4 w-4" />
                설치 한도 +1 ({stage.wave50ExpandCost}G) [{me.extraLimitPurchased}/
                {stage.wave50MaxExtraLimit}]
              </button>
            )}

          <button
            onClick={() => onSetSpeed(snapshot.gameSpeed === 1 ? 2 : 1)}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
              snapshot.gameSpeed === 2
                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            {snapshot.gameSpeed}x
          </button>

          <button
            onClick={onExitToLobby}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            나가기
          </button>
        </div>
      </header>

      {/* Main Play Area */}
      <div className="relative flex flex-1 gap-3 overflow-hidden p-3">
        {/* Canvas */}
        <div className="relative flex-1">
          <GameCanvas
            snapshot={snapshot}
            selectedTrapDefId={selectedTrapDefId}
            selectedPlacedId={selectedPlacedId}
            myPlayerId={myPlayerId}
            onTileClick={handleTileClick}
          />
          {snapshot.bannerText && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-amber-400/50 bg-slate-950/90 px-5 py-1.5 text-sm font-bold text-amber-300 shadow-xl">
              {snapshot.bannerText}
            </div>
          )}
        </div>

        {/* Right Inspector Panel */}
        <aside className="flex w-72 shrink-0 flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
          {selectedPlaced && selectedPlacedDef ? (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">{selectedPlacedDef.name}</h3>
                  <span
                    className="rounded-md px-2 py-0.5 text-xs font-bold text-slate-950"
                    style={{
                      backgroundColor: MATERIALS[selectedPlaced.materialTier].accentColor,
                    }}
                  >
                    {MATERIALS[selectedPlaced.materialTier].name} (Lv.{selectedPlaced.materialTier})
                  </span>
                </div>
                <TrapBadges trap={selectedPlacedDef} />
                <p className="mt-2 text-xs text-slate-400">{selectedPlacedDef.description}</p>

                <div className="mt-4 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                  {selectedPlacedDef.category !== 'economy' &&
                    selectedPlacedDef.category !== 'support' && (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-400">공격력</span>
                          <span className="font-bold text-rose-300">
                            {selectedPlaced.effectiveDamage}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">공격 주기</span>
                          <span className="font-bold text-sky-300">
                            {selectedPlaced.effectiveCooldown}s
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">사거리</span>
                          <span className="font-bold">{selectedPlaced.effectiveRange} 타일</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">누적 피해</span>
                          <span className="font-bold text-amber-300">
                            {selectedPlaced.totalDamage.toLocaleString()}
                          </span>
                        </div>
                      </>
                    )}
                  {selectedPlacedDef.category === 'economy' && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-400">생산 골드</span>
                        <span className="font-bold text-amber-300">
                          +{selectedPlaced.effectiveIncome} G / {selectedPlacedDef.incomeInterval}s
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">누적 수익</span>
                        <span className="font-bold text-emerald-300">
                          {selectedPlaced.totalGoldEarned.toLocaleString()} G
                        </span>
                      </div>
                    </>
                  )}
                  {selectedPlacedDef.category === 'support' && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-400">지원 범위</span>
                        <span className="font-bold text-violet-300">
                          {selectedPlaced.effectiveRange} 타일
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        재질 업그레이드 시 버프 효율과 범위가 상승합니다.
                      </div>
                    </>
                  )}
                  {(selectedPlaced.appliedBuffs.attackPct ||
                    selectedPlaced.appliedBuffs.speedPct ||
                    selectedPlaced.appliedBuffs.rangePct ||
                    selectedPlaced.appliedBuffs.economyPct) && (
                    <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-violet-300">
                      적용 중인 지원 버프:
                      {selectedPlaced.appliedBuffs.attackPct
                        ? ` 공격 +${Math.round(selectedPlaced.appliedBuffs.attackPct * 100)}%`
                        : ''}
                      {selectedPlaced.appliedBuffs.speedPct
                        ? ` 공속 +${Math.round(selectedPlaced.appliedBuffs.speedPct * 100)}%`
                        : ''}
                      {selectedPlaced.appliedBuffs.rangePct
                        ? ` 사거리 +${Math.round(selectedPlaced.appliedBuffs.rangePct * 100)}%`
                        : ''}
                      {selectedPlaced.appliedBuffs.economyPct
                        ? ` 수익 +${Math.round(selectedPlaced.appliedBuffs.economyPct * 100)}%`
                        : ''}
                    </div>
                  )}
                </div>
              </div>

              {selectedPlaced.ownerId === myPlayerId ? (
                <div className="space-y-2">
                  {selectedPlaced.upgradeCost !== null ? (
                    <button
                      onClick={() => onUpgradeTrap(selectedPlaced.id)}
                      disabled={!me || me.gold < selectedPlaced.upgradeCost}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      {MATERIALS[(selectedPlaced.materialTier + 1) as 2 | 3 | 4 | 5 | 6 | 7].name}
                      로 업그레이드 ({selectedPlaced.upgradeCost}G)
                    </button>
                  ) : (
                    <div className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 py-2 text-center text-xs font-bold text-fuchsia-300">
                      최종 무지개 재질 달성!
                    </div>
                  )}
                  <button
                    onClick={() => {
                      onSellTrap(selectedPlaced.id);
                      setSelectedPlacedId(null);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    철거 (+{selectedPlaced.sellRefund}G)
                  </button>
                </div>
              ) : (
                <div className="rounded-lg bg-slate-800/70 p-2 text-center text-xs text-slate-400">
                  동료 플레이어의 함정입니다.
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-between text-xs text-slate-400">
              <div>
                <h3 className="mb-2 text-sm font-bold text-slate-200">전투 가이드</h3>
                <ul className="space-y-2 leading-relaxed">
                  <li>• 아래 덱에서 함정을 선택한 뒤 맵 타일을 클릭해 설치하세요.</li>
                  <li>
                    • <span className="text-sky-300">원거리·경제·지원</span>은 경로 밖,{' '}
                    <span className="text-rose-300">근거리</span>는 경로 위에만 설치됩니다.
                  </li>
                  <li>• 설치된 함정을 클릭하면 스탯 확인 및 7단계 재질 업그레이드가 가능합니다.</li>
                  <li>• 5/10 웨이브마다 보스가 출현하며 특별한 전리품을 드랍합니다.</li>
                </ul>
              </div>
              {snapshot.bossDropsEarned.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5">
                  <div className="mb-1 flex items-center gap-1 font-bold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    이번 판 보스 전리품 ({snapshot.bossDropsEarned.length})
                  </div>
                  <div className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-slate-300">
                    {snapshot.bossDropsEarned.map((d) => (
                      <div key={d.id}>• {d.name}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Deck Bar */}
      <footer className="border-t border-slate-800 bg-slate-900/95 px-4 py-2.5">
        <div className="mx-auto flex max-w-5xl items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setSelectedTrapDefId(null)}
            className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${
              selectedTrapDefId === null
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            선택 해제
          </button>
          {me?.deckTrapIds.map((id) => {
            const def = TRAP_MAP[id];
            if (!def) return null;
            const active = selectedTrapDefId === id;
            const affordable = me.gold >= def.cost;
            return (
              <button
                key={id}
                onClick={() => {
                  setSelectedTrapDefId(active ? null : id);
                  setSelectedPlacedId(null);
                }}
                className={`flex min-w-[140px] shrink-0 flex-col gap-1 rounded-xl border p-2 text-left transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                    : 'border-slate-700 bg-slate-800/80 hover:border-slate-500'
                } ${!affordable ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{def.name}</span>
                  <span className="text-xs font-bold text-amber-300">{def.cost}G</span>
                </div>
                <TrapBadges trap={def} />
              </button>
            );
          })}
        </div>
      </footer>

      {/* Victory / Defeat Overlay */}
      {snapshot.resultSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <h2
              className={`mb-1 text-center text-2xl font-extrabold ${
                snapshot.resultSummary.victory ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {snapshot.resultSummary.victory ? '전장 승리!' : '타워 함락...'}
            </h2>
            <p className="mb-5 text-center text-sm text-slate-400">
              클리어 웨이브: {snapshot.resultSummary.wavesCleared} / {snapshot.maxWaves}
            </p>
            <div className="mb-5 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">획득 로비 골드</span>
                <span className="font-bold text-amber-300">
                  +{snapshot.resultSummary.lobbyGoldEarned} G
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">획득 경험치</span>
                <span className="font-bold text-sky-300">
                  +{snapshot.resultSummary.xpEarned} XP
                </span>
              </div>
              {snapshot.resultSummary.bossDrops.length > 0 && (
                <div className="border-t border-slate-800 pt-2">
                  <div className="mb-1 text-xs font-semibold text-fuchsia-300">
                    보스 드랍 아이템
                  </div>
                  {snapshot.resultSummary.bossDrops.map((d) => (
                    <div key={d.id} className="text-xs text-slate-200">
                      • {d.name}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={onExitToLobby}
              className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              로비로 돌아가기
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
