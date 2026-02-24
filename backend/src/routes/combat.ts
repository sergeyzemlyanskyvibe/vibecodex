import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { SeededRNG } from '../rules/rng';
import { getCampaign } from '../models/campaign';
import { getActiveEncounter } from '../models/combat';
import {
  startCombat, processPlayerAction, fleeCombat, getCombatState,
} from '../gm/combat-engine';

const router = Router();

// ===== POST /combat/start =====

const startSchema = z.object({
  campaignId: z.string().uuid(),
  enemyCount: z.number().int().min(1).max(5).optional(),
});

router.post('/start', (req: Request, res: Response) => {
  try {
    const input = startSchema.parse(req.body);
    const campaign = getCampaign(input.campaignId);
    if (!campaign) { res.status(404).json({ error: 'Campaign not found' }); return; }

    // Check no active encounter
    const active = getActiveEncounter(input.campaignId);
    if (active) { res.status(409).json({ error: 'Combat already active', encounterId: active.id }); return; }

    const rng = new SeededRNG(campaign.seed + campaign.turnNumber);
    const result = startCombat(input.campaignId, rng, input.enemyCount);
    res.json(result);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

// ===== POST /combat/actions =====

const actionSchema = z.object({
  actionId: z.string(),
  campaignId: z.string().uuid(),
  encounterId: z.string().uuid(),
  actionType: z.enum(['move', 'attack', 'aimedAttack', 'useItem', 'reload', 'defend']),
  targetId: z.string().optional(),
  targetPosition: z.object({ x: z.number().int(), y: z.number().int() }).optional(),
});

router.post('/actions', (req: Request, res: Response) => {
  try {
    const input = actionSchema.parse(req.body);
    const campaign = getCampaign(input.campaignId);
    if (!campaign) { res.status(404).json({ error: 'Campaign not found' }); return; }

    const rng = new SeededRNG(campaign.seed + campaign.turnNumber + Date.now());
    const result = processPlayerAction(input.campaignId, {
      encounterId: input.encounterId,
      actionType: input.actionType,
      targetId: input.targetId,
      targetPosition: input.targetPosition,
    }, rng);

    res.json(result);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else {
      res.status(400).json({ error: err.message });
    }
  }
});

// ===== POST /combat/flee =====

const fleeSchema = z.object({
  campaignId: z.string().uuid(),
  encounterId: z.string().uuid(),
});

router.post('/flee', (req: Request, res: Response) => {
  try {
    const input = fleeSchema.parse(req.body);
    const campaign = getCampaign(input.campaignId);
    if (!campaign) { res.status(404).json({ error: 'Campaign not found' }); return; }

    const rng = new SeededRNG(campaign.seed + campaign.turnNumber);
    const result = fleeCombat(input.campaignId, input.encounterId, rng);
    res.json(result);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else {
      res.status(400).json({ error: err.message });
    }
  }
});

// ===== GET /combat/state =====

router.get('/state', (req: Request, res: Response) => {
  try {
    const campaignId = req.query.campaignId as string;
    if (!campaignId) { res.status(400).json({ error: 'campaignId required' }); return; }

    const encounter = getActiveEncounter(campaignId);
    if (!encounter) { res.json({ active: false }); return; }

    const state = getCombatState(encounter.id);
    res.json({ active: true, ...state });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
