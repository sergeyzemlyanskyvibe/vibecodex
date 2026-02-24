import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { processAction, generateScene } from '../gm/pipeline';
import { SeededRNG } from '../rules/rng';
import { getCampaign } from '../models/campaign';

const router = Router();

const actionSchema = z.object({
  actionId: z.string().uuid(),
  campaignId: z.string().uuid(),
  actionType: z.string(),
  params: z.record(z.unknown()).default({}),
});

/**
 * POST /actions
 * Process a player action outside of combat.
 * Idempotent by action-id.
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const input = actionSchema.parse(req.body);

    const campaign = getCampaign(input.campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }

    const rng = new SeededRNG(campaign.seed + campaign.turnNumber);

    const result = await processAction(input, rng);
    res.json(result);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else if (err.message?.includes('already processed')) {
      res.status(409).json({ error: err.message });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

/**
 * POST /actions/scene
 * Generate a new scene for the current campaign state.
 */
router.post('/scene', async (req: Request, res: Response) => {
  try {
    const { campaignId } = req.body;
    if (!campaignId) {
      res.status(400).json({ error: 'campaignId required' });
      return;
    }

    const campaign = getCampaign(campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }

    const rng = new SeededRNG(campaign.seed + campaign.turnNumber);
    const scene = await generateScene(campaignId, rng);
    res.json(scene);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
