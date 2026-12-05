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
    stageKind: 'normal',
    enemyHpScale: 1.0,
    rewardPreview: '로비 골드 · XP · 보스 전리품',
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
    stageKind: 'normal',
    enemyHpScale: 1.15,
    rewardPreview: '로비 골드 · XP · 보스 전리품',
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
    stageKind: 'normal',
    enemyHpScale: 1.32,
    rewardPreview: '로비 골드 · XP · 보스 전리품',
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
    stageKind: 'normal',
    enemyHpScale: 1.52,
    rewardPreview: '로비 골드 · XP · 보스 전리품',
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
    stageKind: 'normal',
    enemyHpScale: 1.8,
    rewardPreview: '로비 골드 · XP · 보스 전리품',
    theme: {
      bg: '#180A0D',
      groundA: '#261015',
      groundB: '#2D141A',
      pathFill: '#4A1D24',
      pathStroke: '#752C38',
    },
  },
  {
    id: 'stage_6',
    name: '뇌전의 협곡',
    subtitle: '벼락이 내리치는 구불구불한 협곡! 보스 처치 시 드물게 초월석 드랍',
    cols: 18,
    rows: 11,
    waypoints: [
      { x: 0, y: 2 },
      { x: 14, y: 2 },
      { x: 14, y: 5 },
      { x: 3, y: 5 },
      { x: 3, y: 8 },
      { x: 17, y: 8 },
    ],
    startGold: 360,
    prepSeconds: 15,
    towerMaxHp: 350,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 6,
    stageKind: 'normal',
    enemyHpScale: 2.4,
    transcendenceStoneDropBase: 0.05,
    rewardPreview: '보스 처치 시 드물게 초월석 드랍',
    theme: {
      bg: '#0E101D',
      groundA: '#171C33',
      groundB: '#1C223D',
      pathFill: '#2E375E',
      pathStroke: '#FACC15',
    },
  },
  {
    id: 'stage_7',
    name: '만년설 고대 성채',
    subtitle: '빙하에 갇힌 이중 나선 성채. 높은 체력의 적들이 몰려옵니다',
    cols: 18,
    rows: 11,
    waypoints: [
      { x: 0, y: 1 },
      { x: 16, y: 1 },
      { x: 16, y: 9 },
      { x: 2, y: 9 },
      { x: 2, y: 4 },
      { x: 13, y: 4 },
      { x: 13, y: 7 },
      { x: 7, y: 7 },
    ],
    startGold: 400,
    prepSeconds: 15,
    towerMaxHp: 380,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 7,
    stageKind: 'normal',
    enemyHpScale: 3.3,
    transcendenceStoneDropBase: 0.08,
    rewardPreview: '보스 처치 시 초월석 드랍률 상승',
    theme: {
      bg: '#06131E',
      groundA: '#0C2133',
      groundB: '#102A40',
      pathFill: '#1E4663',
      pathStroke: '#38BDF8',
    },
  },
  {
    id: 'stage_8',
    name: '업화의 마계 요새',
    subtitle: '마계의 불길이 타오르는 요새. 초월 등급 이상의 화력이 필요합니다',
    cols: 18,
    rows: 12,
    waypoints: [
      { x: 0, y: 6 },
      { x: 6, y: 6 },
      { x: 6, y: 2 },
      { x: 11, y: 2 },
      { x: 11, y: 9 },
      { x: 17, y: 9 },
    ],
    startGold: 450,
    prepSeconds: 15,
    towerMaxHp: 420,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 8,
    stageKind: 'normal',
    enemyHpScale: 4.8,
    transcendenceStoneDropBase: 0.11,
    rewardPreview: '보스 처치 시 초월석 드랍 (중상)',
    theme: {
      bg: '#1A0709',
      groundA: '#2B0D10',
      groundB: '#331014',
      pathFill: '#541B21',
      pathStroke: '#EF4444',
    },
  },
  {
    id: 'stage_9',
    name: '천공의 심판 회랑',
    subtitle: '구름 위 천계의 길목. 각성·초월 유닛 중심의 편성이 권장됩니다',
    cols: 20,
    rows: 12,
    waypoints: [
      { x: 0, y: 2 },
      { x: 5, y: 2 },
      { x: 5, y: 9 },
      { x: 10, y: 9 },
      { x: 10, y: 2 },
      { x: 15, y: 2 },
      { x: 15, y: 8 },
      { x: 19, y: 8 },
    ],
    startGold: 520,
    prepSeconds: 15,
    towerMaxHp: 460,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 9,
    stageKind: 'normal',
    enemyHpScale: 7.0,
    transcendenceStoneDropBase: 0.14,
    rewardPreview: '보스 처치 시 초월석 고확률 드랍',
    theme: {
      bg: '#161309',
      groundA: '#262111',
      groundB: '#2E2714',
      pathFill: '#4A3F1F',
      pathStroke: '#FEF08A',
    },
  },
  {
    id: 'stage_10',
    name: '만신전의 최후 보루',
    subtitle: '최고 난이도 엔드게임 전장! 진화·신 등급 총력전',
    cols: 20,
    rows: 12,
    waypoints: [
      { x: 0, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: 3 },
      { x: 9, y: 3 },
      { x: 9, y: 8 },
      { x: 14, y: 8 },
      { x: 14, y: 5 },
      { x: 19, y: 5 },
    ],
    startGold: 620,
    prepSeconds: 15,
    towerMaxHp: 520,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 10,
    stageKind: 'normal',
    enemyHpScale: 10.5,
    transcendenceStoneDropBase: 0.2,
    rewardPreview: '보스 처치 시 초월석 최고 확률 드랍',
    theme: {
      bg: '#0E091A',
      groundA: '#1A112E',
      groundB: '#201538',
      pathFill: '#372361',
      pathStroke: '#FDE047',
    },
  },

  // === 속성 던전 (5종 · 20웨이브) ===
  {
    id: 'dungeon_physical',
    name: '물리 속성 던전: 강철의 투기장',
    subtitle: '물리 속성석을 획득하는 20웨이브 특수 던전',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 2 },
      { x: 13, y: 2 },
      { x: 13, y: 7 },
      { x: 2, y: 7 },
      { x: 2, y: 4 },
      { x: 10, y: 4 },
    ],
    startGold: 380,
    prepSeconds: 12,
    towerMaxHp: 350,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 6,
    maxWaves: 20,
    stageKind: 'element_dungeon',
    dungeonElement: 'physical',
    enemyHpScale: 2.2,
    rewardPreview: '물리 속성석 4~6개 + (확률) 속성 강화석',
    theme: {
      bg: '#0F172A',
      groundA: '#1E293B',
      groundB: '#263348',
      pathFill: '#475569',
      pathStroke: '#CBD5E1',
    },
  },
  {
    id: 'dungeon_fire',
    name: '화염 속성 던전: 용암 용광로',
    subtitle: '화염 속성석을 획득하는 20웨이브 특수 던전',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 1 },
      { x: 12, y: 1 },
      { x: 12, y: 5 },
      { x: 3, y: 5 },
      { x: 3, y: 8 },
      { x: 15, y: 8 },
    ],
    startGold: 380,
    prepSeconds: 12,
    towerMaxHp: 350,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 6,
    maxWaves: 20,
    stageKind: 'element_dungeon',
    dungeonElement: 'fire',
    enemyHpScale: 2.2,
    rewardPreview: '화염 속성석 4~6개 + (확률) 속성 강화석',
    theme: {
      bg: '#1C0A06',
      groundA: '#2D120B',
      groundB: '#36160D',
      pathFill: '#5C2414',
      pathStroke: '#FB923C',
    },
  },
  {
    id: 'dungeon_frost',
    name: '냉기 속성 던전: 절대영도 빙하',
    subtitle: '냉기 속성석을 획득하는 20웨이브 특수 던전',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 8 },
      { x: 4, y: 8 },
      { x: 4, y: 2 },
      { x: 11, y: 2 },
      { x: 11, y: 7 },
      { x: 15, y: 7 },
    ],
    startGold: 380,
    prepSeconds: 12,
    towerMaxHp: 350,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 6,
    maxWaves: 20,
    stageKind: 'element_dungeon',
    dungeonElement: 'frost',
    enemyHpScale: 2.2,
    rewardPreview: '냉기 속성석 4~6개 + (확률) 속성 강화석',
    theme: {
      bg: '#061520',
      groundA: '#0B2538',
      groundB: '#0F2E45',
      pathFill: '#1B4D70',
      pathStroke: '#38BDF8',
    },
  },
  {
    id: 'dungeon_poison',
    name: '독 속성 던전: 역병의 늪',
    subtitle: '독 속성석을 획득하는 20웨이브 특수 던전',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 3 },
      { x: 6, y: 3 },
      { x: 6, y: 8 },
      { x: 11, y: 8 },
      { x: 11, y: 2 },
      { x: 15, y: 2 },
    ],
    startGold: 380,
    prepSeconds: 12,
    towerMaxHp: 350,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 6,
    maxWaves: 20,
    stageKind: 'element_dungeon',
    dungeonElement: 'poison',
    enemyHpScale: 2.2,
    rewardPreview: '독 속성석 4~6개 + (확률) 속성 강화석',
    theme: {
      bg: '#051A0F',
      groundA: '#0B2B1A',
      groundB: '#0F3621',
      pathFill: '#1B5937',
      pathStroke: '#4ADE80',
    },
  },
  {
    id: 'dungeon_electric',
    name: '전기 속성 던전: 뇌전의 발전소',
    subtitle: '전기 속성석을 획득하는 20웨이브 특수 던전',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 5 },
      { x: 4, y: 5 },
      { x: 4, y: 1 },
      { x: 12, y: 1 },
      { x: 12, y: 8 },
      { x: 15, y: 8 },
    ],
    startGold: 380,
    prepSeconds: 12,
    towerMaxHp: 350,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 6,
    maxWaves: 20,
    stageKind: 'element_dungeon',
    dungeonElement: 'electric',
    enemyHpScale: 2.2,
    rewardPreview: '전기 속성석 4~6개 + (확률) 속성 강화석',
    theme: {
      bg: '#161405',
      groundA: '#242009',
      groundB: '#2E290C',
      pathFill: '#4A4216',
      pathStroke: '#FACC15',
    },
  },

  // === 깨어난 던전 & 3대 시련 ===
  {
    id: 'dungeon_awakening',
    name: '깨어난 던전: 각성의 심연',
    subtitle: '매우 강력한 정예와 보스가 출현하는 25웨이브 고난도 던전',
    cols: 18,
    rows: 11,
    waypoints: [
      { x: 0, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 2 },
      { x: 12, y: 2 },
      { x: 12, y: 8 },
      { x: 17, y: 8 },
    ],
    startGold: 600,
    prepSeconds: 12,
    towerMaxHp: 500,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 10,
    maxWaves: 25,
    stageKind: 'awakening_dungeon',
    enemyHpScale: 9.0,
    transcendenceStoneDropBase: 0.15,
    rewardPreview: '깨어남의 돌 2~3개 + 속성 강화석 2~3개',
    theme: {
      bg: '#1B081B',
      groundA: '#2B0D2B',
      groundB: '#361136',
      pathFill: '#541B54',
      pathStroke: '#F472B6',
    },
  },
  {
    id: 'trial_power',
    name: '힘의 시련: 불멸의 거신',
    subtitle: '압도적인 체력과 장갑을 지닌 보스 군단을 뚫어내는 극딜 시련',
    cols: 18,
    rows: 11,
    waypoints: [
      { x: 0, y: 2 },
      { x: 14, y: 2 },
      { x: 14, y: 8 },
      { x: 3, y: 8 },
      { x: 3, y: 5 },
      { x: 17, y: 5 },
    ],
    startGold: 700,
    prepSeconds: 12,
    towerMaxHp: 550,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 11,
    maxWaves: 20,
    stageKind: 'trial_power',
    enemyHpScale: 14.0,
    transcendenceStoneDropBase: 0.18,
    rewardPreview: '힘의 증표 2개 + 속성 강화석 1개 + 초월석',
    theme: {
      bg: '#1F0707',
      groundA: '#300C0C',
      groundB: '#3D1010',
      pathFill: '#631A1A',
      pathStroke: '#EF4444',
    },
  },
  {
    id: 'trial_speed',
    name: '속도의 시련: 질풍의 회랑',
    subtitle: '초고속 이동 적들이 쇄도하는 짧은 회랑! 냉기·전기·베기 제어 필수',
    cols: 16,
    rows: 10,
    waypoints: [
      { x: 0, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 3 },
      { x: 11, y: 3 },
      { x: 11, y: 5 },
      { x: 15, y: 5 },
    ],
    startGold: 700,
    prepSeconds: 12,
    towerMaxHp: 550,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 11,
    maxWaves: 20,
    stageKind: 'trial_speed',
    enemyHpScale: 9.5,
    enemySpeedScale: 1.55,
    transcendenceStoneDropBase: 0.18,
    rewardPreview: '속도의 증표 2개 + 속성 강화석 1개 + 초월석',
    theme: {
      bg: '#051B20',
      groundA: '#092B33',
      groundB: '#0D3842',
      pathFill: '#175A6B',
      pathStroke: '#22D3EE',
    },
  },
  {
    id: 'trial_wisdom',
    name: '지식의 시련: 변칙의 미궁',
    subtitle: '장갑·마법저항·재생·고속이 교차하는 전술 복합 시련',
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
    startGold: 700,
    prepSeconds: 12,
    towerMaxHp: 550,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
    difficulty: 11,
    maxWaves: 20,
    stageKind: 'trial_wisdom',
    enemyHpScale: 11.5,
    transcendenceStoneDropBase: 0.18,
    rewardPreview: '지식의 증표 2개 + 속성 강화석 1개 + 초월석',
    theme: {
      bg: '#110A24',
      groundA: '#1B1138',
      groundB: '#221547',
      pathFill: '#3B2575',
      pathStroke: '#A78BFA',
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
