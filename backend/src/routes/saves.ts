import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getSaveSlots, saveGame, loadGame } from '../models/save-slot';
import { logEvent } from '../models/event-log';
import { getCampaign } from '../models/campaign';

const router = Router();

/**
 * GET /saves
 * Returns all save slots.
 */
router.get('/', (_req: Request, res: Response) => {
  try {
    const slots = getSaveSlots();
    res.json({ slots });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

const saveSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().min(1).max(100).optional(),
});

/**
 * POST /saves/:slotId/save
 * Save current campaign state to a slot.
 */
router.post('/:slotId/save', (req: Request, res: Response) => {
  try {
    const slotNumber = parseInt(req.params.slotId as string, 10);
    if (isNaN(slotNumber) || slotNumber < 1 || slotNumber > 3) {
      res.status(400).json({ error: 'slotId must be 1, 2, or 3' });
      return;
    }

    const input = saveSchema.parse(req.body);

    const campaign = getCampaign(input.campaignId);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }

    const name = input.name || `${campaign.name} - Turn ${campaign.turnNumber}`;
    const slot = saveGame(slotNumber, input.campaignId, name);

    logEvent(input.campaignId, 'gameSaved', `Game saved to slot ${slotNumber}: ${name}`, campaign.turnNumber);

    res.json({ slot, message: 'Game saved successfully' });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

/**
 * POST /saves/:slotId/load
 * Load campaign state from a slot.
 */
router.post('/:slotId/load', (req: Request, res: Response) => {
  try {
    const slotNumber = parseInt(req.params.slotId as string, 10);
    if (isNaN(slotNumber) || slotNumber < 1 || slotNumber > 3) {
      res.status(400).json({ error: 'slotId must be 1, 2, or 3' });
      return;
    }

    const saveData = loadGame(slotNumber);
    if (!saveData) {
      res.status(404).json({ error: 'No save data in this slot' });
      return;
    }

    logEvent(saveData.campaign.id, 'gameLoaded', `Game loaded from slot ${slotNumber}`, saveData.campaign.turn_number);

    res.json({
      campaignId: saveData.campaign.id,
      message: 'Game loaded successfully',
      savedAt: saveData.savedAt,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
