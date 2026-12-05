import React, { useEffect, useRef, useState } from 'react';
import {
  ClientWsMessage,
  GameSnapshot,
  LEVEL_REWARDS,
  MAX_DECK_SIZE,
  PlayerProfile,
  ServerWsMessage,
  StageDefinition,
  STAGES,
} from '@s-defence/shared';
import {
  Coins,
  Gift,
  History,
  Layers,
  MapPin,
  Play,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Swords,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import { completeTutorial, getBaseUrl, initProfile } from './api/client';
import { LobbyModals, ModalTab } from './components/LobbyModals';
import { CustomStageEditor } from './components/CustomStageEditor';
import { GameView } from './components/GameView';
import { TutorialOverlay } from './components/TutorialOverlay';
import { UnitGrowthModal } from './components/UnitGrowthModal';
import { sound } from './game/sound';

export function App() {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lobby mode settings above Play button
  const [mode, setMode] = useState<'solo' | 'coop'>('solo');
  const [stageTab, setStageTab] = useState<'normal' | 'element' | 'special'>('normal');
  const [stageId, setStageId] = useState<string>(STAGES[0].id);
  const [joinCode, setJoinCode] = useState('');
  const [modalTab, setModalTab] = useState<ModalTab>(null);
  const [growthModalOpen, setGrowthModalOpen] = useState(false);
  const [customEditorOpen, setCustomEditorOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const tutorialCheckedRef = useRef(false);

  // Active game WebSocket & Snapshot
  const wsRef = useRef<WebSocket | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);

  const loadProfile = async () => {
    try {
      const p = await initProfile();
      setProfile(p);
      if (!tutorialCheckedRef.current) {
        tutorialCheckedRef.current = true;
        if (!p.tutorialCompleted) {
          setShowTutorial(true);
        }
      }
    } catch (e) {
      setErrorMsg((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCloseTutorial = async () => {
    setShowTutorial(false);
    if (profile && !profile.tutorialCompleted) {
      try {
        const updated = await completeTutorial(profile.id);
        setProfile(updated);
      } catch (e) {
        setErrorMsg((e as Error).message);
      }
    }
  };

  useEffect(() => {
    loadProfile();
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const connectAndSend = (firstMsg: ClientWsMessage) => {
    setErrorMsg(null);
    wsRef.current?.close();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}${getBaseUrl()}ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify(firstMsg));
    };

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data) as ServerWsMessage;
      if (msg.type === 'snapshot') {
        setSnapshot(msg.snapshot);
      } else if (msg.type === 'error') {
        setErrorMsg(msg.message);
        sound.playError();
        setTimeout(() => setErrorMsg(null), 3500);
      }
    };

    ws.onerror = () => {
      setErrorMsg('서버 연결에 실패했습니다.');
    };
  };

  const sendWs = (msg: ClientWsMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  };

  const handlePlay = () => {
    if (!profile) return;
    if (mode === 'coop' && joinCode.trim()) {
      connectAndSend({
        type: 'join_room',
        playerId: profile.id,
        roomCode: joinCode.trim().toUpperCase(),
      });
    } else {
      connectAndSend({
        type: 'create_room',
        playerId: profile.id,
        mode,
        stageId,
      });
    }
  };

  const handleExitToLobby = () => {
    wsRef.current?.close();
    wsRef.current = null;
    setSnapshot(null);
    loadProfile();
  };

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        서버에 연결 중...
      </div>
    );
  }

  if (snapshot) {
    return (
      <>
        {errorMsg && (
          <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-rose-500/50 bg-rose-950/90 px-4 py-2 text-xs font-bold text-rose-200 shadow-xl">
            {errorMsg}
          </div>
        )}
        <GameView
          snapshot={snapshot}
          myPlayerId={profile.id}
          onStartGame={() => sendWs({ type: 'start_game', playerId: profile.id })}
          onPlaceTrap={(trapId, gx, gy) => {
            sendWs({ type: 'place_trap', playerId: profile.id, trapId, gx, gy });
            sound.playPlace();
          }}
          onUpgradeTrap={(placedId) => {
            sendWs({ type: 'upgrade_trap', playerId: profile.id, placedId });
            sound.playUpgrade();
          }}
          onSellTrap={(placedId) => {
            sendWs({ type: 'sell_trap', playerId: profile.id, placedId });
            sound.playSell();
          }}
          onSetTrapTarget={(placedId, targetMode) => {
            sendWs({ type: 'set_trap_target', playerId: profile.id, placedId, targetMode });
          }}
          onCallNextWave={() => {
            sendWs({ type: 'call_next_wave', playerId: profile.id });
            sound.playUpgrade();
          }}
          onExpandLimit={() => {
            sendWs({ type: 'expand_trap_limit', playerId: profile.id });
            sound.playUpgrade();
          }}
          onUpgradeTower={(stat) => {
            sendWs({ type: 'upgrade_tower', playerId: profile.id, stat });
            sound.playUpgrade();
          }}
          onSetSpeed={(speed) => sendWs({ type: 'set_speed', playerId: profile.id, speed })}
          onExitToLobby={handleExitToLobby}
        />
      </>
    );
  }

  const unclaimedCount = LEVEL_REWARDS.filter(
    (r) => profile.level >= r.level && !profile.claimedLevelRewards.includes(r.level)
  ).length;
  const xpPct = Math.min(100, Math.round((profile.xp / profile.xpToNext) * 100));

  const filteredStages = STAGES.filter((st) => {
    const kind = st.stageKind ?? 'normal';
    if (stageTab === 'normal') return kind === 'normal';
    if (stageTab === 'element') return kind === 'element_dungeon';
    return kind !== 'normal' && kind !== 'element_dungeon';
  });

  const handleStageTabChange = (nextTab: 'normal' | 'element' | 'special') => {
    setStageTab(nextTab);
    const list = STAGES.filter((st) => {
      const kind = st.stageKind ?? 'normal';
      if (nextTab === 'normal') return kind === 'normal';
      if (nextTab === 'element') return kind === 'element_dungeon';
      return kind !== 'normal' && kind !== 'element_dungeon';
    });
    if (list.length > 0 && !list.some((s) => s.id === stageId)) {
      setStageId(list[0].id);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black pb-[env(safe-area-inset-bottom)] text-slate-100">
      {/* Top Profile Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/70 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 font-black text-slate-950 shadow-lg">
              Lv.{profile.level}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">{profile.nickname}</span>
                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                  #{profile.syncCode}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 w-36 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-indigo-400"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-400">
                  {profile.xp} / {profile.xpToNext} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-sm font-bold text-amber-300">
              <Coins className="h-4 w-4" />
              {profile.lobbyGold.toLocaleString()} G
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 px-3.5 py-1.5 text-sm font-bold text-fuchsia-300">
              <Ticket className="h-4 w-4" />
              일반 뽑기권 {profile.gachaTickets}
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/15 to-fuchsia-500/15 px-3.5 py-1.5 text-sm font-bold text-amber-200">
              <Sparkles className="h-4 w-4 text-amber-300" />
              행운 뽑기권 {profile.luckyGachaTickets}
            </div>
            {(profile.potions.activeGoldBoost || profile.potions.activeXpBoost) && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300">
                포션 활성:{' '}
                {profile.potions.activeGoldBoost ? '골드2x ' : ''}
                {profile.potions.activeXpBoost ? 'XP2x' : ''}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Lobby Center */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-8">
        <div className="mb-8 text-center">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            언데드 & 마녀 함정 디펜스 · v{__APP_VERSION__} ({__BUILD_HASH__})
          </div>
          <h1 className="bg-gradient-to-r from-amber-300 via-rose-300 to-purple-300 bg-clip-text text-4xl font-black tracking-tight text-transparent sm:text-5xl">
            한국인이 만든 디펜스
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            함정만으로 적을 막아내고 7단계 재질 업그레이드와 보스 전리품으로 성장하세요.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Mode Config Box ABOVE Play Button */}
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-2xl">
          <div className="mb-4">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
              플레이 인원 모드
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setMode('solo')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                  mode === 'solo'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-500'
                }`}
              >
                <User className="h-4 w-4" />
                1인 솔로
              </button>
              <button
                onClick={() => setMode('coop')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                  mode === 'coop'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-500'
                }`}
              >
                <Users className="h-4 w-4" />
                2인 협동
              </button>
            </div>
          </div>

          {mode === 'coop' && (
            <div className="mb-4 rounded-xl border border-sky-500/20 bg-sky-500/5 p-3">
              <label className="mb-1.5 block text-xs font-semibold text-sky-300">
                방 코드 참가 (비워두면 새 방을 생성합니다)
              </label>
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                placeholder="친구의 4자리 숫자 방 코드 입력 (선택)"
                maxLength={4}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600"
              />
            </div>
          )}

          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                전장 & 던전 선택
              </label>
              <div className="flex gap-1">
                {(
                  [
                    ['normal', '일반(10)'],
                    ['element', '속성던전(5)'],
                    ['special', '각성·시련(4)'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => handleStageTabChange(key)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      stageTab === key
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <select
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-white"
            >
              {filteredStages.map((st) => (
                <option key={st.id} value={st.id}>
                  [난이도 {st.difficulty || 1}] {st.name} (시작 {st.startGold}G ·{' '}
                  {st.maxWaves ?? 50}W)
                </option>
              ))}
            </select>
            {(() => {
              const cur = STAGES.find((s) => s.id === stageId);
              return cur ? (
                <div className="mt-1.5 space-y-0.5 text-xs">
                  <p className="text-slate-400">{cur.subtitle}</p>
                  {cur.rewardPreview && (
                    <p className="font-semibold text-emerald-300">보상: {cur.rewardPreview}</p>
                  )}
                </div>
              ) : null;
            })()}
          </div>

          <div className="flex gap-2.5">
            <button
              onClick={handlePlay}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 text-base font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 active:scale-[0.99]"
            >
              <Play className="h-5 w-5 fill-current" />
              {mode === 'coop' && joinCode.trim() ? '방 코드로 참가하기' : '플레이'}
            </button>
            <button
              onClick={() => setCustomEditorOpen(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              title="길·타워·적 출현 위치·시작 자원을 직접 설정하여 플레이합니다"
            >
              <MapPin className="h-4 w-4" />
              사용자 지정
            </button>
          </div>
        </div>

        {/* Bottom Menu Bar */}
        <div className="mt-6 grid w-full max-w-4xl grid-cols-3 gap-2.5 md:grid-cols-7 sm:gap-3">
          <button
            onClick={() => setModalTab('shop')}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs font-bold text-slate-200 hover:border-amber-500/40 hover:bg-slate-800"
          >
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            유닛 상점
          </button>
          <button
            onClick={() => setModalTab('deck')}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs font-bold text-slate-200 hover:border-sky-500/40 hover:bg-slate-800"
          >
            <Layers className="h-5 w-5 text-sky-400" />
            덱 편성 ({profile.deckTrapIds.length}/{MAX_DECK_SIZE})
          </button>
          <button
            onClick={() => setGrowthModalOpen(true)}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-pink-500/35 bg-pink-500/10 p-3 text-xs font-bold text-pink-200 hover:border-pink-400 hover:bg-pink-500/20"
          >
            <Swords className="h-5 w-5 text-pink-400" />
            유닛 육성
          </button>
          <button
            onClick={() => setModalTab('rewards')}
            className="relative flex flex-col items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs font-bold text-slate-200 hover:border-emerald-500/40 hover:bg-slate-800"
          >
            {unclaimedCount > 0 && (
              <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                {unclaimedCount}
              </span>
            )}
            <Gift className="h-5 w-5 text-emerald-400" />
            레벨 보상
          </button>
          <button
            onClick={() => setModalTab('inventory')}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs font-bold text-slate-200 hover:border-fuchsia-500/40 hover:bg-slate-800"
          >
            <Sparkles className="h-5 w-5 text-fuchsia-400" />
            뽑기·유물
          </button>
          <button
            onClick={() => setModalTab('last_result')}
            className="relative flex flex-col items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs font-bold text-slate-200 hover:border-teal-400/50 hover:bg-slate-800"
          >
            {profile.lastGameResult && (
              <span
                className={`absolute top-2 right-2 rounded px-1 py-0.5 text-[9px] font-black ${
                  profile.lastGameResult.victory
                    ? 'bg-amber-400/25 text-amber-300'
                    : 'bg-rose-500/25 text-rose-300'
                }`}
              >
                {profile.lastGameResult.victory ? '승' : '패'}
              </span>
            )}
            <History className="h-5 w-5 text-teal-300" />
            마지막 결과
          </button>
          <button
            onClick={() => setModalTab('settings')}
            className="col-span-3 flex flex-col items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs font-bold text-slate-200 hover:border-slate-500 hover:bg-slate-800 md:col-span-1"
          >
            <Settings className="h-5 w-5 text-slate-400" />
            설정
          </button>
        </div>
      </main>

      <LobbyModals
        tab={modalTab}
        profile={profile}
        onClose={() => setModalTab(null)}
        onProfileUpdate={setProfile}
        onOpenTutorial={() => setShowTutorial(true)}
      />

      <UnitGrowthModal
        open={growthModalOpen}
        profile={profile}
        onClose={() => setGrowthModalOpen(false)}
        onProfileUpdate={setProfile}
      />

      <TutorialOverlay
        open={showTutorial}
        onFinish={handleCloseTutorial}
        onSkip={handleCloseTutorial}
      />

      <CustomStageEditor
        open={customEditorOpen}
        onClose={() => setCustomEditorOpen(false)}
        onPlayCustomStage={(customStage: StageDefinition) => {
          setCustomEditorOpen(false);
          connectAndSend({
            type: 'create_room',
            playerId: profile.id,
            mode,
            stageId: customStage.id,
            customStage,
          });
        }}
      />
    </div>
  );
}

export default App;
