import { GridCoord, StageDefinition } from './types.js';

export const STAGES: StageDefinition[] = [
  {
    id: 'stage_1',
    name: '저주받은 ㄹ자 묘지',
    subtitle: '언데드와 마녀들이 몰려오는 구불구불한 기본 전장',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 1 },
      { x: 13, y: 1 },
      { x: 13, y: 4 },
      { x: 2, y: 4 },
      { x: 2, y: 7 },
      { x: 15, y: 7 },
    ],
    startGold: 200,
    prepSeconds: 15,
    towerMaxHp: 300,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 1,
    theme: {
      bg: '#0B1120',
      groundA: '#141D2E',
      groundB: '#172236',
      pathFill: '#2B3445',
      pathStroke: '#3E4C63',
    },
  },
  {
    id: 'stage_2',
    name: '소용돌이 요새',
    subtitle: '바깥에서 중앙 수호 타워로 휘감겨 들어가는 나선형 요새',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 1 },
      { x: 14, y: 1 },
      { x: 14, y: 8 },
      { x: 2, y: 8 },
      { x: 2, y: 3 },
      { x: 11, y: 3 },
      { x: 11, y: 6 },
      { x: 6, y: 6 },
    ],
    startGold: 230,
    prepSeconds: 15,
    towerMaxHp: 300,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 2,
    theme: {
      bg: '#071318',
      groundA: '#0E222B',
      groundB: '#112935',
      pathFill: '#253D47',
      pathStroke: '#3B5F6E',
    },
  },
  {
    id: 'stage_3',
    name: '지그재그 마녀의 계곡',
    subtitle: '가파른 상하 굴곡이 반복되어 베기형과 광역 함정이 활약하는 계곡',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 2 },
      { x: 3, y: 2 },
      { x: 3, y: 8 },
      { x: 7, y: 8 },
      { x: 7, y: 1 },
      { x: 11, y: 1 },
      { x: 11, y: 7 },
      { x: 15, y: 7 },
    ],
    startGold: 250,
    prepSeconds: 15,
    towerMaxHp: 300,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 3,
    theme: {
      bg: '#130B1E',
      groundA: '#1E1430',
      groundB: '#231738',
      pathFill: '#3B2854',
      pathStroke: '#573B7A',
    },
  },
  {
    id: 'stage_4',
    name: '십자 교차 유적',
    subtitle: '적이 중앙 교차로를 두 번 지나는 고대 사암 유적지',
    cols: 18,
    rows: 11,
    waypoints: [
      { x: 0, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 1 },
      { x: 12, y: 1 },
      { x: 12, y: 9 },
      { x: 8, y: 9 },
      { x: 8, y: 5 },
      { x: 17, y: 5 },
    ],
    startGold: 270,
    prepSeconds: 15,
    towerMaxHp: 300,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 4,
    theme: {
      bg: '#1A110B',
      groundA: '#291B12',
      groundB: '#302016',
      pathFill: '#4E3524',
      pathStroke: '#734E36',
    },
  },
  {
    id: 'stage_5',
    name: '심연의 직선 회랑',
    subtitle: '짧고 빠른 최단 돌격로! 냉기 둔화와 극딜 화력이 필수인 최고 난이도',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 3 },
      { x: 10, y: 3 },
      { x: 10, y: 5 },
      { x: 15, y: 5 },
    ],
    startGold: 320,
    prepSeconds: 15,
    towerMaxHp: 300,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 5,
    theme: {
      bg: '#180A0D',
      groundA: '#261015',
      groundB: '#2D141A',
      pathFill: '#4A1D24',
      pathStroke: '#752C38',
    },
  },
];

export const STAGE_MAP: Record<string, StageDefinition> = Object.fromEntries(
  STAGES.map((s) => [s.id, s])
);

export function buildPathTileSet(waypoints: GridCoord[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    let cx = a.x;
    let cy = a.y;
    set.add(`${cx},${cy}`);
    while (cx !== b.x || cy !== b.y) {
      cx += dx;
      cy += dy;
      set.add(`${cx},${cy}`);
    }
  }
  return set;
}

/**
 * Finds a shortest 4-directional path from spawn to tower through painted pathTiles
 * and compresses collinear tiles into corner waypoints. Returns null if disconnected.
 */
