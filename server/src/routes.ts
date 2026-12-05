import { Router } from 'express';
import { GachaTicketType } from '@s-defence/shared';
import {
  activatePotion,
  awakenUnit,
  buyTrapFromShop,
  claimLevelReward,
  completeTutorial,
  evolveUnit,
  getOrCreatePlayer,
  getPlayerBySyncCode,
  levelUpUnit,
  redeemPromoCode,
  refreshShopForPlayer,
  transcendUnit,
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

apiRouter.post('/shop/refresh', (req, res) => {
  try {
    const { playerId } = req.body as { playerId: string };
    res.json(refreshShopForPlayer(playerId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/profile/tutorial-complete', (req, res) => {
  try {
    const { playerId } = req.body as { playerId: string };
    res.json(completeTutorial(playerId));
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

apiRouter.post('/profile/redeem-code', (req, res) => {
  try {
    const { playerId, code } = req.body as { playerId: string; code: string };
    res.json(redeemPromoCode(playerId, code));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/gacha/roll', (req, res) => {
  try {
    const { playerId, ticketType } = req.body as {
      playerId: string;
      ticketType?: GachaTicketType;
    };
    res.json(useGachaTicket(playerId, ticketType === 'lucky' ? 'lucky' : 'normal'));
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

apiRouter.post('/units/level-up', (req, res) => {
  try {
    const { playerId, trapId } = req.body as { playerId: string; trapId: string };
    res.json(levelUpUnit(playerId, trapId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/units/transcend', (req, res) => {
  try {
    const { playerId, trapId } = req.body as { playerId: string; trapId: string };
    res.json(transcendUnit(playerId, trapId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/units/awaken', (req, res) => {
  try {
    const { playerId, trapId } = req.body as { playerId: string; trapId: string };
    res.json(awakenUnit(playerId, trapId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

apiRouter.post('/units/evolve', (req, res) => {
  try {
    const { playerId, trapId } = req.body as { playerId: string; trapId: string };
    res.json(evolveUnit(playerId, trapId));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});
