import {
  buildPathTileSet,
  DamageElement,
  EffectSnapshot,
  EnemySnapshot,
  GameSnapshot,
  GRADE_META,
  MATERIALS,
  MaterialTier,
  PlacedTrapSnapshot,
  ProjectileSnapshot,
  TRAP_MAP,
  TrapDefinition,
} from '@s-defence/shared';

const ELEMENT_COLORS: Record<DamageElement, string> = {
  physical: '#F8FAFC',
  poison: '#4ADE80',
  frost: '#38BDF8',
  fire: '#FB923C',
  electric: '#FACC15',
};

const ELEMENT_GLOW: Record<DamageElement, string> = {
  physical: '#E2E8F0',
  poison: '#22C55E',
  frost: '#0EA5E9',
  fire: '#F97316',
  electric: '#EAB308',
};

// Client-side fire pulse tracker (smooth recoil animation without extra server traffic)
const trapFirePulse = new Map<string, { lastFireAt: number; triggerTimeSec: number }>();

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export interface RenderOptions {
  snapshot: GameSnapshot;
  selectedTrapDefId: string | null;
  selectedPlacedId: string | null;
  towerSelected: boolean;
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
  const { snapshot, selectedTrapDefId, selectedPlacedId, towerSelected, hoverTile, timeSec } = opts;
  const stage = snapshot.stage;
  const tileSize = Math.min(width / stage.cols, height / stage.rows);
  const offsetX = (width - tileSize * stage.cols) / 2;
  const offsetY = (height - tileSize * stage.rows) / 2;
  const pathSet = buildPathTileSet(stage.waypoints);

  const theme = stage.theme ?? {
    bg: '#0B1120',
    groundA: '#141D2E',
    groundB: '#172236',
    pathFill: '#2B3445',
    pathStroke: '#3E4C63',
  };

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = theme.bg;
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
        ctx.fillStyle = theme.pathFill;
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.strokeStyle = theme.pathStroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1, py + 1, tileSize - 2, tileSize - 2);
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? theme.groundA : theme.groundB;
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, tileSize, tileSize);
      }
    }
  }

  // Path centerline guide
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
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
  if (towerSelected) {
    ctx.beginPath();
    ctx.arc(
      (tower.x + 0.5) * tileSize,
      (tower.y + 0.5) * tileSize,
      snapshot.towerStats.range * tileSize,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  drawAllyTower(
    ctx,
    (tower.x + 0.5) * tileSize,
    (tower.y + 0.5) * tileSize,
    tileSize,
    snapshot.towerHp,
    snapshot.towerMaxHp,
    towerSelected,
    timeSec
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

  // 6. Projectiles (with comet trails & distinct elemental heads)
  for (const proj of snapshot.projectiles) {
    drawProjectile(ctx, proj, tileSize, timeSec);
  }

  // 7. Combat Effects
  for (const fx of snapshot.effects) {
    drawEffect(ctx, fx, tileSize);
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
  grad.addColorStop(0, '#E9D5FF');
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
  towerHp: number,
  towerMaxHp: number,
  isSelected: boolean,
  timeSec: number
) {
  const s = tileSize * 0.42;
  const hpRatio = towerMaxHp > 0 ? Math.max(0, Math.min(1, towerHp / towerMaxHp)) : 0;
  ctx.save();

  // Base fortress
  ctx.fillStyle = '#1E3A8A';
  ctx.strokeStyle = isSelected ? '#FACC15' : '#93C5FD';
  ctx.lineWidth = isSelected ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - s, cy - s, s * 2, s * 2, 7);
  ctx.fill();
  ctx.stroke();

  // Inner battlements
  ctx.fillStyle = '#3B82F6';
  ctx.fillRect(cx - s * 0.65, cy - s * 0.65, s * 1.3, s * 1.3);

  // Glowing arcane turret crystal in center
  const pulse = 0.88 + Math.sin(timeSec * 4) * 0.12;
  ctx.fillStyle = '#7DD3FC';
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.34 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // HP bar above tower
  const bw = Math.max(tileSize * 1.1, 52);
  const bh = 7;
  const barY = cy - s - 12;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(cx - bw / 2, barY, bw, bh);
  ctx.fillStyle = hpRatio > 0.5 ? '#22C55E' : hpRatio > 0.25 ? '#F59E0B' : '#EF4444';
  ctx.fillRect(cx - bw / 2, barY, bw * hpRatio, bh);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - bw / 2, barY, bw, bh);

  // Remaining HP text above bar
  ctx.font = `bold ${Math.max(10, Math.round(tileSize * 0.22))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${towerHp}/${towerMaxHp}`, cx + 1, barY - 1);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(`${towerHp}/${towerMaxHp}`, cx, barY - 2);
  ctx.restore();
}

