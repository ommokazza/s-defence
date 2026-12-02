import {
  buildPathTileSet,
  DamageElement,
  EnemySnapshot,
  GameSnapshot,
  MATERIALS,
  MaterialTier,
  PlacedTrapSnapshot,
  STAGE_MAP,
  TRAP_MAP,
  TrapDefinition,
} from '@s-defence/shared';

const ELEMENT_COLORS: Record<DamageElement, string> = {
  physical: '#F8FAFC',
  poison: '#4ADE80',
  frost: '#38BDF8',
  fire: '#FB923C',
};

export interface RenderOptions {
  snapshot: GameSnapshot;
  selectedTrapDefId: string | null;
  selectedPlacedId: string | null;
  hoverTile: { gx: number; gy: number } | null;
  myPlayerId: string;
  timeSec: number;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: RenderOptions
): void {
  const { snapshot, selectedTrapDefId, selectedPlacedId, hoverTile, timeSec } = opts;
  const stage = STAGE_MAP[snapshot.stageId] || STAGE_MAP['stage_1'];
  const tileSize = Math.min(width / stage.cols, height / stage.rows);
  const offsetX = (width - tileSize * stage.cols) / 2;
  const offsetY = (height - tileSize * stage.rows) / 2;
  const pathSet = buildPathTileSet(stage.waypoints);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(offsetX, offsetY);

  // 1. Grid tiles
  for (let y = 0; y < stage.rows; y++) {
    for (let x = 0; x < stage.cols; x++) {
      const isPath = pathSet.has(`${x},${y}`);
      const px = x * tileSize;
      const py = y * tileSize;

      if (isPath) {
        ctx.fillStyle = '#2B3445';
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.strokeStyle = '#3E4C63';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1, py + 1, tileSize - 2, tileSize - 2);
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#141D2E' : '#172236';
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tileSize, tileSize);
      }
    }
  }

  // Path centerline guide
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = Math.max(2, tileSize * 0.08);
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  stage.waypoints.forEach((wp, idx) => {
    const cx = (wp.x + 0.5) * tileSize;
    const cy = (wp.y + 0.5) * tileSize;
    if (idx === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  ctx.restore();

  // 2. Spawn Portal & Ally Tower
  const spawn = stage.waypoints[0];
  drawSpawnPortal(ctx, (spawn.x + 0.5) * tileSize, (spawn.y + 0.5) * tileSize, tileSize, timeSec);

  const tower = stage.waypoints[stage.waypoints.length - 1];
  drawAllyTower(
    ctx,
    (tower.x + 0.5) * tileSize,
    (tower.y + 0.5) * tileSize,
    tileSize,
    snapshot.towerHp / snapshot.towerMaxHp
  );

  // 3. Placement preview
  if (selectedTrapDefId && hoverTile) {
    const def = TRAP_MAP[selectedTrapDefId];
    if (
      def &&
      hoverTile.gx >= 0 &&
      hoverTile.gx < stage.cols &&
      hoverTile.gy >= 0 &&
      hoverTile.gy < stage.rows
    ) {
      const isPath = pathSet.has(`${hoverTile.gx},${hoverTile.gy}`);
      const occupied = snapshot.traps.some(
        (t) => t.gx === hoverTile.gx && t.gy === hoverTile.gy
      );
      const valid =
        !occupied &&
        ((def.placement === 'path' && isPath) || (def.placement === 'ground' && !isPath));

      const px = hoverTile.gx * tileSize;
      const py = hoverTile.gy * tileSize;
      ctx.fillStyle = valid ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.32)';
      ctx.fillRect(px, py, tileSize, tileSize);
      ctx.strokeStyle = valid ? '#4ADE80' : '#F87171';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, tileSize - 2, tileSize - 2);

      if (def.baseRange > 0) {
        ctx.beginPath();
        ctx.arc(
          (hoverTile.gx + 0.5) * tileSize,
          (hoverTile.gy + 0.5) * tileSize,
          def.baseRange * tileSize,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.08)' : 'rgba(248, 113, 113, 0.08)';
        ctx.fill();
        ctx.strokeStyle = valid ? 'rgba(74, 222, 128, 0.5)' : 'rgba(248, 113, 113, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  // 4. Placed traps
  for (const trap of snapshot.traps) {
    const def = TRAP_MAP[trap.trapId];
    if (!def) continue;
    const isSelected = trap.id === selectedPlacedId;
    drawTrap(ctx, trap, def, tileSize, timeSec, isSelected);
  }

  // 5. Enemies
  for (const enemy of snapshot.enemies) {
    drawEnemy(ctx, enemy, tileSize, timeSec);
  }

  // 6. Projectiles
  for (const proj of snapshot.projectiles) {
    const x = (proj.fromX + (proj.toX - proj.fromX) * proj.progress + 0.5) * tileSize;
    const y = (proj.fromY + (proj.toY - proj.fromY) * proj.progress + 0.5) * tileSize;
    ctx.beginPath();
    ctx.arc(x, y, proj.isAoe ? tileSize * 0.14 : tileSize * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENT_COLORS[proj.element];
    ctx.shadowColor = ELEMENT_COLORS[proj.element];
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 7. Effects
  for (const fx of snapshot.effects) {
    const cx = (fx.x + 0.5) * tileSize;
    const cy = (fx.y + 0.5) * tileSize;
    if (fx.kind === 'aoe_ring') {
      const alpha = Math.min(1, fx.ttl * 2.5);
      ctx.beginPath();
      ctx.arc(cx, cy, fx.radius * tileSize * (1.15 - fx.ttl * 0.4), 0, Math.PI * 2);
      ctx.strokeStyle = ELEMENT_COLORS[fx.element];
      ctx.globalAlpha = alpha * 0.7;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'hit') {
      ctx.beginPath();
      ctx.arc(cx, cy, fx.radius * tileSize, 0, Math.PI * 2);
      ctx.fillStyle = ELEMENT_COLORS[fx.element];
      ctx.globalAlpha = Math.min(1, fx.ttl * 3) * 0.6;
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'gold_pop' && fx.text) {
      ctx.font = `bold ${Math.max(11, Math.round(tileSize * 0.28))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FDE047';
      ctx.globalAlpha = Math.min(1, fx.ttl * 1.5);
      ctx.fillText(fx.text, cx, cy - (0.8 - fx.ttl) * tileSize * 0.5);
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'boss_spawn') {
      ctx.beginPath();
      ctx.arc(cx, cy, fx.radius * tileSize * (1.4 - fx.ttl * 0.5), 0, Math.PI * 2);
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawSpawnPortal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tileSize: number,
  timeSec: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(timeSec * 1.8);
  const r = tileSize * 0.42;
  const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#D8B4FE');
  grad.addColorStop(0.5, '#7E22CE');
  grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C084FC';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawAllyTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tileSize: number,
  hpRatio: number
) {
  const s = tileSize * 0.4;
  ctx.save();
  ctx.fillStyle = '#1E40AF';
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - s, cy - s, s * 2, s * 2, 6);
  ctx.fill();
  ctx.stroke();

  // Battlements
  ctx.fillStyle = '#60A5FA';
  ctx.fillRect(cx - s * 0.65, cy - s * 0.65, s * 1.3, s * 1.3);

  // HP bar above tower
  const bw = tileSize * 0.9;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(cx - bw / 2, cy - s - 10, bw, 6);
  ctx.fillStyle = hpRatio > 0.4 ? '#22C55E' : '#EF4444';
  ctx.fillRect(cx - bw / 2, cy - s - 10, bw * Math.max(0, hpRatio), 6);
  ctx.restore();
}

function getMaterialColors(tier: MaterialTier, timeSec: number) {
  if (tier === 7) {
    const hue = (timeSec * 100) % 360;
    return {
      fill: `hsl(${hue}, 80%, 52%)`,
      accent: `hsl(${(hue + 90) % 360}, 95%, 75%)`,
    };
  }
  const m = MATERIALS[tier];
  return { fill: m.color, accent: m.accentColor };
}

function drawTrap(
  ctx: CanvasRenderingContext2D,
  trap: PlacedTrapSnapshot,
  def: TrapDefinition,
  tileSize: number,
  timeSec: number,
  isSelected: boolean
) {
  const cx = (trap.gx + 0.5) * tileSize;
  const cy = (trap.gy + 0.5) * tileSize;
  const { fill, accent } = getMaterialColors(trap.materialTier, timeSec);

  if (isSelected && trap.effectiveRange > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, trap.effectiveRange * tileSize, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(cx, cy);

  // Pedestal base
  const pad = tileSize * 0.38;
  ctx.fillStyle = fill;
  ctx.strokeStyle = isSelected ? '#FACC15' : trap.ownerIndex === 0 ? '#38BDF8' : '#FB7185';
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.beginPath();
  if (def.placement === 'path') {
    ctx.roundRect(-pad, -pad, pad * 2, pad * 2, 4);
  } else {
    ctx.arc(0, 0, pad, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Inner material sheen for Silver(4), Gold(5), Diamond(6), Rainbow(7)
  if (trap.materialTier >= 4) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, pad * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shape icon inside
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  const r = tileSize * 0.22;

  if (def.category === 'ranged') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 0.85, r * 0.8);
    ctx.lineTo(0, r * 0.4);
    ctx.lineTo(-r * 0.85, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.category === 'melee') {
    // Spikes / Saw
    const spikes = def.shape === 'sawblade' ? 8 : 4;
    if (def.shape === 'sawblade') ctx.rotate(timeSec * 5);
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes;
      const rad = i % 2 === 0 ? r * 1.15 : r * 0.45;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.category === 'economy') {
    // Coin / Bank emblem
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350F';
    ctx.font = `bold ${Math.max(10, Math.round(r * 1.1))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₩', 0, 1);
  } else {
    // Support star
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.1 : r * 0.5;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Element indicator dot
  if (def.element !== 'physical') {
    ctx.fillStyle = ELEMENT_COLORS[def.element];
    ctx.beginPath();
    ctx.arc(pad * 0.65, -pad * 0.65, tileSize * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier badge
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-pad * 0.65, pad * 0.65, tileSize * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `bold ${Math.max(9, Math.round(tileSize * 0.2))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(trap.materialTier), -pad * 0.65, pad * 0.65);

  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  tileSize: number,
  timeSec: number
) {
  const cx = (enemy.x + 0.5) * tileSize;
  const cy = (enemy.y + 0.5) * tileSize;
  const r = tileSize * (enemy.isBoss ? (enemy.bossTier === 'final' ? 0.48 : 0.4) : 0.28);

  ctx.save();
  ctx.translate(cx, cy);

  // Status aura
  if (enemy.frostRemaining > 0) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (enemy.poisonRemaining > 0) {
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(Math.sin(timeSec * 6) * r * 0.6, -r * 0.8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (enemy.burnRemaining > 0) {
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(Math.cos(timeSec * 8) * r * 0.6, -r * 0.8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body by style
  const bodyColors: Record<EnemySnapshot['style'], string> = {
    skeleton: '#E2E8F0',
    zombie: '#65A30D',
    ghoul: '#BE123C',
    witch: '#9333EA',
    pumpkin: '#EA580C',
    knight: '#64748B',
    warlock: '#5B21B6',
    boss_mid: '#F97316',
    boss_major: '#0284C7',
    boss_final: '#EC4899',
  };

  ctx.fillStyle = bodyColors[enemy.style] || '#CBD5E1';
  ctx.strokeStyle = enemy.isBoss ? '#FACC15' : '#0F172A';
  ctx.lineWidth = enemy.isBoss ? 2.5 : 1.5;

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Witch hat for witch / warlock / final boss
  if (
    enemy.style === 'witch' ||
    enemy.style === 'warlock' ||
    enemy.style === 'boss_final' ||
    enemy.style === 'boss_major'
  ) {
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, -r * 0.35);
    ctx.lineTo(r * 0.9, -r * 0.35);
    ctx.lineTo(0, -r * 1.45);
    ctx.closePath();
    ctx.fill();
  }

  // Eyes
  ctx.fillStyle = enemy.isBoss ? '#FEF08A' : '#EF4444';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.1, r * 0.15, 0, Math.PI * 2);
  ctx.arc(r * 0.3, -r * 0.1, r * 0.15, 0, Math.PI * 2);
  ctx.fill();

  // HP Bar
  const hpW = tileSize * (enemy.isBoss ? 1.15 : 0.72);
  const hpH = enemy.isBoss ? 6 : 4;
  const hpY = -r - (enemy.isBoss ? 14 : 9);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-hpW / 2, hpY, hpW, hpH);
  ctx.fillStyle = enemy.isBoss ? '#F43F5E' : '#22C55E';
  ctx.fillRect(-hpW / 2, hpY, hpW * Math.max(0, enemy.hp / enemy.maxHp), hpH);

  ctx.restore();
}