export function extractWaypointsFromGrid(
  cols: number,
  rows: number,
  spawn: GridCoord,
  tower: GridCoord,
  pathTiles: Set<string>
): GridCoord[] | null {
  if (spawn.x === tower.x && spawn.y === tower.y) return null;
  const startKey = `${spawn.x},${spawn.y}`;
  const endKey = `${tower.x},${tower.y}`;

  const queue: GridCoord[] = [spawn];
  const parent = new Map<string, GridCoord | null>();
  parent.set(startKey, null);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curKey = `${cur.x},${cur.y}`;
    if (curKey === endKey) {
      found = true;
      break;
    }
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const nKey = `${nx},${ny}`;
      if (parent.has(nKey)) continue;
      if (nKey !== endKey && !pathTiles.has(nKey)) continue;
      parent.set(nKey, cur);
      queue.push({ x: nx, y: ny });
    }
  }

  if (!found) return null;

  // Reconstruct full tile list
  const fullPath: GridCoord[] = [];
  let node: GridCoord | null = tower;
  while (node) {
    fullPath.push(node);
    node = parent.get(`${node.x},${node.y}`) ?? null;
  }
  fullPath.reverse();
  if (fullPath.length < 2) return null;

  // Compress collinear intermediate points into corner waypoints
  const compressed: GridCoord[] = [fullPath[0]];
  for (let i = 1; i < fullPath.length - 1; i++) {
    const prev = fullPath[i - 1];
    const cur = fullPath[i];
    const next = fullPath[i + 1];
    const dx1 = Math.sign(cur.x - prev.x);
    const dy1 = Math.sign(cur.y - prev.y);
    const dx2 = Math.sign(next.x - cur.x);
    const dy2 = Math.sign(next.y - cur.y);
    if (dx1 !== dx2 || dy1 !== dy2) {
      compressed.push(cur);
    }
  }
  compressed.push(fullPath[fullPath.length - 1]);
  return compressed;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function validateCustomStage(raw: StageDefinition): StageDefinition {
  const cols = clamp(Number(raw.cols) || 16, 10, 22);
  const rows = clamp(Number(raw.rows) || 10, 7, 14);
  if (!Array.isArray(raw.waypoints) || raw.waypoints.length < 2) {
    throw new Error('커스텀 맵의 경로가 올바르지 않습니다. (최소 2개 지점 필요)');
  }

  const waypoints: GridCoord[] = raw.waypoints.map((wp) => ({
    x: Math.round(Number(wp.x)),
    y: Math.round(Number(wp.y)),
  }));

  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    if (
      !Number.isFinite(wp.x) ||
      !Number.isFinite(wp.y) ||
      wp.x < 0 ||
      wp.x >= cols ||
      wp.y < 0 ||
      wp.y >= rows
    ) {
      throw new Error('커스텀 맵의 경로 좌표가 맵 범위를 벗어났습니다.');
    }
    if (i > 0) {
      const prev = waypoints[i - 1];
      if (prev.x !== wp.x && prev.y !== wp.y) {
        throw new Error('커스텀 맵의 경로는 직교(상하좌우)로 연결되어야 합니다.');
      }
    }
  }

  const start = waypoints[0];
  const end = waypoints[waypoints.length - 1];
  if (start.x === end.x && start.y === end.y) {
    throw new Error('적 출현 지점과 타워 위치는 서로 달라야 합니다.');
  }

  return {
    id: (raw.id || `custom_${Date.now()}`).slice(0, 48),
    name: (raw.name || '사용자 지정 전장').trim().slice(0, 24) || '사용자 지정 전장',
    subtitle: (raw.subtitle || '직접 제작한 커스텀 스테이지').trim().slice(0, 60),
    cols,
    rows,
    waypoints,
    startGold: clamp(Number(raw.startGold) || 300, 50, 5000),
    prepSeconds: clamp(Number(raw.prepSeconds) || 15, 3, 60),
    towerMaxHp: clamp(Number(raw.towerMaxHp) || 300, 100, 3000),
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: clamp(Number(raw.wave50ExpandCost) || 150, 50, 500),
    maxWaves: clamp(Number(raw.maxWaves) || 50, 5, 50),
    isCustom: true,
    theme: raw.theme ?? STAGES[0].theme,
  };
}
