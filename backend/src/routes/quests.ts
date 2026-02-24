import { Router, Request, Response } from 'express';
import { getActiveQuests, getQuestStages } from '../models/quest';

const router = Router();

/**
 * GET /quests/active?campaignId=...
 * Returns active quests for the campaign.
 */
router.get('/active', (req: Request, res: Response) => {
  try {
    const campaignId = req.query.campaignId as string;
    if (!campaignId) {
      res.status(400).json({ error: 'campaignId query parameter required' });
      return;
    }

    const quests = getActiveQuests(campaignId);
    const questsWithStages = quests.map(q => ({
      ...q,
      stages: getQuestStages(q.id),
    }));

    res.json({ quests: questsWithStages });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
