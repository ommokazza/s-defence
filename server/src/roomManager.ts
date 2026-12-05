import { WebSocket } from 'ws';
import { ClientWsMessage, GameSnapshot, ServerWsMessage } from '@s-defence/shared';
import { applyGameRewards, getPlayer } from './db.js';
import { GameEngine } from './gameEngine.js';

interface Room {
  code: string;
  engine: GameEngine;
  sockets: Map<string, WebSocket>;
  finalSummaryByPlayer: Map<string, GameSnapshot['resultSummary']>;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketToRoom = new Map<WebSocket, { roomCode: string; playerId: string }>();

  constructor() {
    setInterval(() => {
      for (const room of this.rooms.values()) {
        if (room.engine.status === 'playing') {
          room.engine.step(0.05);
          this.broadcastRoom(room);
        }
      }
    }, 50);
  }

  private generateCode(): string {
    const chars = '0123456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return this.rooms.has(code) ? this.generateCode() : code;
  }

  private send(ws: WebSocket, msg: ServerWsMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcastRoom(room: Room): void {
    for (const [playerId, ws] of room.sockets.entries()) {
      const summary = room.finalSummaryByPlayer.get(playerId);
      const snapshot = room.engine.getSnapshot(summary);
      this.send(ws, { type: 'snapshot', snapshot });
    }
  }

  public handleDisconnect(ws: WebSocket): void {
    const info = this.socketToRoom.get(ws);
    if (!info) return;
    this.socketToRoom.delete(ws);
    const room = this.rooms.get(info.roomCode);
    if (!room) return;
    room.sockets.delete(info.playerId);
    if (room.sockets.size === 0) {
      this.rooms.delete(info.roomCode);
    }
  }

  public handleMessage(ws: WebSocket, raw: string): void {
    let msg: ClientWsMessage;
    try {
      msg = JSON.parse(raw) as ClientWsMessage;
    } catch {
      this.send(ws, { type: 'error', message: '잘못된 요청 형식입니다.' });
      return;
    }

    try {
      if (msg.type === 'create_room') {
        const profile = getPlayer(msg.playerId);
        if (!profile) throw new Error('플레이어 프로필을 찾을 수 없습니다.');

        const code = this.generateCode();
        const room: Room = {
          code,
          engine: new GameEngine(
            code,
            msg.stageId,
            msg.mode,
            (finalSnap) => {
              this.onGameFinished(room, finalSnap);
            },
            msg.customStage
          ),
          sockets: new Map(),
          finalSummaryByPlayer: new Map(),
        };
        const state = room.engine.addPlayer(profile);
        room.sockets.set(profile.id, ws);
        this.rooms.set(code, room);
        this.socketToRoom.set(ws, { roomCode: code, playerId: profile.id });

        if (msg.mode === 'solo') {
          room.engine.startGame();
        }
        this.send(ws, {
          type: 'room_joined',
          roomCode: code,
          playerId: profile.id,
          playerIndex: state.playerIndex,
        });
        this.broadcastRoom(room);
        return;
      }

      if (msg.type === 'join_room') {
        const code = msg.roomCode.trim().toUpperCase();
        const room = this.rooms.get(code);
        if (!room) throw new Error('존재하지 않는 방 코드입니다.');
        const profile = getPlayer(msg.playerId);
        if (!profile) throw new Error('플레이어 프로필을 찾을 수 없습니다.');

        const state = room.engine.addPlayer(profile);
        room.sockets.set(profile.id, ws);
        this.socketToRoom.set(ws, { roomCode: code, playerId: profile.id });

        this.send(ws, {
          type: 'room_joined',
          roomCode: code,
          playerId: profile.id,
          playerIndex: state.playerIndex,
        });
        this.broadcastRoom(room);
        return;
      }

      const info = this.socketToRoom.get(ws);
      if (!info) throw new Error('방에 입장해 있지 않습니다.');
      const room = this.rooms.get(info.roomCode);
      if (!room) throw new Error('방을 찾을 수 없습니다.');

      switch (msg.type) {
        case 'start_game':
          room.engine.startGame();
          break;
        case 'place_trap':
          room.engine.placeTrap(msg.playerId, msg.trapId, msg.gx, msg.gy);
          break;
        case 'upgrade_trap':
          room.engine.upgradeTrap(msg.playerId, msg.placedId);
          break;
        case 'sell_trap':
          room.engine.sellTrap(msg.playerId, msg.placedId);
          break;
        case 'set_trap_target':
          room.engine.setTrapTargetMode(msg.playerId, msg.placedId, msg.targetMode);
          break;
        case 'call_next_wave':
          room.engine.callNextWave(msg.playerId);
          break;
        case 'expand_trap_limit':
          room.engine.expandTrapLimit(msg.playerId);
          break;
        case 'upgrade_tower':
          room.engine.upgradeTower(msg.playerId, msg.stat);
          break;
        case 'set_speed':
          room.engine.setSpeed(msg.speed);
          break;
      }

      this.broadcastRoom(room);
    } catch (err) {
      this.send(ws, { type: 'error', message: (err as Error).message });
    }
  }

  private onGameFinished(room: Room, finalSnap: GameSnapshot): void {
    const victory = finalSnap.status === 'victory';
    const wavesCleared = victory ? finalSnap.wave : Math.max(0, finalSnap.wave - 1);
    const isCustom = Boolean(room.engine.stage.isCustom);
    const rewardScale = isCustom ? 0.3 : 1.0;
    const diffBonus = 1 + Math.max(0, (room.engine.stage.difficulty ?? 1) - 1) * 0.12;
    const baseGold = Math.round((wavesCleared * 12 + (victory ? 250 : 20)) * rewardScale * diffBonus);
    const baseXp = Math.round((wavesCleared * 18 + (victory ? 300 : 25)) * rewardScale * diffBonus);
    const drops = isCustom ? [] : finalSnap.bossDropsEarned;
    const materialsEarned = isCustom ? {} : room.engine.getMaterialsEarned(victory, wavesCleared);

    const finishedAt = new Date().toISOString();
    const stageKind = isCustom ? 'custom' : (room.engine.stage.stageKind ?? 'normal');

    for (const p of finalSnap.players) {
      try {
        const statMap = new Map<
          string,
          { trapId: string; displayName: string; totalDamage: number; totalGoldEarned: number }
        >();
        for (const t of finalSnap.traps) {
          if (t.ownerId !== p.playerId) continue;
          const prev = statMap.get(t.trapId);
          if (prev) {
            prev.totalDamage += t.totalDamage;
            prev.totalGoldEarned += t.totalGoldEarned;
          } else {
            statMap.set(t.trapId, {
              trapId: t.trapId,
              displayName: t.displayName,
              totalDamage: t.totalDamage,
              totalGoldEarned: t.totalGoldEarned,
            });
          }
        }
        const trapStats = Array.from(statMap.values()).sort(
          (a, b) => b.totalDamage + b.totalGoldEarned * 10 - (a.totalDamage + a.totalGoldEarned * 10)
        );

        const res = applyGameRewards(p.playerId, baseGold, baseXp, drops, materialsEarned, {
          finishedAt,
          stageId: room.engine.stage.id,
          stageName: room.engine.stage.name,
          stageKind,
          mode: finalSnap.mode,
          victory,
          wavesCleared,
          maxWaves: finalSnap.maxWaves,
          trapStats,
        });
        room.finalSummaryByPlayer.set(p.playerId, {
          victory,
          wavesCleared,
          lobbyGoldEarned: res.finalGold,
          xpEarned: res.finalXp,
          bossDrops: drops,
          materialsEarned,
        });
      } catch (e) {
        console.error('Failed to apply rewards for', p.playerId, e);
      }
    }
    this.broadcastRoom(room);
  }
}
