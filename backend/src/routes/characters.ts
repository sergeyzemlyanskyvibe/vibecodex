import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { v4 as uuid } from 'uuid';
import { createCharacter, getCharacterByCampaign, getCharacterStats, getCharacterSkills, getCharacterTraits, getSkillPointsAvailable, allocateSkillPoints } from '../models/character';
import { createCampaign, setCurrentWorldNode } from '../models/campaign';
import { initializeStarterFactions, initializeStarterRegion } from '../models/world';
import { getDb } from '../db/database';
import { logEvent } from '../models/event-log';
import { generateStarterScene } from '../gm/pipeline';
import { SKILL_NAMES, TRAIT_NAMES } from '../models/types';
import { config } from '../config';

const router = Router();

const createCharacterSchema = z.object({
  playerName: z.string().min(1).max(50).optional().default('Player'),
  characterName: z.string().min(1).max(50),
  campaignName: z.string().min(1).max(100).optional().default('Wasteland Campaign'),
  special: z.object({
    strength: z.number().int().min(1).max(10),
    perception: z.number().int().min(1).max(10),
    endurance: z.number().int().min(1).max(10),
    charisma: z.number().int().min(1).max(10),
    intelligence: z.number().int().min(1).max(10),
    agility: z.number().int().min(1).max(10),
    luck: z.number().int().min(1).max(10),
  }),
  tagSkills: z.tuple([
    z.enum(SKILL_NAMES as unknown as [string, ...string[]]),
    z.enum(SKILL_NAMES as unknown as [string, ...string[]]),
    z.enum(SKILL_NAMES as unknown as [string, ...string[]]),
  ]),
  traits: z.array(z.enum(TRAIT_NAMES as unknown as [string, ...string[]])).max(2).default([]),
  seed: z.number().int().optional(),
});

/**
 * POST /characters
 * Creates a new character, campaign, world, and starter scene.
 */
router.post('/', (req: Request, res: Response) => {
  try {
    const input = createCharacterSchema.parse(req.body);
    const seed = input.seed ?? config.gameSeed;

    // Create player
    const db = getDb();
    const playerId = uuid();
    db.prepare(`INSERT INTO players (id, name) VALUES (?, ?)`).run(playerId, input.playerName);

    // Create campaign
    const campaign = createCampaign(playerId, input.campaignName, seed);

    // Create character
    const result = createCharacter(campaign.id, {
      name: input.characterName,
      special: input.special,
      tagSkills: input.tagSkills as any,
      traits: input.traits as any,
    });

    // Initialize world
    const worldNodes = initializeStarterRegion(campaign.id);
    const factions = initializeStarterFactions(campaign.id);

    // Set starting location to Vault 13
    const vault13 = worldNodes.find(n => n.name === 'Vault 13');
    if (vault13) {
      setCurrentWorldNode(campaign.id, vault13.id);
    }

    // Log character creation
    logEvent(campaign.id, 'characterCreated', `${input.characterName} emerges from the vault.`, 0, {
      characterId: result.character.id,
      special: result.special,
      tagSkills: input.tagSkills,
      traits: input.traits,
    });

    logEvent(campaign.id, 'campaignStarted', `Campaign "${input.campaignName}" begins.`, 0, {
      campaignId: campaign.id,
      seed,
    });

    // Generate starter scene
    const scene = generateStarterScene(campaign.id);

    res.status(201).json({
      campaign: { id: campaign.id, name: campaign.name, seed },
      character: result.character,
      special: result.special,
      skills: result.skills,
      traits: result.traits,
      scene,
      worldNodes: worldNodes.filter(n => n.discovered),
      factions,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else {
      res.status(400).json({ error: err.message });
    }
  }
});

/**
 * GET /characters/:campaignId
 * Get character details for a campaign.
 */
router.get('/:campaignId', (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId as string;
    const character = getCharacterByCampaign(campaignId);
    if (!character) {
      res.status(404).json({ error: 'No character found for this campaign' });
      return;
    }

    const stats = getCharacterStats(character.id);
    const skills = getCharacterSkills(character.id);
    const traits = getCharacterTraits(character.id);

    const skillPointsAvailable = getSkillPointsAvailable(character.id);
    res.json({ character, stats, skills, traits, skillPointsAvailable });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /characters/:campaignId/skills
 * Allocate skill points after level-up.
 */
router.post('/:campaignId/skills', (req: Request, res: Response) => {
  try {
    const campaignId = req.params.campaignId as string;
    const character = getCharacterByCampaign(campaignId);
    if (!character) {
      res.status(404).json({ error: 'No character found' });
      return;
    }

    const schema = z.object({
      allocation: z.record(z.number().int().min(0)),
    });
    const input = schema.parse(req.body);

    const result = allocateSkillPoints(character.id, input.allocation);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }

    const skills = getCharacterSkills(character.id);
    const skillPointsAvailable = getSkillPointsAvailable(character.id);

    res.json({ skills, skillPointsAvailable });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.errors });
    } else {
      res.status(400).json({ error: err.message });
    }
  }
});

export default router;
