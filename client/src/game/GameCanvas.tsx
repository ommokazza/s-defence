import React, { useEffect, useRef, useState } from 'react';
import { GameSnapshot } from '@s-defence/shared';
import { renderGame } from './renderer';

interface GameCanvasProps {
  snapshot: GameSnapshot;
  selectedTrapDefId: string | null;
  selectedPlacedId: string | null;
  towerSelected: boolean;
  myPlayerId: string;
  onTileClick: (gx: number, gy: number) => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  snapshot,
  selectedTrapDefId,
  selectedPlacedId,
  towerSelected,
  myPlayerId,
  onTileClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverTile, setHoverTile] = useState<{ gx: number; gy: number } | null>(null);
  const latestProps = useRef({
    snapshot,
    selectedTrapDefId,
    selectedPlacedId,
    towerSelected,
    hoverTile,
    myPlayerId,
  });

  latestProps.current = {
    snapshot,
    selectedTrapDefId,
    selectedPlacedId,
    towerSelected,
    hoverTile,
    myPlayerId,
  };

  useEffect(() => {
    let rafId = 0;
    const renderLoop = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.floor(rect.width * dpr);
        const targetH = Math.floor(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderGame(ctx, rect.width, rect.height, {
            ...latestProps.current,
            timeSec: now / 1000,
          });
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const eventToGrid = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const stage = snapshot.stage;
    const tileSize = Math.min(rect.width / stage.cols, rect.height / stage.rows);
    const offsetX = (rect.width - tileSize * stage.cols) / 2;
    const offsetY = (rect.height - tileSize * stage.rows) / 2;
    const gx = Math.floor((e.clientX - rect.left - offsetX) / tileSize);
    const gy = Math.floor((e.clientY - rect.top - offsetY) / tileSize);
    if (gx < 0 || gx >= stage.cols || gy < 0 || gy >= stage.rows) return null;
    return { gx, gy };
  };

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full cursor-crosshair rounded-xl border border-slate-800 bg-slate-950 shadow-2xl"
      onMouseMove={(e) => setHoverTile(eventToGrid(e))}
      onMouseLeave={() => setHoverTile(null)}
      onClick={(e) => {
        const g = eventToGrid(e);
        if (g) onTileClick(g.gx, g.gy);
      }}
    />
  );
};
