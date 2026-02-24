import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';

// Disable OpenAI in tests
process.env.OPENAI_API_KEY = '';
import { createApp } from '../../src/app';
import { initDb, closeDb } from '../../src/db/database';
import { config } from '../../src/config';
config.openai.apiKey = '';
import { Express } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';

// Simple HTTP request helper (no external test libs needed)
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

describe('API Integration - Vertical Slice', () => {
  let server: http.Server;
  const testDbPath = path.resolve(__dirname, '../../data/test.db');

  beforeAll(() => {
    // Clean test DB
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);

    initDb(testDbPath);
    const app = createApp();
    server = app.listen(0); // random port
  });

  afterAll(() => {
    server.close();
    closeDb();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  let campaignId: string;

  it('POST /characters should create a character and start a campaign', async () => {
    const res = await request(server, 'POST', '/characters', {
      characterName: 'Vault Dweller',
      special: {
        strength: 6, perception: 7, endurance: 5,
        charisma: 4, intelligence: 8, agility: 6, luck: 4,
      },
      tagSkills: ['smallGuns', 'speech', 'lockpick'],
      traits: ['gifted'],
    });

    expect(res.status).toBe(201);
    expect(res.body.campaign).toBeDefined();
    expect(res.body.character).toBeDefined();
    expect(res.body.character.name).toBe('Vault Dweller');
    expect(res.body.scene).toBeDefined();
    expect(res.body.scene.narrative).toContain('vault');
    expect(res.body.scene.availableActions.length).toBeGreaterThan(0);
    expect(res.body.skills.length).toBe(18);
    expect(res.body.worldNodes.length).toBeGreaterThan(0);
    expect(res.body.factions.length).toBe(8);

    campaignId = res.body.campaign.id;
  });

  it('GET /world/state should return current state', async () => {
    const res = await request(server, 'GET', `/world/state?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.campaign).toBeDefined();
    expect(res.body.character).toBeDefined();
    expect(res.body.factions.length).toBe(8);
  });

  it('POST /actions should process an action and return new scene', async () => {
    const actionId = '00000000-0000-0000-0000-000000000001';
    const res = await request(server, 'POST', '/actions', {
      actionId,
      campaignId,
      actionType: 'explore',
      params: {
        selectedAction: {
          id: 'explore_surroundings',
          label: 'Explore the immediate surroundings',
          type: 'explore',
          requiresCheck: { skill: 'outdoorsman', difficulty: 10 },
        },
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.actionId).toBe(actionId);
    expect(res.body.narrative).toBeDefined();
    expect(res.body.availableActions.length).toBeGreaterThan(0);
    expect(typeof res.body.success).toBe('boolean');
  });

  it('POST /actions should reject duplicate action-id (idempotency)', async () => {
    const actionId = '00000000-0000-0000-0000-000000000001';
    const res = await request(server, 'POST', '/actions', {
      actionId,
      campaignId,
      actionType: 'explore',
      params: {},
    });

    expect(res.status).toBe(409);
  });

  it('GET /log should return event log with entries', async () => {
    const res = await request(server, 'GET', `/log?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.events.length).toBeGreaterThan(0);

    // Should have at least: characterCreated, campaignStarted, sceneGenerated, actionPerformed
    const types = res.body.events.map((e: any) => e.eventType);
    expect(types).toContain('characterCreated');
    expect(types).toContain('actionPerformed');
  });

  it('GET /quests/active should return the main quest', async () => {
    const res = await request(server, 'GET', `/quests/active?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.quests.length).toBeGreaterThanOrEqual(1);
    expect(res.body.quests[0].name).toBe('Find the Water Chip');
  });

  it('GET /saves should return 3 empty slots', async () => {
    const res = await request(server, 'GET', '/saves');

    expect(res.status).toBe(200);
    expect(res.body.slots.length).toBe(3);
  });

  it('POST /saves/:slotId/save and load should work', async () => {
    // Save
    const saveRes = await request(server, 'POST', '/saves/1/save', {
      campaignId,
      name: 'Test Save',
    });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.slot.name).toBe('Test Save');

    // Load
    const loadRes = await request(server, 'POST', '/saves/1/load', {});
    expect(loadRes.status).toBe(200);
    expect(loadRes.body.campaignId).toBe(campaignId);
  });

  it('POST /characters should reject invalid SPECIAL', async () => {
    const res = await request(server, 'POST', '/characters', {
      characterName: 'Bad Build',
      special: {
        strength: 10, perception: 10, endurance: 10,
        charisma: 10, intelligence: 10, agility: 10, luck: 10,
      },
      tagSkills: ['smallGuns', 'speech', 'lockpick'],
    });

    expect(res.status).toBe(400);
  });

  it('health endpoint should respond', async () => {
    const res = await request(server, 'GET', '/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  // ===== Combat Tests =====

  let encounterId: string;

  it('POST /combat/start should initiate an encounter', async () => {
    const res = await request(server, 'POST', '/combat/start', {
      campaignId,
      enemyCount: 2,
    });

    expect(res.status).toBe(200);
    expect(res.body.encounterId).toBeDefined();
    expect(res.body.state).toBeDefined();
    expect(res.body.state.status).toBe('active');
    expect(res.body.state.participants.length).toBe(3); // 1 player + 2 enemies
    expect(res.body.state.gridWidth).toBe(12);
    expect(res.body.state.gridHeight).toBe(12);
    expect(res.body.state.turnOrder.length).toBe(3);

    encounterId = res.body.encounterId;
  });

  it('GET /combat/state should return active combat state', async () => {
    const res = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.active).toBe(true);
    expect(res.body.encounterId).toBe(encounterId);
    expect(res.body.participants.length).toBe(3);
  });

  it('POST /combat/start should reject when combat already active', async () => {
    const res = await request(server, 'POST', '/combat/start', {
      campaignId,
      enemyCount: 1,
    });

    expect(res.status).toBe(409);
  });

  it('POST /combat/actions move should update player position', async () => {
    // Get current state to find player position
    const stateRes = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);
    const player = stateRes.body.participants.find((p: any) => p.isPlayer);

    // Move player one tile to the right
    const res = await request(server, 'POST', '/combat/actions', {
      actionId: 'combat-move-1',
      campaignId,
      encounterId,
      actionType: 'move',
      targetPosition: { x: player.position.x + 1, y: player.position.y },
    });

    expect(res.status).toBe(200);
    expect(res.body.playerAction).toBeDefined();
    expect(res.body.playerAction.action).toBe('move');
    expect(res.body.state.participants).toBeDefined();

    // Player position should have changed
    const updatedPlayer = res.body.state.participants.find((p: any) => p.isPlayer);
    expect(updatedPlayer.position.x).toBe(player.position.x + 1);
  });

  it('POST /combat/actions attack should resolve damage', async () => {
    // Get current state to find an enemy
    const stateRes = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);
    const enemy = stateRes.body.participants.find((p: any) => !p.isPlayer && p.hp > 0);

    // Move close to enemy first (multiple moves)
    const player = stateRes.body.participants.find((p: any) => p.isPlayer);
    const dist = Math.max(Math.abs(enemy.position.x - player.position.x), Math.abs(enemy.position.y - player.position.y));

    if (dist > 1) {
      // Move toward enemy
      const dx = Math.sign(enemy.position.x - player.position.x);
      const dy = Math.sign(enemy.position.y - player.position.y);
      const moveRes = await request(server, 'POST', '/combat/actions', {
        actionId: 'combat-move-2',
        campaignId,
        encounterId,
        actionType: 'move',
        targetPosition: { x: player.position.x + dx * Math.min(dist - 1, 3), y: player.position.y + dy * Math.min(dist - 1, 3) },
      });
      expect(moveRes.status).toBe(200);
    }

    // Now attack
    const atkRes = await request(server, 'POST', '/combat/actions', {
      actionId: 'combat-attack-1',
      campaignId,
      encounterId,
      actionType: 'attack',
      targetId: enemy.id,
    });

    expect(atkRes.status).toBe(200);
    expect(atkRes.body.playerAction).toBeDefined();
    expect(atkRes.body.playerAction.action).toBe('attack');
    // NPC turns should have been processed
    expect(atkRes.body.npcActions).toBeDefined();
  });

  it('POST /combat/flee should end combat (or combat already ended from attack)', async () => {
    // Combat may have ended during the attack test (victory), so check first
    const stateRes = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);
    if (stateRes.body.active) {
      const res = await request(server, 'POST', '/combat/flee', {
        campaignId,
        encounterId,
      });

      expect(res.status).toBe(200);
      expect(res.body.combatEnded).toBe(true);
      expect(res.body.endResult).toBe('fled');
      expect(res.body.state.status).toBe('fled');
    } else {
      // Combat already ended (victory/defeat) — that's fine
      expect(stateRes.body.active).toBe(false);
    }
  });

  it('GET /combat/state should show no active combat after end', async () => {
    const res = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.active).toBe(false);
  });

  it('combat log events should be recorded', async () => {
    const res = await request(server, 'GET', `/log?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    const types = res.body.events.map((e: any) => e.eventType);
    expect(types).toContain('combatStarted');
    expect(types).toContain('combatEnded');
  });

  // ===== Game Loop Tests (Stage 7) =====

  it('GET /characters/:campaignId should include skillPointsAvailable', async () => {
    const res = await request(server, 'GET', `/characters/${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.character).toBeDefined();
    expect(res.body.stats).toBeDefined();
    expect(res.body.skills.length).toBe(18);
    expect(typeof res.body.skillPointsAvailable).toBe('number');
  });

  it('POST /characters/:campaignId/skills should reject when no points available', async () => {
    const res = await request(server, 'POST', `/characters/${campaignId}/skills`, {
      allocation: { smallGuns: 5 },
    });

    // Level 1 character has 0 skill points (earned = (level-1) * perLevel = 0)
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('No skill points');
  });

  it('action consequences should include xpGained', async () => {
    const actionId = '00000000-0000-0000-0000-000000000099';
    const res = await request(server, 'POST', '/actions', {
      actionId,
      campaignId,
      actionType: 'dialogue',
      params: {
        selectedAction: {
          id: 'test_dialogue',
          label: 'Talk to the stranger',
          type: 'dialogue',
        },
      },
    });

    expect(res.status).toBe(200);
    // No-check actions give base 10 XP
    expect(res.body.consequences).toBeDefined();
    expect(res.body.consequences.xpGained).toBeDefined();
  });

  it('combat action type should trigger combat encounter', async () => {
    const actionId = '00000000-0000-0000-0000-000000000100';
    const res = await request(server, 'POST', '/actions', {
      actionId,
      campaignId,
      actionType: 'combat',
      params: {
        selectedAction: {
          id: 'test_combat_trigger',
          label: 'Attack the raiders',
          type: 'combat',
        },
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.consequences).toBeDefined();
    expect(res.body.consequences.combatEncounterId).toBeDefined();
    expect(res.body.availableActions.length).toBe(0); // No narrative actions during combat

    // Clean up — flee from the triggered combat
    const stateRes = await request(server, 'GET', `/combat/state?campaignId=${campaignId}`);
    if (stateRes.body.active) {
      await request(server, 'POST', '/combat/flee', {
        campaignId,
        encounterId: stateRes.body.encounterId,
      });
    }
  });

  it('world state should include faction reputations and discovered nodes', async () => {
    const res = await request(server, 'GET', `/world/state?campaignId=${campaignId}`);

    expect(res.status).toBe(200);
    expect(res.body.factions).toBeDefined();
    expect(res.body.discoveredNodes).toBeDefined();
    expect(res.body.discoveredNodes.length).toBeGreaterThan(0);

    // Vault Dwellers should have positive rep from starter scene
    const vaultDwellers = res.body.factions.find((f: any) => f.factionName === 'Vault Dwellers');
    expect(vaultDwellers).toBeDefined();
    expect(vaultDwellers.reputation).toBeGreaterThan(0);
  });
});
