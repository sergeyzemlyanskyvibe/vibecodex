import { describe, it, expect } from 'vitest';
import { resolveAttack, applyArmor, calculateInitiative, getDistance, canPerformAction, AP_COSTS, CombatParticipant } from '../../src/rules/combat';
import { SeededRNG } from '../../src/rules/rng';

describe('Combat System', () => {
  const makeParticipant = (overrides: Partial<CombatParticipant> = {}): CombatParticipant => ({
    id: 'test',
    name: 'Test',
    hp: 30,
    maxHp: 30,
    ap: 10,
    maxAp: 10,
    sequence: 10,
    ac: 5,
    attackSkill: 60,
    weapon: {
      name: 'Knife',
      damage: { min: 1, max: 6 },
      apCost: 3,
      range: 1,
      ammoType: null,
      ammoPerShot: 0,
      skillRequired: 'meleeWeapons',
      damageType: 'normal',
    },
    armor: null,
    luck: 5,
    position: { x: 0, y: 0 },
    isPlayer: true,
    ...overrides,
  });

  describe('resolveAttack', () => {
    it('should produce deterministic results', () => {
      const attacker = makeParticipant({ position: { x: 0, y: 0 } });
      const target = makeParticipant({ id: 'target', position: { x: 1, y: 0 }, isPlayer: false });

      const rng1 = new SeededRNG(42);
      const rng2 = new SeededRNG(42);

      const result1 = resolveAttack(attacker, target, rng1);
      const result2 = resolveAttack(attacker, target, rng2);

      expect(result1.hit).toBe(result2.hit);
      expect(result1.damageDealt).toBe(result2.damageDealt);
    });

    it('damage should respect weapon min/max range', () => {
      const rng = new SeededRNG(42);
      const attacker = makeParticipant({ attackSkill: 95 });
      const target = makeParticipant({ id: 'target', position: { x: 1, y: 0 }, isPlayer: false });

      // Run multiple times and check damage bounds
      for (let i = 0; i < 50; i++) {
        const r = new SeededRNG(i);
        const result = resolveAttack(attacker, target, r);
        if (result.hit) {
          expect(result.damageRaw).toBeGreaterThanOrEqual(1);
          // Can be doubled on crit
          expect(result.damageRaw).toBeLessThanOrEqual(12);
        }
      }
    });
  });

  describe('applyArmor', () => {
    it('should reduce damage by DT then DR%', () => {
      const result = applyArmor(20, 'normal', { name: 'Leather', dt: 2, dr: 20 });
      // 20 - 2 = 18, then 18 * 0.8 = 14.4 -> floor = 14
      expect(result).toBe(14);
    });

    it('should return 0 if DT absorbs all damage', () => {
      const result = applyArmor(3, 'normal', { name: 'Power Armor', dt: 12, dr: 40 });
      expect(result).toBe(0);
    });

    it('should return full damage without armor', () => {
      expect(applyArmor(10, 'normal', null)).toBe(10);
    });
  });

  describe('distance', () => {
    it('should use Chebyshev distance', () => {
      expect(getDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(4);
      expect(getDistance({ x: 0, y: 0 }, { x: 5, y: 0 })).toBe(5);
      expect(getDistance({ x: 0, y: 0 }, { x: 3, y: 3 })).toBe(3);
    });
  });

  describe('initiative', () => {
    it('should sort by sequence descending', () => {
      const rng = new SeededRNG(42);
      const a = makeParticipant({ id: 'a', sequence: 10 });
      const b = makeParticipant({ id: 'b', sequence: 20 });
      const c = makeParticipant({ id: 'c', sequence: 15 });

      const order = calculateInitiative([a, b, c], rng);
      expect(order[0].id).toBe('b');
      expect(order[1].id).toBe('c');
      expect(order[2].id).toBe('a');
    });
  });

  describe('AP', () => {
    it('should validate action affordability', () => {
      const p = makeParticipant({ ap: 4 });
      expect(canPerformAction(p, 'move')).toBe(true);
      expect(canPerformAction(p, 'attack')).toBe(false);
      expect(canPerformAction(p, 'defend')).toBe(true);
    });
  });
});
