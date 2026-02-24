import { describe, it, expect, beforeAll, afterAll } from 'vitest';

// Disable OpenAI in tests
process.env.OPENAI_API_KEY = '';
import { createApp } from '../../src/app';
import { initDb, closeDb } from '../../src/db/database';
import { config } from '../../src/config';
// Force clear OpenAI key after dotenv loads
config.openai.apiKey = '';
import http from 'http';
import path from 'path';
import fs from 'fs';

function request(server: http.Server, method: string, url: string, body?: any): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const address = server.address() as any;
    const options = {
      hostname: 'localhost',
      port: address.port,
      path: url,
      method,
      headers: { 'Content-Type': 'application/json' },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 0, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode || 0, body: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

/**
 * Scenario test: 200+ turns without soft-lock.
 *
 * Creates a character and runs 200+ game turns, cycling through:
 * - Scene generation
 * - Action selection (picks from available actions)
 * - Combat (if triggered, plays through or flees)
 *
 * Verifies that at no point is the game stuck with zero available actions.
 */
describe('Scenario Test - 200+ Turns Without Soft-Lock', () => {
  let server: http.Server;
  const testDbPath = path.resolve(__dirname, '../../data/scenario_test.db');

  beforeAll(() => {
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    initDb(testDbPath);
    const app = createApp();
    server = app.listen(0);
  });

  afterAll(() => {
    server.close();
    closeDb();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  it('should survive 200+ turns without soft-lock', async () => {
    // Create character with fixed seed for reproducibility
    const createRes = await request(server, 'POST', '/characters', {
      characterName: 'Scenario Runner',
      special: {
        strength: 5, perception: 7, endurance: 6,
        charisma: 5, intelligence: 8, agility: 5, luck: 4,
      },
      tagSkills: ['smallGuns', 'speech', 'lockpick'],
      traits: ['skilled'],
      seed: 42,
    });

    expect(createRes.status).toBe(201);
    const campaignId = createRes.body.campaign.id;
    let availableActions = createRes.body.scene.availableActions;
    let turnCount = 0;
    let combatCount = 0;
    let sceneCount = 0;
    let softLockDetected = false;

    const actionTypes = ['explore', 'dialogue', 'investigate', 'sneak', 'quest'];

    for (let i = 0; i < 210; i++) {
      // Check for active combat first
      const combatStateRes = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);
      if (combatStateRes.body.active) {
        // Resolve combat by fleeing
        const fleeRes = await request(server, 'POST', '/combat/flee', {
          campaignId,
          encounterId: combatStateRes.body.encounterId,
        });
        expect(fleeRes.status).toBe(200);
        combatCount++;
      }

      // If no available actions, generate a new scene
      if (!availableActions || availableActions.length === 0) {
        const sceneRes = await request(server, 'POST', '/actions/scene', { campaignId });
        if (sceneRes.status !== 200) {
          // Scene generation might fail in edge cases — try once more
          const retry = await request(server, 'POST', '/actions/scene', { campaignId });
          if (retry.status !== 200) {
            softLockDetected = true;
            break;
          }
          availableActions = retry.body.availableActions;
        } else {
          availableActions = sceneRes.body.availableActions;
        }
        sceneCount++;
      }

      // CRITICAL: must always have actions available
      if (!availableActions || availableActions.length === 0) {
        softLockDetected = true;
        break;
      }

      // Pick an action (cycle through types, fallback to first available)
      const preferredType = actionTypes[i % actionTypes.length];
      let action = availableActions.find((a: any) => a.type === preferredType) || availableActions[0];

      // Force a combat action at turn 50 and 150 to test combat cycle
      if (i === 50 || i === 150) {
        action = { id: `forced-combat-${i}`, label: 'Engage hostiles', type: 'combat' };
      }
      // Otherwise skip combat actions to keep test fast
      else if (action.type === 'combat') {
        action = availableActions.find((a: any) => a.type !== 'combat') || action;
      }

      // Generate a UUID-like action ID (required by Zod validation)
      const pad = (n: number) => n.toString(16).padStart(4, '0');
      const actionId = `00000000-0000-${pad(i)}-0000-${Date.now().toString(16).padStart(12, '0')}`;
      const actionRes = await request(server, 'POST', '/actions', {
        actionId,
        campaignId,
        actionType: action.type,
        params: { selectedAction: action },
      });

      expect(actionRes.status).toBe(200);

      // If combat was triggered, handle it
      if (actionRes.body.consequences?.combatEncounterId) {
        const fleeRes = await request(server, 'POST', '/combat/flee', {
          campaignId,
          encounterId: actionRes.body.consequences.combatEncounterId,
        });
        expect(fleeRes.status).toBe(200);
        combatCount++;

        // After combat, generate a new scene
        const sceneRes = await request(server, 'POST', '/actions/scene', { campaignId });
        expect(sceneRes.status).toBe(200);
        availableActions = sceneRes.body.availableActions;
        sceneCount++;
      } else {
        availableActions = actionRes.body.availableActions;
      }

      turnCount++;
    }

    expect(softLockDetected).toBe(false);
    expect(turnCount).toBeGreaterThanOrEqual(200);

    // Verify game state is consistent after 200+ turns
    const worldRes = await request(server, 'GET', `/world/state?campaignId=${campaignId}`);
    expect(worldRes.status).toBe(200);
    expect(worldRes.body.character).toBeDefined();
    expect(worldRes.body.character.level).toBeGreaterThanOrEqual(1);
    expect(worldRes.body.campaign.turnNumber).toBeGreaterThan(200);

    // Verify event log has entries
    const logRes = await request(server, 'GET', `/log?campaignId=${campaignId}&limit=5`);
    expect(logRes.status).toBe(200);
    expect(logRes.body.events.length).toBeGreaterThan(0);

    console.log(`Scenario complete: ${turnCount} turns, ${sceneCount} scenes, ${combatCount} combats`);
  }, 120_000); // 2 minute timeout
});
