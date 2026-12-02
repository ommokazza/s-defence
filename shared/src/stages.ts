import { GridCoord, StageDefinition } from './types.js';

export const STAGES: StageDefinition[] = [
  {
    id: 'stage_1',
    name: '저주받은 ㄹ자 묘지',
    subtitle: '언데드와 마녀들이 몰려오는 구불구불한 첫 번째 전장',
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
    towerMaxHp: 100,
    baseTrapLimit: 12,
    wave50MaxExtraLimit: 8,
    wave50ExpandCost: 150,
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
