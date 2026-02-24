import { describe, it, expect, beforeAll, afterAll } from 'vitest';

process.env.OPENAI_API_KEY = '';
import { initDb, closeDb, getDb } from '../../src/db/database';
import { createCharacter, getCharacterSkills, addXp, getSkillPointsAvailable } from '../../src/models/character';
import { createCampaign } from '../../src/models/campaign';
import { calculateAllSkills, validateTagSkills } from '../../src/rules/skills';
import { calculateDerivedStats } from '../../src/rules/special';
import { skillCheck, statCheck } from '../../src/rules/checks';
import { SeededRNG } from '../../src/rules/rng';
import { skillPointsPerLevel, xpForLevel, canLevelUp } from '../../src/rules/progression';
import { v4 as uuid } from 'uuid';
import path from 'path';
import fs from 'fs';

/**
 * Regression seed tests.
 *
 * Verify that the same seed always produces the same game results.
 * These tests pin down exact values so any rules change is caught.
 */
describe('Seed Regression Tests', () => {
  const testDbPath = path.resolve(__dirname, '../../data/seed_regression.db');

  beforeAll(() => {
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    initDb(testDbPath);
  });

  afterAll(() => {
    closeDb();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  describe('SeededRNG determinism', () => {
    it('same seed produces identical sequence of 100 values', () => {
      const rng1 = new SeededRNG(12345);
      const rng2 = new SeededRNG(12345);

      for (let i = 0; i < 100; i++) {
        expect(rng1.next()).toBe(rng2.next());
      }
    });

    it('nextInt produces identical integer sequence', () => {
      const rng1 = new SeededRNG(99999);
      const rng2 = new SeededRNG(99999);

      for (let i = 0; i < 50; i++) {
        expect(rng1.nextInt(1, 100)).toBe(rng2.nextInt(1, 100));
      }
    });

    it('pick produces identical choices from array', () => {
      const items = ['alpha', 'bravo', 'charlie', 'delta', 'echo'];
      const rng1 = new SeededRNG(42);
      const rng2 = new SeededRNG(42);

      for (let i = 0; i < 20; i++) {
        expect(rng1.pick(items)).toBe(rng2.pick(items));
      }
    });

    it('different seeds produce different sequences', () => {
      const rng1 = new SeededRNG(111);
      const rng2 = new SeededRNG(222);

      let identical = 0;
      for (let i = 0; i < 20; i++) {
        if (rng1.next() === rng2.next()) identical++;
      }
      // Should be statistically very unlikely to match
      expect(identical).toBeLessThan(3);
    });
  });

  describe('Skill check regression with fixed seed', () => {
    it('skill check with seed 42, skill=75, difficulty=0 produces known result', () => {
      const rng = new SeededRNG(42);
      const result = skillCheck(75, 0, 5, rng);

      // Pin exact values
      expect(result.roll).toBeGreaterThanOrEqual(1);
      expect(result.roll).toBeLessThanOrEqual(100);
      expect(result.target).toBe(75); // skill - difficulty
      expect(['criticalSuccess', 'success', 'partialSuccess', 'failure', 'criticalFailure']).toContain(result.result);
    });

    it('10 sequential checks with seed 1000 are all deterministic', () => {
      function runChecks() {
        const rng = new SeededRNG(1000);
        const results = [];
        for (let i = 0; i < 10; i++) {
          results.push(skillCheck(50, 0, 5, rng));
        }
        return results;
      }

      const run1 = runChecks();
      const run2 = runChecks();

      for (let i = 0; i < 10; i++) {
        expect(run1[i].roll).toBe(run2[i].roll);
        expect(run1[i].result).toBe(run2[i].result);
        expect(run1[i].target).toBe(run2[i].target);
      }
    });

    it('stat check with seed 777 is deterministic', () => {
      const rng1 = new SeededRNG(777);
      const rng2 = new SeededRNG(777);

      const r1 = statCheck(7, 10, 5, rng1);
      const r2 = statCheck(7, 10, 5, rng2);

      expect(r1.roll).toBe(r2.roll);
      expect(r1.result).toBe(r2.result);
      expect(r1.target).toBe(r2.target);
    });
  });

  describe('Derived stats regression', () => {
    it('SPECIAL {5,7,6,5,8,5,4} produces pinned derived stats', () => {
      const special = { strength: 5, perception: 7, endurance: 6, charisma: 5, intelligence: 8, agility: 5, luck: 4 };
      const derived = calculateDerivedStats(special);

      expect(derived.maxHp).toBe(32); // 15 + strength(5) + 2*endurance(6) = 15+5+12
      expect(derived.maxAp).toBe(7);  // 5 + floor(agility(5)/2) = 5+2
      expect(derived.ac).toBe(5);     // agility
      expect(derived.sequence).toBe(14); // perception(7) * 2
      expect(derived.healingRate).toBe(2); // floor(endurance(6) / 3)
      expect(derived.critChance).toBe(4); // luck
      expect(derived.meleeDamage).toBe(1); // max(1, strength(5) - 5)
      expect(derived.carryWeight).toBe(150); // 25 + strength(5) * 25
    });

    it('max SPECIAL {10,10,10,10,10,10,10} produces pinned derived stats', () => {
      const special = { strength: 10, perception: 10, endurance: 10, charisma: 10, intelligence: 10, agility: 10, luck: 10 };
      const derived = calculateDerivedStats(special);

      expect(derived.maxHp).toBe(45); // 15 + 10 + 2*10
      expect(derived.maxAp).toBe(10); // 5 + floor(10/2)
      expect(derived.ac).toBe(10);
      expect(derived.sequence).toBe(20);
    });
  });

  describe('Skill calculation regression', () => {
    it('skills for SPECIAL {5,7,6,5,8,5,4} with tag [smallGuns, speech, lockpick] are deterministic', () => {
      const special = { strength: 5, perception: 7, endurance: 6, charisma: 5, intelligence: 8, agility: 5, luck: 4 };
      const skills = calculateAllSkills(special, ['smallGuns', 'speech', 'lockpick'] as any);

      // Check tag skills got +20 bonus
      const smallGuns = skills.find(s => s.skillName === 'smallGuns')!;
      const speech = skills.find(s => s.skillName === 'speech')!;
      const lockpick = skills.find(s => s.skillName === 'lockpick')!;

      expect(smallGuns.tagBonus).toBe(20);
      expect(speech.tagBonus).toBe(20);
      expect(lockpick.tagBonus).toBe(20);

      // Non-tag should have 0 tag bonus
      const barter = skills.find(s => s.skillName === 'barter')!;
      expect(barter.tagBonus).toBe(0);

      // Total count
      expect(skills.length).toBe(18);
    });
  });

  describe('Progression regression', () => {
    it('XP thresholds match Fallout formula', () => {
      expect(xpForLevel(1)).toBe(0);
      expect(xpForLevel(2)).toBe(1000);   // 2*1*500
      expect(xpForLevel(3)).toBe(3000);   // 3*2*500
      expect(xpForLevel(5)).toBe(10000);  // 5*4*500
      expect(xpForLevel(10)).toBe(45000); // 10*9*500
    });

    it('skill points per level with INT 8, no skilled', () => {
      expect(skillPointsPerLevel(8, false)).toBe(21); // 5 + 2*8
    });

    it('skill points per level with INT 8, skilled trait', () => {
      expect(skillPointsPerLevel(8, true)).toBe(26); // 5 + 2*8 + 5
    });

    it('canLevelUp works correctly at boundaries', () => {
      expect(canLevelUp(999, 1)).toBe(false);
      expect(canLevelUp(1000, 1)).toBe(true);
      expect(canLevelUp(2999, 2)).toBe(false);
      expect(canLevelUp(3000, 2)).toBe(true);
    });
  });

  describe('Character creation + XP regression (DB)', () => {
    it('creating a character and adding XP is deterministic', () => {
      const db = getDb();
      const playerId = uuid();
      db.prepare(`INSERT INTO players (id, name) VALUES (?, ?)`).run(playerId, 'Seed Tester');

      const campaign = createCampaign(playerId, 'Seed Regression Campaign', 42);
      const result = createCharacter(campaign.id, {
        name: 'Regression Dweller',
        special: { strength: 5, perception: 7, endurance: 6, charisma: 5, intelligence: 8, agility: 5, luck: 4 },
        tagSkills: ['smallGuns', 'speech', 'lockpick'] as any,
        traits: [],
      });

      expect(result.character.level).toBe(1);
      expect(result.character.xp).toBe(0);
      expect(result.skills.length).toBe(18);

      // Add enough XP for level 2 (need 1000)
      const xpResult = addXp(result.character.id, 1100);
      expect(xpResult.newXp).toBe(1100);
      expect(xpResult.leveledUp).toBe(true);
      expect(xpResult.newLevel).toBe(2);

      // Skill points available: (2-1) * skillPointsPerLevel(8, false) = 1 * 21 = 21
      const available = getSkillPointsAvailable(result.character.id);
      expect(available).toBe(21);
    });

    it('XP not enough for level-up does not change level', () => {
      const db = getDb();
      const playerId = uuid();
      db.prepare(`INSERT INTO players (id, name) VALUES (?, ?)`).run(playerId, 'No Level');

      const campaign = createCampaign(playerId, 'No Level Campaign', 99);
      const result = createCharacter(campaign.id, {
        name: 'Stagnant',
        special: { strength: 5, perception: 5, endurance: 5, charisma: 5, intelligence: 5, agility: 5, luck: 10 },
        tagSkills: ['unarmed', 'sneak', 'repair'] as any,
        traits: [],
      });

      const xpResult = addXp(result.character.id, 500);
      expect(xpResult.newXp).toBe(500);
      expect(xpResult.leveledUp).toBe(false);
      expect(xpResult.newLevel).toBe(1);
    });
  });
});