function getMaterialColors(tier: MaterialTier, timeSec: number) {
  if (tier === 7) {
    const hue = (timeSec * 100) % 360;
    return {
      fill: `hsl(${hue}, 80%, 52%)`,
      accent: `hsl(${(hue + 90) % 360}, 95%, 78%)`,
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
  const gradeColor = GRADE_META[def.grade].color;

  // Track fire pulse recoil
  let pulseScale = 1;
  let fireFlash = 0;
  const prev = trapFirePulse.get(trap.id);
  if (!prev) {
    trapFirePulse.set(trap.id, { lastFireAt: trap.lastFireAt, triggerTimeSec: -10 });
  } else if (trap.lastFireAt > prev.lastFireAt) {
    prev.lastFireAt = trap.lastFireAt;
    prev.triggerTimeSec = timeSec;
  }
  const entry = trapFirePulse.get(trap.id);
  if (entry) {
    const since = timeSec - entry.triggerTimeSec;
    if (since >= 0 && since < 0.22) {
      const k = 1 - since / 0.22;
      pulseScale = 1 + 0.16 * k;
      fireFlash = k;
    }
  }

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

  // Subtle fire muzzle glow
  if (fireFlash > 0) {
    ctx.save();
    ctx.globalAlpha = fireFlash * 0.45;
    ctx.fillStyle = ELEMENT_COLORS[def.element];
    ctx.beginPath();
    ctx.arc(0, 0, tileSize * (0.44 + (1 - fireFlash) * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.scale(pulseScale, pulseScale);

  // High-tier grade aura ring + Awakened/Evolved aura
  const isAwakened = Boolean(trap.progress?.awakened);
  const isEvolved = Boolean(trap.progress?.evolved);
  if (
    def.grade === 'mythic' ||
    def.grade === 'ancient' ||
    def.grade === 'transcendent' ||
    def.grade === 'demon' ||
    def.grade === 'angel' ||
    def.grade === 'god' ||
    isAwakened ||
    isEvolved
  ) {
    ctx.save();
    ctx.rotate(timeSec * (def.grade === 'god' || isEvolved ? 2.1 : 1.3));
    ctx.strokeStyle = isEvolved ? '#FDE047' : isAwakened ? '#F472B6' : gradeColor;
    ctx.globalAlpha = isEvolved ? 0.85 : 0.65;
    ctx.lineWidth = isEvolved || def.grade === 'god' ? 2.5 : 1.7;
    ctx.setLineDash(isAwakened || def.grade === 'god' ? [6, 3] : [4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, tileSize * (isEvolved ? 0.48 : 0.44), 0, Math.PI * 2);
    ctx.stroke();
    if (isAwakened) {
      ctx.rotate(-timeSec * 3.1);
      ctx.fillStyle = ELEMENT_COLORS[def.element];
      for (let i = 0; i < (isEvolved ? 4 : 2); i++) {
        const a = (i * Math.PI * 2) / (isEvolved ? 4 : 2);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * tileSize * 0.46, Math.sin(a) * tileSize * 0.46, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Pedestal base
  const pad = tileSize * 0.37;
  ctx.fillStyle = fill;
  ctx.strokeStyle = isSelected ? '#FACC15' : trap.ownerIndex === 0 ? gradeColor : '#FB7185';
  const isHighGrade =
    def.grade === 'legendary' ||
    def.grade === 'mythic' ||
    def.grade === 'ancient' ||
    def.grade === 'transcendent' ||
    def.grade === 'demon' ||
    def.grade === 'angel' ||
    def.grade === 'god';
  ctx.lineWidth = isSelected ? 3 : isHighGrade ? 2.6 : 2;
  if (isHighGrade || def.grade === 'epic' || isAwakened) {
    ctx.shadowColor = isEvolved ? '#FDE047' : isAwakened ? '#F472B6' : gradeColor;
    ctx.shadowBlur =
      def.grade === 'god' || isEvolved
        ? 18
        : def.grade === 'angel' || def.grade === 'demon' || def.grade === 'transcendent'
        ? 15
        : def.grade === 'ancient' || def.grade === 'mythic'
        ? 12
        : def.grade === 'legendary'
        ? 9
        : 6;
  }
  ctx.beginPath();
  if (def.placement === 'path') {
    ctx.roundRect(-pad, -pad, pad * 2, pad * 2, 5);
  } else {
    ctx.arc(0, 0, pad, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner material sheen for Silver(4)+
  if (trap.materialTier >= 4) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = trap.materialTier >= 6 ? 2 : 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, pad * 0.74, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Unique unit texture/sprite by shape
  const r = tileSize * 0.24;
  drawTrapShape(ctx, def.shape, r, fill, accent, def.element, timeSec);

  ctx.restore();

  // Element indicator gem (top-right)
  if (def.element !== 'physical') {
    ctx.fillStyle = ELEMENT_COLORS[def.element];
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pad * 0.68, -pad * 0.68, tileSize * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tier badge (top-left)
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-pad * 0.68, -pad * 0.68, tileSize * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `bold ${Math.max(8, Math.round(tileSize * 0.18))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(trap.materialTier), -pad * 0.68, -pad * 0.68 + 0.5);

  // Stylized grade-colored unit name plate at bottom of tile (hidden on tiny mobile tiles unless selected)
  if (tileSize >= 28 || isSelected) {
    const labelName = trap.displayName || def.name;
    const fontSize = Math.max(8, Math.min(11, Math.round(tileSize * 0.175)));
    ctx.font = `700 ${fontSize}px sans-serif`;
    const shortName = labelName.length > 6 ? `${labelName.slice(0, 6)}..` : labelName;
    const textW = ctx.measureText(shortName).width;
    const pillW = Math.min(tileSize * 1.08, textW + 8);
    const pillH = fontSize + 4;
    const pillY = pad * 0.62;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = isEvolved ? '#FDE047' : gradeColor;
    ctx.lineWidth = def.grade === 'god' || isEvolved ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, pillY, pillW, pillH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isEvolved ? '#FEF08A' : gradeColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortName, 0, pillY + pillH / 2 + 0.5);
  }

  ctx.restore();
}

function drawTrapShape(
  ctx: CanvasRenderingContext2D,
  shape: TrapDefinition['shape'],
  r: number,
  _fill: string,
  accent: string,
  element: DamageElement,
  timeSec: number
) {
  ctx.save();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.3;

  switch (shape) {
    case 'crossbow': {
      // Bow limbs
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.85, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
      // String
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.3);
      ctx.lineTo(0, r * 0.35);
      ctx.lineTo(r * 0.75, -r * 0.3);
      ctx.stroke();
      // Arrow bolt
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.75);
      ctx.lineTo(0, -r * 0.95);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.28, -r * 0.65);
      ctx.lineTo(-r * 0.28, -r * 0.65);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'brazier': {
      // Iron bowl
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 0.75, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Flickering flame
      const f = Math.sin(timeSec * 10) * r * 0.1;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.2);
      ctx.quadraticCurveTo(-r * 0.3, -r * 0.7, f, -r * 1.05);
      ctx.quadraticCurveTo(r * 0.35, -r * 0.6, r * 0.55, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, r * 0.2);
      ctx.quadraticCurveTo(0, -r * 0.45, f * 0.5, -r * 0.6);
      ctx.quadraticCurveTo(r * 0.2, -r * 0.3, r * 0.25, r * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'frost_spire': {
      // Hexagonal crystal
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.55, -r * 0.2);
      ctx.lineTo(r * 0.35, r * 0.85);
      ctx.lineTo(-r * 0.35, r * 0.85);
      ctx.lineTo(-r * 0.55, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner gleam
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(r * 0.2, 0);
      ctx.lineTo(0, r * 0.55);
      ctx.lineTo(-r * 0.2, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'poison_sprayer': {
      // Tank body
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.roundRect(-r * 0.55, -r * 0.3, r * 1.1, r * 1.05, 4);
      ctx.fill();
      ctx.stroke();
      // Glowing green liquid
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(-r * 0.35, 0, r * 0.7, r * 0.55);
      // Nozzle top
      ctx.fillStyle = accent;
      ctx.fillRect(-r * 0.2, -r * 0.9, r * 0.4, r * 0.6);
      ctx.fillRect(-r * 0.5, -r * 0.95, r * 1.0, r * 0.22);
      break;
    }
    case 'soul_cannon': {
      // Heavy barrel
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-r * 0.45, -r * 1.05, r * 0.9, r * 1.45, 3);
      ctx.fill();
      ctx.stroke();
      // Glowing soul core
      ctx.fillStyle = '#A78BFA';
      ctx.shadowColor = '#C084FC';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(0, r * 0.35, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      break;
    }
    case 'hell_obelisk': {
      // Tall obsidian pillar
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(r * 0.55, r * 0.9);
      ctx.lineTo(-r * 0.55, r * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Pulsing hellfire rune
      const glow = 0.65 + Math.sin(timeSec * 7) * 0.35;
      ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.25, r * 0.15);
      ctx.lineTo(0, r * 0.55);
      ctx.lineTo(-r * 0.25, r * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'spikes': {
      const pts = [
        [-r * 0.45, -r * 0.45],
        [r * 0.45, -r * 0.45],
        [-r * 0.45, r * 0.45],
        [r * 0.45, r * 0.45],
      ];
      ctx.fillStyle = accent;
      for (const [sx, sy] of pts) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 0.38);
        ctx.lineTo(sx + r * 0.28, sy + r * 0.24);
        ctx.lineTo(sx - r * 0.28, sy + r * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'sawblade': {
      ctx.rotate(timeSec * 6);
      ctx.fillStyle = accent;
      ctx.beginPath();
      const teeth = 8;
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.6;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bear_trap': {
      // Toothed jaws
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
      // Center frost pressure plate
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
    case 'poison_swamp': {
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 0.95, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bubbles
      ctx.fillStyle = '#86EFAC';
      const b1 = ((timeSec * 1.4) % 1) * r * 0.5;
      const b2 = (((timeSec * 1.4) + 0.5) % 1) * r * 0.5;
      ctx.beginPath();
      ctx.arc(-r * 0.35, r * 0.1 - b1, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.3, r * 0.2 - b2, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lava_plate': {
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, 3);
      ctx.fill();
      // Glowing magma cracks
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.4);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.65, -r * 0.5);
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.25, r * 0.7);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.55, r * 0.55);
      ctx.stroke();
      break;
    }
    case 'iron_blade': {
      // Crossed twin swords
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.rotate(dir * 0.65);
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.15);
        ctx.lineTo(r * 0.2, r * 0.4);
        ctx.lineTo(-r * 0.2, r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-r * 0.38, r * 0.35, r * 0.76, r * 0.18);
        ctx.fillRect(-r * 0.1, r * 0.53, r * 0.2, r * 0.35);
        ctx.restore();
      }
      break;
    }
    case 'frost_greatsword': {
      ctx.rotate(-0.55);
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.25);
      ctx.lineTo(r * 0.36, -r * 0.7);
      ctx.lineTo(r * 0.26, r * 0.45);
      ctx.lineTo(-r * 0.26, r * 0.45);
      ctx.lineTo(-r * 0.36, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Guard
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(-r * 0.55, r * 0.4, r * 1.1, r * 0.22);
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-r * 0.12, r * 0.62, r * 0.24, r * 0.38);
      break;
    }
    case 'flame_katana': {
      ctx.rotate(-0.6);
      // Curved flame blade
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.quadraticCurveTo(r * 0.35, -r * 0.3, -r * 0.1, -r * 1.18);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Hilt
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(-r * 0.32, r * 0.45, r * 0.64, r * 0.16);
      ctx.fillRect(-r * 0.1, r * 0.61, r * 0.2, r * 0.38);
      break;
    }
    case 'abyss_scythe': {
      // Staff
      ctx.strokeStyle = '#581C87';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.95);
      ctx.lineTo(r * 0.35, -r * 0.85);
      ctx.stroke();
      // Crescent reaper blade
      ctx.fillStyle = '#4ADE80';
      ctx.shadowColor = '#22C55E';
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.moveTo(r * 0.35, -r * 0.85);
      ctx.quadraticCurveTo(-r * 0.85, -r * 0.95, -r * 0.95, r * 0.1);
      ctx.quadraticCurveTo(-r * 0.45, -r * 0.45, r * 0.25, -r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      break;
    }
    case 'farm': {
      // Golden wheat + scarecrow hat
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.6);
      ctx.lineTo(-r * 0.4, -r * 0.1);
      ctx.lineTo(0, r * 0.6);
      ctx.lineTo(r * 0.4, -r * 0.1);
      ctx.lineTo(r * 0.75, r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hat
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.2);
      ctx.lineTo(r * 0.7, -r * 0.2);
      ctx.lineTo(0, -r * 1.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'ranch': {
      // Soul sheep cloud
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(-r * 0.3, 0, r * 0.42, 0, Math.PI * 2);
      ctx.arc(r * 0.3, 0, r * 0.42, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.28, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.font = `bold ${Math.max(8, Math.round(r * 0.9))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G', 0, 1);
      break;
    }
    case 'bank': {
      // Roof
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.25);
      ctx.lineTo(0, -r * 1.0);
      ctx.lineTo(r * 0.9, -r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Columns
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-r * 0.65, -r * 0.25, r * 0.28, r * 0.9);
      ctx.fillRect(-r * 0.14, -r * 0.25, r * 0.28, r * 0.9);
      ctx.fillRect(r * 0.37, -r * 0.25, r * 0.28, r * 0.9);
      ctx.fillStyle = '#CA8A04';
      ctx.fillRect(-r * 0.85, r * 0.65, r * 1.7, r * 0.24);
      break;
    }
    case 'war_drum': {
      // Drum cylinder
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.45, r * 1.44, r * 1.05, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.45, r * 0.72, r * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Drumsticks
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.95);
      ctx.lineTo(r * 0.2, -r * 0.4);
      ctx.moveTo(r * 0.75, -r * 0.95);
      ctx.lineTo(-r * 0.2, -r * 0.4);
      ctx.stroke();
      break;
    }
    case 'anvil': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.35);
      ctx.lineTo(r * 0.75, -r * 0.35);
      ctx.lineTo(r * 0.5, r * 0.15);
      ctx.lineTo(r * 0.7, r * 0.7);
      ctx.lineTo(-r * 0.65, r * 0.7);
      ctx.lineTo(-r * 0.45, r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'abundance_altar': {
      // Golden chalice
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -r * 0.3, r * 0.58, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-r * 0.14, r * 0.2, r * 0.28, r * 0.45);
      ctx.fillRect(-r * 0.5, r * 0.62, r * 1.0, r * 0.22);
      break;
    }
    case 'lighthouse': {
      // Rotating light beam
      ctx.save();
      ctx.rotate(timeSec * 2.2);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 1.4, -r * 0.95);
      ctx.lineTo(r * 1.4, -r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Tower
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.65);
      ctx.lineTo(r * 0.28, -r * 0.65);
      ctx.lineTo(r * 0.5, r * 0.8);
      ctx.lineTo(-r * 0.5, r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -r * 0.72, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'hunter_bow':
    case 'longbow_post': {
      ctx.strokeStyle = shape === 'longbow_post' ? '#818CF8' : '#4ADE80';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 0.95, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.stroke();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.lineTo(0, -r * 1.05);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(r * 0.25, -r * 0.75);
      ctx.lineTo(-r * 0.25, -r * 0.75);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'meteor_altar':
    case 'ancient_cannon': {
      ctx.fillStyle = shape === 'ancient_cannon' ? '#78350F' : '#7F1D1D';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shape === 'ancient_cannon' ? '#FB923C' : '#F43F5E';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = shape === 'ancient_cannon' ? '#FDBA74' : '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'starlight_prism': {
      ctx.rotate(timeSec * 1.5);
      ctx.fillStyle = '#2DD4BF';
      ctx.shadowColor = '#2DD4BF';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.48;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      break;
    }
    case 'barbed_wire': {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -r * 0.55);
      ctx.lineTo(r * 0.85, r * 0.55);
      ctx.moveTo(-r * 0.85, r * 0.55);
      ctx.lineTo(r * 0.85, -r * 0.55);
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'abyss_maw':
    case 'ancient_mine': {
      ctx.fillStyle = shape === 'ancient_mine' ? '#9A3412' : '#4C1D95';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shape === 'ancient_mine' ? '#FDBA74' : '#4ADE80';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'twin_dagger':
    case 'celestial_blade': {
      const col = shape === 'celestial_blade' ? '#2DD4BF' : '#4ADE80';
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.rotate(dir * 0.45);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.15);
        ctx.lineTo(r * 0.24, r * 0.45);
        ctx.lineTo(-r * 0.24, r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'rail_ballista':
    case 'void_sniper': {
      const col = shape === 'void_sniper' ? '#2DD4BF' : '#A78BFA';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, 0);
      ctx.lineTo(r * 0.8, 0);
      ctx.moveTo(0, r * 0.85);
      ctx.lineTo(0, -r * 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'spark_coil':
    case 'storm_pylon':
    case 'thunder_emperor':
    case 'ancient_arc':
    case 'demon_volt_spire':
    case 'zeus_throne': {
      const col =
        shape === 'zeus_throne'
          ? '#FDE047'
          : shape === 'demon_volt_spire'
          ? '#EF4444'
          : shape === 'ancient_arc'
          ? '#FB923C'
          : shape === 'thunder_emperor'
          ? '#FACC15'
          : shape === 'storm_pylon'
          ? '#38BDF8'
          : '#22D3EE';
      ctx.strokeStyle = col;
      ctx.lineWidth = shape === 'zeus_throne' ? 3 : 2.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 1.1);
      ctx.lineTo(-r * 0.4, -r * 0.05);
      ctx.lineTo(r * 0.2, -r * 0.05);
      ctx.lineTo(-r * 0.2, r * 1.05);
      ctx.stroke();
      break;
    }
    case 'volt_turret':
    case 'cherub_prism':
    case 'inferno_archfiend':
    case 'solaris_deity': {
      const col =
        shape === 'solaris_deity'
          ? '#FDE047'
          : shape === 'inferno_archfiend'
          ? '#EF4444'
          : shape === 'cherub_prism'
          ? '#BAE6FD'
          : '#FACC15';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shock_pad':
    case 'hellgate_maw': {
      ctx.fillStyle = shape === 'hellgate_maw' ? '#991B1B' : '#CA8A04';
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, 4);
      ctx.fill();
      ctx.strokeStyle = shape === 'hellgate_maw' ? '#FCA5A5' : '#FEF08A';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    case 'plasma_katana':
    case 'abyss_executioner':
    case 'archangel_blade': {
      ctx.rotate(-0.55);
      ctx.strokeStyle =
        shape === 'archangel_blade'
          ? '#FEF08A'
          : shape === 'abyss_executioner'
          ? '#EF4444'
          : '#FACC15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.8);
      ctx.lineTo(0, -r * 1.2);
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-r * 0.45, r * 0.35, r * 0.9, r * 0.18);
      break;
    }
    case 'seraph_sniper': {
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.lineTo(0, -r * 1.15);
      ctx.stroke();
      break;
    }
    case 'kronos_sanctum': {
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 0.6);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.45, 0);
      ctx.stroke();
      break;
    }
    case 'pantheon_vault': {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.roundRect(-r * 0.8, -r * 0.7, r * 1.6, r * 1.4, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = `900 ${Math.max(10, Math.round(r))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('₩', 0, 1);
      break;
    }
    case 'heavenly_choir': {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1);
      ctx.lineTo(r * 0.85, r * 0.5);
      ctx.lineTo(-r * 0.85, r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cursed_totem':
    case 'plague_censer':
    case 'eclipse_monolith': {
      const col =
        shape === 'eclipse_monolith'
          ? '#FB7185'
          : shape === 'plague_censer'
          ? '#C084FC'
          : '#4ADE80';
      ctx.fillStyle = '#1E1B4B';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'herb_garden':
    case 'royal_mint':
    case 'philosopher_vault':
    case 'ancient_treasury': {
      const col =
        shape === 'ancient_treasury'
          ? '#FB923C'
          : shape === 'philosopher_vault'
          ? '#FB7185'
          : shape === 'royal_mint'
          ? '#FACC15'
          : '#4ADE80';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.62, r * 1.44, r * 1.24, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = `900 ${Math.max(9, Math.round(r * 0.95))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G', 0, 1);
      break;
    }
    case 'scout_banner':
    case 'divine_sanctuary': {
      const col = shape === 'divine_sanctuary' ? '#FB7185' : '#4ADE80';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1);
      ctx.lineTo(r * 0.75, 0);
      ctx.lineTo(0, r * 0.95);
      ctx.lineTo(-r * 0.75, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = ELEMENT_COLORS[element];
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileSnapshot,
  tileSize: number,
  timeSec: number
) {
  const x = (proj.fromX + (proj.toX - proj.fromX) * proj.progress + 0.5) * tileSize;
  const y = (proj.fromY + (proj.toY - proj.fromY) * proj.progress + 0.5) * tileSize;
  const trailProg = Math.max(0, proj.progress - 0.22);
  const tx = (proj.fromX + (proj.toX - proj.fromX) * trailProg + 0.5) * tileSize;
  const ty = (proj.fromY + (proj.toY - proj.fromY) * trailProg + 0.5) * tileSize;

  const isTower = proj.sourceKind === 'tower';
  const color = isTower ? '#38BDF8' : ELEMENT_COLORS[proj.element];
  const glow = isTower ? '#0EA5E9' : ELEMENT_GLOW[proj.element];

  ctx.save();

  // Comet trail
  const grad = ctx.createLinearGradient(tx, ty, x, y);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, color);
  ctx.strokeStyle = grad;
  ctx.lineWidth = isTower ? tileSize * 0.14 : proj.isAoe ? tileSize * 0.16 : tileSize * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(x, y);
  ctx.stroke();

  // Projectile head
  ctx.translate(x, y);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 12;

  if (isTower) {
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, tileSize * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.element === 'frost') {
    ctx.rotate(timeSec * 8);
    ctx.fillStyle = '#BAE6FD';
    const r = tileSize * 0.14;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rad = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  } else if (proj.element === 'fire') {
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 0, tileSize * (proj.isAoe ? 0.17 : 0.13), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, tileSize * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.element === 'physical' && !proj.isAoe) {
    const ang = Math.atan2(proj.toY - proj.fromY, proj.toX - proj.fromX);
    ctx.rotate(ang);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(tileSize * 0.18, 0);
    ctx.lineTo(-tileSize * 0.12, -tileSize * 0.07);
    ctx.lineTo(-tileSize * 0.08, 0);
    ctx.lineTo(-tileSize * 0.12, tileSize * 0.07);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, proj.isAoe ? tileSize * 0.15 : tileSize * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEffect(ctx: CanvasRenderingContext2D, fx: EffectSnapshot, tileSize: number) {
  const cx = (fx.x + 0.5) * tileSize;
  const cy = (fx.y + 0.5) * tileSize;
  const color = ELEMENT_COLORS[fx.element];
  const glow = ELEMENT_GLOW[fx.element];

  ctx.save();

  if (fx.kind === 'slash_arc') {
    const progress = Math.max(0, Math.min(1, 1 - fx.ttl / 0.32));
    const alpha = Math.max(0, 1 - progress);
    const aim = fx.angle ?? 0;
    const span = fx.arcSpan ?? 1.9;
    const startAng = aim - span / 2;
    const endAng = aim + span / 2;
    const rad = fx.radius * tileSize * (0.86 + progress * 0.16);

    ctx.translate(cx, cy);

    // Sweeping translucent fan fill
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rad, startAng, endAng);
    ctx.closePath();
    ctx.fill();

    // Glowing outer crescent arc
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = Math.max(5, tileSize * 0.22 * (1 - progress * 0.4));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.92, startAng, endAng);
    ctx.stroke();

    // Bright white inner razor core
    ctx.strokeStyle = '#FFFFFF';
    ctx.shadowBlur = 6;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(2, tileSize * 0.08 * (1 - progress * 0.5));
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.94, startAng + span * 0.08, endAng - span * 0.08);
    ctx.stroke();

    // Directional sparks flying out of the slash arc
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FEF9C3';
    for (let i = 0; i < 6; i++) {
      const frac = i / 5;
      const a = startAng + span * frac;
      const dist = rad * (0.75 + progress * 0.35 + (i % 2) * 0.08);
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, Math.max(1.8, tileSize * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.kind === 'aoe_ring') {
    const progress = Math.max(0, Math.min(1, 1 - fx.ttl / 0.4));
    const alpha = Math.max(0, 1 - progress);
    const rad = fx.radius * tileSize * (0.45 + progress * 0.65);

    // Radial flash fill
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Outer shockwave ring
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = Math.max(2.5, 4 * alpha);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    // Inner secondary ring
    ctx.strokeStyle = '#FFFFFF';
    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // 8 radial elemental burst particles
    const seed = hashString(fx.id) * Math.PI * 2;
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      const a = seed + (i * Math.PI) / 4;
      const d = rad * (0.55 + progress * 0.55);
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(2, tileSize * 0.055 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.kind === 'hit') {
    const progress = Math.max(0, Math.min(1, 1 - fx.ttl / 0.25));
    const alpha = Math.max(0, 1 - progress);
    const r = fx.radius * tileSize * (0.7 + progress * 0.8);

    ctx.translate(cx, cy);
    // 4-point star impact flash
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.28;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();

    // Radial sparks
    const seed = hashString(fx.id) * Math.PI;
    ctx.fillStyle = color;
    ctx.shadowBlur = 0;
    for (let i = 0; i < 5; i++) {
      const a = seed + (i * Math.PI * 2) / 5;
      const d = r * (0.6 + progress * 0.9);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(1.5, tileSize * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.kind === 'gold_pop' && fx.text) {
    ctx.font = `bold ${Math.max(11, Math.round(tileSize * 0.28))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.shadowColor = '#0F172A';
    ctx.shadowBlur = 4;
    ctx.globalAlpha = Math.min(1, fx.ttl * 1.5);
    ctx.fillText(fx.text, cx, cy - (0.8 - fx.ttl) * tileSize * 0.55);
  } else if (fx.kind === 'boss_spawn') {
    const progress = Math.max(0, Math.min(1, 1 - fx.ttl / 1.2));
    const alpha = Math.max(0, 1 - progress);
    ctx.strokeStyle = '#EC4899';
    ctx.shadowColor = '#F472B6';
    ctx.shadowBlur = 16;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, fx.radius * tileSize * (0.5 + progress * 1.1), 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, fx.radius * tileSize * (0.3 + progress * 0.75), 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'chain_lightning' && fx.toX !== undefined && fx.toY !== undefined) {
    const tx = (fx.toX + 0.5) * tileSize;
    const ty = (fx.toY + 0.5) * tileSize;
    const alpha = Math.max(0, Math.min(1, fx.ttl / 0.28));
    const mx = (cx + tx) / 2 + (hashString(fx.id) - 0.5) * tileSize * 0.35;
    const my = (cy + ty) / 2 + (hashString(fx.id + 'y') - 0.5) * tileSize * 0.35;
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(2.5, tileSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(mx, my);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (fx.kind === 'synergy_pop' && fx.text) {
    ctx.font = `900 ${Math.max(10, Math.round(tileSize * 0.24))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.shadowColor = '#0F172A';
    ctx.shadowBlur = 5;
    ctx.globalAlpha = Math.min(1, fx.ttl * 1.8);
    ctx.fillText(fx.text, cx, cy - (0.65 - fx.ttl) * tileSize * 0.65);
  } else if (fx.kind === 'skill_cast' || fx.kind === 'ultimate_cast') {
    const isUlt = fx.kind === 'ultimate_cast';
    const maxTtl = isUlt ? 0.9 : 0.6;
    const progress = Math.max(0, Math.min(1, 1 - fx.ttl / maxTtl));
    const alpha = Math.max(0, 1 - progress);
    const rad = fx.radius * tileSize * (0.5 + progress * 0.6);

    ctx.strokeStyle = isUlt ? '#FDE047' : fx.awakened ? '#F472B6' : color;
    ctx.shadowColor = isUlt ? '#F59E0B' : glow;
    ctx.shadowBlur = isUlt ? 22 : 14;
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = isUlt ? 4.5 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isUlt ? '#FDE047' : color;
    ctx.globalAlpha = alpha * (isUlt ? 0.22 : 0.14);
    ctx.fill();

    if (fx.text) {
      ctx.shadowBlur = 4;
      ctx.globalAlpha = Math.min(1, alpha * 1.4);
      ctx.font = `900 ${Math.max(10, Math.round(tileSize * (isUlt ? 0.3 : 0.23)))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isUlt ? '#FEF08A' : '#FFFFFF';
      ctx.fillText(fx.text, cx, cy - tileSize * 0.4 - progress * tileSize * 0.45);
    }
  } else if (fx.kind === 'tower_hit') {
    const progress = Math.max(0, Math.min(1, 1 - fx.ttl / 0.35));
    const alpha = Math.max(0, 1 - progress);
    ctx.strokeStyle = '#F43F5E';
    ctx.shadowColor = '#FB7185';
    ctx.shadowBlur = 12;
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, fx.radius * tileSize * (0.7 + progress * 0.6), 0, Math.PI * 2);
    ctx.stroke();
    if (fx.text) {
      ctx.shadowBlur = 0;
      ctx.font = `900 ${Math.max(12, Math.round(tileSize * 0.28))}px sans-serif`;
      ctx.textAlign = 'center';
      const ty = cy - tileSize * 0.55 - progress * tileSize * 0.5;
      ctx.fillStyle = '#0F172A';
      ctx.fillText(fx.text, cx + 1, ty + 1);
      ctx.fillStyle = '#FDA4AF';
      ctx.fillText(fx.text, cx, ty);
    }
  }

  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: EnemySnapshot,
  tileSize: number,
  timeSec: number
) {
  const lunge = enemy.isAttackingTower ? Math.sin(timeSec * 12) * tileSize * 0.06 : 0;
  const cx = (enemy.x + 0.5) * tileSize + lunge;
  const cy = (enemy.y + 0.5) * tileSize;
  const r = tileSize * (enemy.isBoss ? (enemy.bossTier === 'final' ? 0.48 : 0.4) : 0.28);

  ctx.save();
  ctx.translate(cx, cy);

  // Status auras
  if (enemy.vulnRemaining > 0) {
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 2]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (enemy.meleeSlowRemaining > 0) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (enemy.frostRemaining > 0) {
    ctx.strokeStyle = '#38BDF8';
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  if (enemy.poisonRemaining > 0) {
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(Math.sin(timeSec * 6) * r * 0.6, -r * 0.85, 3.2, 0, Math.PI * 2);
    ctx.arc(Math.cos(timeSec * 5) * r * 0.5, -r * 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (enemy.burnRemaining > 0) {
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(Math.cos(timeSec * 9) * r * 0.6, -r * 0.85, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.arc(Math.cos(timeSec * 9) * r * 0.6, -r * 0.85, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (enemy.shockRemaining > 0) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const j = Math.sin(timeSec * 30) * r * 0.25;
    ctx.moveTo(-r * 1.1, -r * 0.3 + j);
    ctx.lineTo(-r * 0.7, 0);
    ctx.lineTo(-r * 1.0, r * 0.3 - j);
    ctx.moveTo(r * 1.1, -r * 0.3 - j);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(r * 1.0, r * 0.3 + j);
    ctx.stroke();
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

  // Witch hat for witch / warlock / major & final boss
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

  // Trait indicator dots above HP bar (armored / shielded / regen)
  if (enemy.traits && enemy.traits.length > 0) {
    const dotColors: Record<string, string> = {
      armored: '#94A3B8',
      shielded: '#A855F7',
      regen: '#4ADE80',
      fast: '#FACC15',
    };
    const visibleTraits = enemy.traits.filter((t) => dotColors[t]);
    const startX = -((visibleTraits.length - 1) * 6) / 2;
    visibleTraits.forEach((tr, idx) => {
      ctx.fillStyle = dotColors[tr];
      ctx.beginPath();
      ctx.arc(startX + idx * 6, hpY - 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.restore();
}
