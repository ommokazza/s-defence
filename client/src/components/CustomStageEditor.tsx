import React, { useMemo, useState } from 'react';
import {
  buildPathTileSet,
  extractWaypointsFromGrid,
  GridCoord,
  StageDefinition,
  STAGES,
  validateCustomStage,
} from '@s-defence/shared';
import {
  Eraser,
  Flag,
  MapPin,
  Paintbrush,
  Play,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  X,
} from 'lucide-react';

type EditorTool = 'path' | 'erase' | 'spawn' | 'tower';

const STORAGE_KEY = 's_defence_custom_stages';

const GRID_PRESETS = [
  { label: '소형 (14x9)', cols: 14, rows: 9 },
  { label: '표준 (16x10)', cols: 16, rows: 10 },
  { label: '대형 (20x12)', cols: 20, rows: 12 },
];

const THEME_PRESETS = STAGES.map((s) => ({
  label: s.name.split(' ')[0],
  theme: s.theme!,
}));

function loadSavedStages(): StageDefinition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StageDefinition[]) : [];
  } catch {
    return [];
  }
}

function saveStagesList(list: StageDefinition[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function createDefaultPathSet(cols: number, rows: number): {
  spawn: GridCoord;
  tower: GridCoord;
  tiles: Set<string>;
} {
  const spawn = { x: 0, y: 1 };
  const midX = Math.max(2, cols - 3);
  const midY = Math.min(rows - 2, Math.max(3, Math.floor(rows / 2)));
  const endY = Math.min(rows - 2, midY + 2);
  const tower = { x: cols - 1, y: endY };
  const waypoints: GridCoord[] = [
    spawn,
    { x: midX, y: 1 },
    { x: midX, y: midY },
    { x: 2, y: midY },
    { x: 2, y: endY },
    tower,
  ];
  return { spawn, tower, tiles: buildPathTileSet(waypoints) };
}

interface CustomStageEditorProps {
  open: boolean;
  onClose: () => void;
  onPlayCustomStage: (stage: StageDefinition) => void;
}

export const CustomStageEditor: React.FC<CustomStageEditorProps> = ({
  open,
  onClose,
  onPlayCustomStage,
}) => {
  const initial = useMemo(() => createDefaultPathSet(16, 10), []);
  const [name, setName] = useState('나만의 전장');
  const [cols, setCols] = useState(16);
  const [rows, setRows] = useState(10);
  const [spawn, setSpawn] = useState<GridCoord>(initial.spawn);
  const [tower, setTower] = useState<GridCoord>(initial.tower);
  const [pathTiles, setPathTiles] = useState<Set<string>>(() => new Set(initial.tiles));
  const [startGold, setStartGold] = useState(350);
  const [towerMaxHp, setTowerMaxHp] = useState(300);
  const [prepSeconds, setPrepSeconds] = useState(15);
  const [maxWaves, setMaxWaves] = useState(50);
  const [themeIndex, setThemeIndex] = useState(0);
  const [tool, setTool] = useState<EditorTool>('path');
  const [isPainting, setIsPainting] = useState(false);
  const [savedStages, setSavedStages] = useState<StageDefinition[]>(() => loadSavedStages());
  const [notice, setNotice] = useState<string | null>(null);

  const computedWaypoints = useMemo(
    () => extractWaypointsFromGrid(cols, rows, spawn, tower, pathTiles),
    [cols, rows, spawn, tower, pathTiles]
  );

  const activeRouteSet = useMemo(
    () => (computedWaypoints ? buildPathTileSet(computedWaypoints) : new Set<string>()),
    [computedWaypoints]
  );

  if (!open) return null;

  const theme = THEME_PRESETS[themeIndex]?.theme ?? STAGES[0].theme!;

  const applyToolAt = (x: number, y: number) => {
    const key = `${x},${y}`;
    setNotice(null);

    if (tool === 'spawn') {
      if (x === tower.x && y === tower.y) return;
      setSpawn({ x, y });
      setPathTiles((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      return;
    }

    if (tool === 'tower') {
      if (x === spawn.x && y === spawn.y) return;
      setTower({ x, y });
      setPathTiles((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      return;
    }

    if (tool === 'path') {
      setPathTiles((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      return;
    }

    if (tool === 'erase') {
      if ((x === spawn.x && y === spawn.y) || (x === tower.x && y === tower.y)) return;
      setPathTiles((prev) => {
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const handleResize = (nextCols: number, nextRows: number) => {
    const preset = createDefaultPathSet(nextCols, nextRows);
    setCols(nextCols);
    setRows(nextRows);
    setSpawn(preset.spawn);
    setTower(preset.tower);
    setPathTiles(preset.tiles);
    setNotice(null);
  };

  const handleClear = () => {
    const s = { x: 0, y: Math.floor(rows / 2) };
    const t = { x: cols - 1, y: Math.floor(rows / 2) };
    setSpawn(s);
    setTower(t);
    setPathTiles(new Set([`${s.x},${s.y}`, `${t.x},${t.y}`]));
    setNotice(null);
  };

  const buildStageObject = (): StageDefinition | null => {
    if (!computedWaypoints) {
      setNotice('적 출현 지점(S)과 타워(T)가 길로 연결되어 있어야 합니다.');
      return null;
    }
    try {
      return validateCustomStage({
        id: `custom_${Date.now()}`,
        name: name.trim() || '나만의 전장',
        subtitle: `시작 ${startGold}G · 타워 HP ${towerMaxHp} · ${maxWaves}웨이브`,
        cols,
        rows,
        waypoints: computedWaypoints,
        startGold,
        prepSeconds,
        towerMaxHp,
        baseTrapLimit: 12,
        wave50MaxExtraLimit: 8,
        wave50ExpandCost: 150,
        maxWaves,
        isCustom: true,
        theme,
      });
    } catch (e) {
      setNotice((e as Error).message);
      return null;
    }
  };

  const handleSave = () => {
    const st = buildStageObject();
    if (!st) return;
    const next = [st, ...savedStages.filter((x) => x.name !== st.name)].slice(0, 12);
    setSavedStages(next);
    saveStagesList(next);
    setNotice(`"${st.name}" 맵이 저장되었습니다.`);
  };

  const handleLoadSaved = (st: StageDefinition) => {
    setName(st.name);
    setCols(st.cols);
    setRows(st.rows);
    setSpawn(st.waypoints[0]);
    setTower(st.waypoints[st.waypoints.length - 1]);
    setPathTiles(buildPathTileSet(st.waypoints));
    setStartGold(st.startGold);
    setTowerMaxHp(st.towerMaxHp);
    setPrepSeconds(st.prepSeconds);
    setMaxWaves(st.maxWaves ?? 50);
    setNotice(`"${st.name}" 맵을 불러왔습니다.`);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedStages.filter((s) => s.id !== id);
    setSavedStages(next);
    saveStagesList(next);
  };

  const handlePlay = () => {
    const st = buildStageObject();
    if (!st) return;
    onPlayCustomStage(st);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
      onMouseUp={() => setIsPainting(false)}
      onMouseLeave={() => setIsPainting(false)}
    >
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-emerald-300">사용자 지정 모드 (맵 에디터)</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row">
          {/* Left: Interactive Grid Editor */}
          <div className="flex flex-1 flex-col gap-3">
            {/* Tool Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setTool('path')}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    tool === 'path'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <Paintbrush className="h-3.5 w-3.5" />
                  길 그리기
                </button>
                <button
                  onClick={() => setTool('erase')}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    tool === 'erase'
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  길 지우기
                </button>
                <button
                  onClick={() => setTool('spawn')}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    tool === 'spawn'
                      ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  적 출현 (S)
                </button>
                <button
                  onClick={() => setTool('tower')}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    tool === 'tower'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  타워 위치 (T)
                </button>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => handleResize(cols, rows)}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  기본 경로
                </button>
                <button
                  onClick={handleClear}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
                >
                  비우기
                </button>
              </div>
            </div>

            {/* Connection Status Banner */}
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                computedWaypoints
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {computedWaypoints
                ? `경로 연결 완료! (코너 ${computedWaypoints.length}개 · 실제 이동 타일 ${activeRouteSet.size}칸) — 드래그하여 길을 자유롭게 편집하세요.`
                : '적 출현 지점(S)에서 타워(T)까지 상하좌우 길로 이어져 있지 않습니다.'}
            </div>

            {/* Grid Board */}
            <div
              className="touch-none select-none overflow-auto rounded-xl border border-slate-800 p-2 sm:p-3"
              style={{ backgroundColor: theme.bg }}
              onPointerUp={() => setIsPainting(false)}
              onPointerCancel={() => setIsPainting(false)}
              onPointerMove={(e) => {
                if (!isPainting || (tool !== 'path' && tool !== 'erase')) return;
                const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
                const gx = el?.dataset?.gx;
                const gy = el?.dataset?.gy;
                if (gx !== undefined && gy !== undefined) {
                  applyToolAt(Number(gx), Number(gy));
                }
              }}
            >
              <div
                className="mx-auto grid gap-[2px]"
                style={{
                  gridTemplateColumns: `repeat(${cols}, minmax(22px, 1fr))`,
                  maxWidth: `${cols * 38}px`,
                }}
              >
                {Array.from({ length: rows }).map((_, y) =>
                  Array.from({ length: cols }).map((__, x) => {
                    const key = `${x},${y}`;
                    const isSpawn = spawn.x === x && spawn.y === y;
                    const isTower = tower.x === x && tower.y === y;
                    const isPath = pathTiles.has(key);
                    const onRoute = activeRouteSet.has(key);

                    let bg = (x + y) % 2 === 0 ? theme.groundA : theme.groundB;
                    if (isPath) bg = theme.pathFill;
                    if (isSpawn) bg = '#7E22CE';
                    if (isTower) bg = '#1D4ED8';

                    return (
                      <div
                        key={key}
                        data-gx={x}
                        data-gy={y}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setIsPainting(true);
                          applyToolAt(x, y);
                        }}
                        className="relative flex aspect-square cursor-pointer items-center justify-center rounded-[3px] text-[11px] font-black transition hover:brightness-125"
                        style={{
                          backgroundColor: bg,
                          border: onRoute
                            ? '1.5px solid rgba(56, 189, 248, 0.85)'
                            : isPath
                            ? `1px solid ${theme.pathStroke}`
                            : '1px solid rgba(255,255,255,0.05)',
                        }}
                      >
                        {isSpawn && <span className="text-purple-100">S</span>}
                        {isTower && <span className="text-sky-100">T</span>}
                        {!isSpawn && !isTower && onRoute && (
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-300/70" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {notice && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200">
                {notice}
              </div>
            )}
          </div>

          {/* Right: Settings & Saved Maps */}
          <div className="flex w-full shrink-0 flex-col gap-3 lg:w-80">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
              <h3 className="text-sm font-bold text-slate-200">전장 & 자원 설정</h3>

              <div>
                <label className="mb-1 block text-slate-400">맵 이름</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={24}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-slate-400">맵 크기</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {GRID_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      onClick={() => handleResize(p.cols, p.rows)}
                      className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                        cols === p.cols && rows === p.rows
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {p.cols}x{p.rows}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-slate-400">기본 지급 골드 (50~5000)</label>
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    step={50}
                    value={startGold}
                    onChange={(e) => setStartGold(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-sm text-amber-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">타워 최대 체력 (100~3000)</label>
                  <input
                    type="number"
                    min={100}
                    max={3000}
                    step={50}
                    value={towerMaxHp}
                    onChange={(e) => setTowerMaxHp(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-sm text-rose-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">준비 시간 (3~60초)</label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={prepSeconds}
                    onChange={(e) => setPrepSeconds(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-sm text-sky-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">최대 웨이브 (5~50)</label>
                  <input
                    type="number"
                    min={5}
                    max={50}
                    value={maxWaves}
                    onChange={(e) => setMaxWaves(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-sm text-emerald-300"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-slate-400">맵 테마</label>
                <div className="flex flex-wrap gap-1.5">
                  {THEME_PRESETS.map((tp, idx) => (
                    <button
                      key={tp.label}
                      onClick={() => setThemeIndex(idx)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                        themeIndex === idx
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleSave}
                  disabled={!computedWaypoints}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <Save className="h-4 w-4" />
                  맵 저장
                </button>
                <button
                  onClick={handlePlay}
                  disabled={!computedWaypoints}
                  className="flex flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-current" />
                  이 맵으로 플레이
                </button>
              </div>
            </div>

            {/* Saved Custom Maps */}
            <div className="flex-1 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
              <h3 className="mb-2 font-bold text-slate-300">
                저장된 내 맵 ({savedStages.length})
              </h3>
              {savedStages.length === 0 ? (
                <p className="text-slate-500">아직 저장된 사용자 지정 맵이 없습니다.</p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto">
                  {savedStages.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-2"
                    >
                      <button
                        onClick={() => handleLoadSaved(st)}
                        className="flex-1 text-left hover:text-emerald-300"
                      >
                        <div className="font-bold text-white">{st.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {st.cols}x{st.rows} · {st.startGold}G · HP {st.towerMaxHp}
                        </div>
                      </button>
                      <button
                        onClick={() => handleDeleteSaved(st.id)}
                        className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                        title="삭제"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
