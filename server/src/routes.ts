import { Router } from 'express';
import {
  activatePotion,
  buyTrapFromShop,
  claimLevelReward,
  getOrCreatePlayer,
  getPlayerBySyncCode,
  updateDeck,
  updateNickname,
  useGachaTicket,
} from './db.js';

export const apiRouter = Router();

apiRouter.post('/profile/init', (req, res) => {
  try {
    const { playerId } = req.body as { playerId?: string };
    const profile = getOrCreatePlayer(playerId);
    res.json(profile);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/profile/sync', (req, res) => {
  try {
    const { syncCode } = req.body as { syncCode: string };
    const profile = getPlayerBySyncCode(syncCode);
    if (!profile) {
      res.status(404).json({ error: '해당 동기화 코드를 찾을 수 없습니다.' });
      return;
    }
    res.json(profile);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/profile/nickname', (req, res) => {
  try {
    const { playerId, nickname } = req.body as { playerId: string; nickname: string };
    res.json(updateNickname(playerId, nickname));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/shop/buy', (req, res) => {
  try {
    const { playerId, trapId } = req.body as { playerId: string; trapId: string };
    res.json(buyTrapFromShop(playerId, trapId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/deck/update', (req, res) => {
  try {
    const { playerId, deckTrapIds } = req.body as { playerId: string; deckTrapIds: string[] };
    res.json(updateDeck(playerId, deckTrapIds));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/rewards/claim', (req, res) => {
  try {
    const { playerId, level } = req.body as { playerId: string; level: number };
    res.json(claimLevelReward(playerId, level));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/gacha/roll', (req, res) => {
  try {
    const { playerId } = req.body as { playerId: string };
    res.json(useGachaTicket(playerId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/potions/activate', (req, res) => {
  try {
    const { playerId, kind } = req.body as { playerId: string; kind: 'gold' | 'xp' };
    res.json(activatePotion(playerId, kind));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});
