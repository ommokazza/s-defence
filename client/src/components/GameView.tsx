import React, { useEffect, useMemo, useState } from 'react';
import {
  EnemyTrait,
  GameSnapshot,
  GRADE_META,
  MATERIAL_ITEM_META,
  MATERIALS,
  ProgressionMaterialKey,
  romanNumeral,
  TowerUpgradeStat,
  TRAP_MAP,
  TrapTargetMode,
} from '@s-defence/shared';
import {
  ArrowUpCircle,
  Coins,
  Crosshair,
  FastForward,
  Heart,
  LogOut,
  Play,
  PlusCircle,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { GameCanvas } from '../game/GameCanvas';
import { TrapBadges } from './TrapBadges';

const TARGET_MODE_OPTIONS: Array<{ mode: TrapTargetMode; label: string }> = [
  { mode: 'first', label: '선두' },
  { mode: 'strong', label: '강적' },
  { mode: 'weak', label: '마무리' },
  { mode: 'fast', label: '고속' },
];

const TRAIT_LABELS: Record<EnemyTrait, string> = {
  armored: '장갑',
  fast: '고속',
  regen: '재생',
  shielded: '마법저항',
  swarm: '물량',
};

interface GameViewProps {
  snapshot: GameSnapshot;
  myPlayerId: string;
  onStartGame: () => void;
  onPlaceTrap: (trapId: string, gx: number, gy: number) => void;
  onUpgradeTrap: (placedId: string) => void;
  onSellTrap: (placedId: string) => void;
  onSetTrapTarget: (placedId: string, targetMode: TrapTargetMode) => void;
  onCallNextWave: () => void;
  onExpandLimit: () => void;
  onUpgradeTower: (stat: TowerUpgradeStat) => void;
  onSetSpeed: (speed: 1 | 2 | 3) => void;
  onExitToLobby: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  snapshot,
  myPlayerId,
  onStartGame,
  onPlaceTrap,
  onUpgradeTrap,
  onSellTrap,
  onSetTrapTarget,
  onCallNextWave,
  onExpandLimit,
  onUpgradeTower,
  onSetSpeed,
  onExitToLobby,
}) => {
  const [selectedTrapDefId, setSelectedTrapDefId] = useState<string | null>(null);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);
  const [towerSelected, setTowerSelected] = useState(false);
  const [pendingTouchTile, setPendingTouchTile] = useState<{ gx: number; gy: number } | null>(null);

  const stage = snapshot.stage;
  const towerCoord = stage.waypoints[stage.waypoints.length - 1];
  const me = snapshot.players.find((p) => p.playerId === myPlayerId);
  const partner = snapshot.players.find((p) => p.playerId !== myPlayerId);

  const selectedPlaced = useMemo(
    () => snapshot.traps.find((t) => t.id === selectedPlacedId) || null,
    [snapshot.traps, selectedPlacedId]
  );

  const selectedPlacedDef = selectedPlaced ? TRAP_MAP[selectedPlaced.trapId] : null;

  useEffect(() => {
    if (snapshot.status !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyU') {
        if (
          selectedPlaced &&
          selectedPlaced.ownerId === myPlayerId &&
          selectedPlaced.upgradeCost !== null &&
          me &&
          me.gold >= selectedPlaced.upgradeCost
        ) {
          e.preventDefault();
          onUpgradeTrap(selectedPlaced.id);
        }
        return;
      }

      if (e.code === 'Escape') {
        setSelectedTrapDefId(null);
        setSelectedPlacedId(null);
        setTowerSelected(false);
        setPendingTouchTile(null);
        return;
      }

      if (e.code === 'KeyF') {
        e.preventDefault();
        onSetSpeed(snapshot.gameSpeed === 1 ? 2 : snapshot.gameSpeed === 2 ? 3 : 1);
        return;
      }

      if (e.code === 'Space') {
        if (snapshot.canCallNextWave) {
          e.preventDefault();
          onCallNextWave();
        }
        return;
      }

      if (e.code.startsWith('Digit') && me) {
        const idx = Number(e.code.slice(5)) - 1;
        if (idx >= 0 && idx < me.deckTrapIds.length) {
          const targetTrapId = me.deckTrapIds[idx];
          setSelectedTrapDefId((prev) => (prev === targetTrapId ? null : targetTrapId));
          setSelectedPlacedId(null);
          setTowerSelected(false);
          setPendingTouchTile(null);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    snapshot.status,
    snapshot.gameSpeed,
    snapshot.canCallNextWave,
    selectedPlaced,
    myPlayerId,
    me,
    onUpgradeTrap,
    onSetSpeed,
    onCallNextWave,
  ]);

  const handleTileClick = (gx: number, gy: number, isTouch?: boolean) => {
    if (towerCoord && gx === towerCoord.x && gy === towerCoord.y) {
      setTowerSelected(true);
      setSelectedPlacedId(null);
      setSelectedTrapDefId(null);
      setPendingTouchTile(null);
      return;
    }
    const existing = snapshot.traps.find((t) => t.gx === gx && t.gy === gy);
    if (existing) {
      setSelectedPlacedId(existing.id);
      setSelectedTrapDefId(null);
      setTowerSelected(false);
      setPendingTouchTile(null);
      return;
    }
    if (selectedTrapDefId) {
      if (isTouch) {
        if (pendingTouchTile && pendingTouchTile.gx === gx && pendingTouchTile.gy === gy) {
          onPlaceTrap(selectedTrapDefId, gx, gy);
          setPendingTouchTile(null);
        } else {
          setPendingTouchTile({ gx, gy });
        }
      } else {
        onPlaceTrap(selectedTrapDefId, gx, gy);
      }
    } else {
      setSelectedPlacedId(null);
      setTowerSelected(false);
      setPendingTouchTile(null);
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
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-950 pb-[env(safe-area-inset-bottom)] text-slate-100">
      {/* Top HUD */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-sky-400" />
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <span>{stage.name}</span>
                {stage.isCustom && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    사용자 지정
                  </span>
                )}
              </div>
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

          <button
            onClick={() => {
              setTowerSelected((v) => !v);
              setSelectedPlacedId(null);
              setSelectedTrapDefId(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 transition ${
              towerSelected
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200 hover:border-sky-400/60'
            }`}
            title="클릭하여 타워 업그레이드 열기"
          >
            <Heart className="h-4 w-4 text-rose-400" />
            <span className="text-sm font-bold">
              타워 HP {snapshot.towerHp} / {snapshot.towerMaxHp}
            </span>
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
              강화
            </span>
          </button>

          {me && (
            <>
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1">
                <Coins className="h-4 w-4 text-amber-400" />
                <span className="text-sm font-bold text-amber-200">{me.gold} G</span>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold">
                총 설치: <span className="text-sky-300">{me.trapCount}</span>
                {me.extraLimitPurchased > 0 && (
                  <span className="ml-1 text-fuchsia-300">(유닛별 +{me.extraLimitPurchased})</span>
                )}
              </div>
            </>
          )}

          {partner && (
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1 text-xs text-slate-300 lg:flex">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              <span>{partner.nickname}: {partner.gold}G</span>
              <span className="text-slate-500">(설치 {partner.trapCount})</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {snapshot.nextWavePreview && (
            <div
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] xl:flex ${
                snapshot.nextWavePreview.isBoss
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300'
              }`}
              title={`출현 적: ${snapshot.nextWavePreview.enemyNames.join(', ')}`}
            >
              <span className="font-bold">
                다음 W{snapshot.nextWavePreview.wave}
                {snapshot.nextWavePreview.isBoss ? ' [보스]' : ''}
              </span>
              {snapshot.nextWavePreview.traits.length > 0 && (
                <span className="text-amber-300">
                  ({snapshot.nextWavePreview.traits.map((t) => TRAIT_LABELS[t]).join('·')})
                </span>
              )}
            </div>
          )}

          {snapshot.canCallNextWave && (
            <button
              onClick={onCallNextWave}
              className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
              title="다음 웨이브를 즉시 시작하고 보너스 골드를 획득합니다"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              웨이브 즉시 시작 (+G)
            </button>
          )}

          {snapshot.wave50ExpandUnlocked &&
            me &&
            me.extraLimitPurchased < stage.wave50MaxExtraLimit && (
              <button
                onClick={onExpandLimit}
                className="flex items-center gap-1.5 rounded-lg bg-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-fuchsia-600/30 hover:bg-fuchsia-500"
              >
                <PlusCircle className="h-4 w-4" />
                유닛별 한도 +1 ({stage.wave50ExpandCost}G) [{me.extraLimitPurchased}/
                {stage.wave50MaxExtraLimit}]
              </button>
            )}

          <button
            onClick={() =>
              onSetSpeed(snapshot.gameSpeed === 1 ? 2 : snapshot.gameSpeed === 2 ? 3 : 1)
            }
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              snapshot.gameSpeed === 3
                ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                : snapshot.gameSpeed === 2
                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800 text-slate-300'
            }`}
            title="클릭하여 1x → 2x → 3x 전투 속도 전환"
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
      <div className="relative flex flex-1 gap-3 overflow-hidden p-1.5 sm:p-3">
        {/* Canvas */}
        <div className="relative flex-1">
          <GameCanvas
            snapshot={snapshot}
            selectedTrapDefId={selectedTrapDefId}
            selectedPlacedId={selectedPlacedId}
            towerSelected={towerSelected}
            pendingTouchTile={pendingTouchTile}
            myPlayerId={myPlayerId}
            onTileClick={handleTileClick}
          />
          {snapshot.bannerText && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-full border border-amber-400/50 bg-slate-950/90 px-3.5 py-1 text-center text-xs font-bold text-amber-300 shadow-xl sm:top-4 sm:px-5 sm:py-1.5 sm:text-sm">
              {snapshot.bannerText}
            </div>
          )}
          {selectedTrapDefId && pendingTouchTile && (
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/50 bg-slate-950/95 px-3 py-2 shadow-2xl">
              <span className="text-xs font-bold text-amber-200">
                ({pendingTouchTile.gx}, {pendingTouchTile.gy}) 배치
              </span>
              <button
                onClick={() => {
                  onPlaceTrap(selectedTrapDefId, pendingTouchTile.gx, pendingTouchTile.gy);
                  setPendingTouchTile(null);
                }}
                className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950"
              >
                확정
              </button>
              <button
                onClick={() => setPendingTouchTile(null)}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-300"
              >
                취소
              </button>
            </div>
          )}
        </div>

        {/* Right Inspector Panel (Desktop always visible; Mobile Bottom Sheet when selected) */}
        <aside
          className={`${
            towerSelected || (selectedPlaced && selectedPlacedDef)
              ? 'fixed inset-x-0 bottom-0 z-40 max-h-[65dvh] overflow-y-auto rounded-t-2xl border-t border-slate-700 bg-slate-900/98 p-4 shadow-2xl lg:static lg:inset-auto lg:z-auto lg:flex lg:max-h-none lg:w-72 lg:shrink-0 lg:flex-col lg:gap-3 lg:rounded-xl lg:border lg:border-slate-800 lg:bg-slate-900/90 lg:p-3.5'
              : 'hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:gap-3 lg:rounded-xl lg:border lg:border-slate-800 lg:bg-slate-900/90 lg:p-3.5'
          }`}
        >
          {(towerSelected || (selectedPlaced && selectedPlacedDef)) && (
            <div className="mb-2 flex items-center justify-between lg:hidden">
              <span className="text-xs font-bold text-slate-400">상세 정보 & 강화</span>
              <button
                onClick={() => {
                  setSelectedPlacedId(null);
                  setTowerSelected(false);
                }}
                className="rounded-lg bg-slate-800 p-1 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {towerSelected ? (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-base font-bold text-sky-300">아군 수호 타워</h3>
                  <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300">
                    방어 거점
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  앞 경로의 적을 직접 공격하며, 골드로 공격력·공격속도·최대체력을 강화할 수 있습니다.
                </p>

                <div className="mt-4 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">남은 체력</span>
                    <span className="font-bold text-rose-300">
                      {snapshot.towerHp} / {snapshot.towerMaxHp}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">타워 공격력</span>
                    <span className="font-bold text-amber-300">
                      {snapshot.towerStats.attack} (Lv.{snapshot.towerStats.attackLevel}/
                      {snapshot.towerStats.maxLevel})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">타워 공격 주기</span>
                    <span className="font-bold text-sky-300">
                      {snapshot.towerStats.cooldown}s (Lv.{snapshot.towerStats.speedLevel}/
                      {snapshot.towerStats.maxLevel})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">공격 사거리</span>
                    <span className="font-bold">{snapshot.towerStats.range} 타일</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => onUpgradeTower('attack')}
                  disabled={
                    !me ||
                    snapshot.towerStats.upgradeCosts.attack === null ||
                    me.gold < snapshot.towerStats.upgradeCosts.attack
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>공격력 +10 (Lv.{snapshot.towerStats.attackLevel})</span>
                  <span>
                    {snapshot.towerStats.upgradeCosts.attack !== null
                      ? `${snapshot.towerStats.upgradeCosts.attack}G`
                      : 'MAX'}
                  </span>
                </button>
                <button
                  onClick={() => onUpgradeTower('speed')}
                  disabled={
                    !me ||
                    snapshot.towerStats.upgradeCosts.speed === null ||
                    me.gold < snapshot.towerStats.upgradeCosts.speed
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-sky-500 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>공격속도 +14% (Lv.{snapshot.towerStats.speedLevel})</span>
                  <span>
                    {snapshot.towerStats.upgradeCosts.speed !== null
                      ? `${snapshot.towerStats.upgradeCosts.speed}G`
                      : 'MAX'}
                  </span>
                </button>
                <button
                  onClick={() => onUpgradeTower('hp')}
                  disabled={
                    !me ||
                    snapshot.towerStats.upgradeCosts.hp === null ||
                    me.gold < snapshot.towerStats.upgradeCosts.hp
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>최대체력 +60 & 회복 (Lv.{snapshot.towerStats.hpLevel})</span>
                  <span>
                    {snapshot.towerStats.upgradeCosts.hp !== null
                      ? `${snapshot.towerStats.upgradeCosts.hp}G`
                      : 'MAX'}
                  </span>
                </button>
              </div>
            </div>
          ) : selectedPlaced && selectedPlacedDef ? (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3
                    className="text-base font-extrabold tracking-tight"
                    style={{ color: GRADE_META[selectedPlacedDef.grade].color }}
                  >
                    {selectedPlaced.displayName}
                  </h3>
                  <span
                    className="rounded-md px-2 py-0.5 text-xs font-bold text-slate-950"
                    style={{
                      backgroundColor: MATERIALS[selectedPlaced.materialTier].accentColor,
                    }}
                  >
                    {MATERIALS[selectedPlaced.materialTier].name} (Lv.{selectedPlaced.materialTier})
                  </span>
                </div>
                <TrapBadges trap={selectedPlacedDef} progress={selectedPlaced.progress} />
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
                  {selectedPlaced.skillCooldowns.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-slate-800 pt-2">
                      <div className="text-[11px] font-bold text-amber-300">자동 발동 스킬</div>
                      {selectedPlaced.skillCooldowns.map((sk) => {
                        const pct = Math.max(
                          0,
                          Math.min(100, Math.round(((sk.cooldown - sk.remaining) / sk.cooldown) * 100))
                        );
                        return (
                          <div key={sk.slot} className="text-[10px]">
                            <div className="flex justify-between text-slate-300">
                              <span>
                                [{romanNumeral(sk.slot)}] {sk.name}
                              </span>
                              <span className="font-mono text-amber-200">
                                {sk.remaining > 0 ? `${sk.remaining}s` : '발동 준비'}
                              </span>
                            </div>
                            <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full ${
                                  sk.slot === 3
                                    ? 'bg-gradient-to-r from-amber-400 to-fuchsia-400'
                                    : 'bg-teal-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {selectedPlaced.ownerId === myPlayerId ? (
                <div className="space-y-2">
                  {selectedPlacedDef.category !== 'economy' &&
                    selectedPlacedDef.category !== 'support' &&
                    selectedPlacedDef.category !== 'melee' && (
                      <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-slate-300">
                          <Crosshair className="h-3.5 w-3.5 text-amber-400" />
                          공격 타겟 우선순위
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {TARGET_MODE_OPTIONS.map((opt) => (
                            <button
                              key={opt.mode}
                              onClick={() => onSetTrapTarget(selectedPlaced.id, opt.mode)}
                              className={`rounded py-1 text-[11px] font-bold transition ${
                                selectedPlaced.targetMode === opt.mode
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  {selectedPlaced.upgradeCost !== null ? (
                    <button
                      onClick={() => onUpgradeTrap(selectedPlaced.id)}
                      disabled={!me || me.gold < selectedPlaced.upgradeCost}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-slate-950 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        selectedPlaced.materialTier === 3
                          ? 'bg-gradient-to-r from-sky-300 via-white to-amber-300 shadow-lg shadow-sky-400/25 hover:brightness-110'
                          : 'bg-amber-500 hover:bg-amber-400'
                      }`}
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      {selectedPlaced.materialTier === 3 ? '★ 대폭 강화! ' : ''}
                      {MATERIALS[(selectedPlaced.materialTier + 1) as 2 | 3 | 4 | 5 | 6 | 7].name}
                      로 업그레이드 ({selectedPlaced.upgradeCost}G) [U]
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
                <h3 className="mb-2 text-sm font-bold text-slate-200">전략 전투 가이드</h3>
                <ul className="space-y-1.5 leading-relaxed">
                  <li>
                    • <span className="text-rose-300">근거리</span>는 경로 위,{' '}
                    <span className="text-sky-300">원거리·베기·저격·연쇄·약화·경제·지원</span>은
                    경로 밖에 설치하세요.
                  </li>
                  <li>
                    • 설치된 함정을 클릭해 <span className="text-amber-300">타겟 우선순위</span>
                    (선두/강적/마무리/고속)와 7단계 재질 업그레이드를 조절하세요.
                  </li>
                  <li>
                    • <span className="text-slate-200">적 특성 공략</span>: 장갑→저격(방관)/원소,
                    마법저항→물리/베기, 재생→화상·독·약화.
                  </li>
                  <li>
                    • <span className="text-cyan-300">속성 시너지</span>: 냉기+물리=
                    <span className="text-cyan-200">쇄빙(+25%)</span>, 화상+독=
                    <span className="text-orange-300">화독(+20%)</span>.
                  </li>
                  <li>• 준비 완료 시 상단 웨이브 즉시 시작으로 보너스 골드를 챙기세요!</li>
                  <li>
                    • <span className="text-amber-300">키보드 단축키</span>: <kbd className="rounded bg-slate-800 px-1 text-slate-200">U</kbd> 즉시 업그레이드 ·{' '}
                    <kbd className="rounded bg-slate-800 px-1 text-slate-200">1~7</kbd> 덱 선택 ·{' '}
                    <kbd className="rounded bg-slate-800 px-1 text-slate-200">F</kbd> 배속 ·{' '}
                    <kbd className="rounded bg-slate-800 px-1 text-slate-200">Space</kbd> 웨이브 시작 ·{' '}
                    <kbd className="rounded bg-slate-800 px-1 text-slate-200">Esc</kbd> 해제
                  </li>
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
      <footer className="border-t border-slate-800 bg-slate-900/95 px-2.5 py-2 sm:px-4 sm:py-2.5">
        <div className="mx-auto flex max-w-5xl snap-x items-center gap-2 overflow-x-auto">
          <button
            onClick={() => {
              setSelectedTrapDefId(null);
              setPendingTouchTile(null);
            }}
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
            const placedCount = me.placedCountByTrap[id] || 0;
            const maxPlace =
              me.maxPlaceByTrap?.[id] ?? def.maxPlaceCount + me.extraLimitPurchased;
            const atLimit = placedCount >= maxPlace;
            const affordable = me.gold >= def.cost && !atLimit;
            return (
              <button
                key={id}
                onClick={() => {
                  setSelectedTrapDefId(active ? null : id);
                  setSelectedPlacedId(null);
                  setTowerSelected(false);
                  setPendingTouchTile(null);
                }}
                className={`flex min-w-[122px] shrink-0 snap-start flex-col gap-1 rounded-xl border p-2 text-left transition sm:min-w-[152px] ${
                  active
                    ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                    : 'border-slate-700 bg-slate-800/80 hover:border-slate-500'
                } ${!affordable ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-extrabold tracking-tight"
                    style={{ color: GRADE_META[def.grade].color }}
                  >
                    {def.name}
                  </span>
                  <span className="text-xs font-bold text-amber-300">{def.cost}G</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <TrapBadges trap={def} />
                  <span
                    className={`text-[10px] font-bold ${
                      atLimit ? 'text-rose-400' : 'text-slate-300'
                    }`}
                  >
                    {placedCount}/{maxPlace}
                  </span>
                </div>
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
              {snapshot.resultSummary.materialsEarned &&
                Object.keys(snapshot.resultSummary.materialsEarned).length > 0 && (
                  <div className="border-t border-slate-800 pt-2">
                    <div className="mb-1 text-xs font-semibold text-teal-300">
                      획득 성장 재료
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        Object.entries(snapshot.resultSummary.materialsEarned) as Array<
                          [ProgressionMaterialKey, number]
                        >
                      ).map(([k, amt]) => {
                        if (!amt || amt <= 0) return null;
                        const meta = MATERIAL_ITEM_META[k];
                        return (
                          <span
                            key={k}
                            className={`rounded border px-2 py-0.5 text-[11px] font-bold ${meta.bgClass}`}
                          >
                            {meta.name} x{amt}
                          </span>
                        );
                      })}
                    </div>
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
