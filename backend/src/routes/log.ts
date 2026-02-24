import { Router, Request, Response } from 'express';
import { getEventLog } from '../models/event-log';

const router = Router();

/**
 * GET /log?campaignId=...&limit=50&offset=0
 * Returns event log entries for the campaign.
 */
router.get('/', (req: Request, res: Response) => {
  try {
    const campaignId = req.query.campaignId as string;
    if (!campaignId) {
      res.status(400).json({ error: 'campaignId query parameter required' });
      return;
    }

    const limit = parseInt(req.query.limit as string || '50', 10);
    const offset = parseInt(req.query.offset as string || '0', 10);

    const events = getEventLog(campaignId, limit, offset);
    res.json({ events, limit, offset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
