import { Router, Request, Response } from 'express';
import { getWorldState } from '../gm/pipeline';

const router = Router();

/**
 * GET /world/state?campaignId=...
 * Returns current world state including character, factions, quests, recent events.
 */
router.get('/state', (req: Request, res: Response) => {
  try {
    const campaignId = req.query.campaignId as string;
    if (!campaignId) {
      res.status(400).json({ error: 'campaignId query parameter required' });
      return;
    }

    const state = getWorldState(campaignId);
    res.json(state);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
