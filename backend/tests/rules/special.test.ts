import { describe, it, expect } from 'vitest';
import { validateSpecial, calculateDerivedStats, SPECIAL_POOL, getDefaultSpecial } from '../../src/rules/special';
import { SpecialStats } from '../../src/models/types';

describe('SPECIAL System', () => {
  const validStats: SpecialStats = {
    strength: 6, perception: 7, endurance: 5,
    charisma: 4, intelligence: 8, agility: 6, luck: 4,
  };

  describe('validateSpecial', () => {
    it('should accept valid SPECIAL allocation summing to 40', () => {
      expect(validateSpecial(validStats).valid).toBe(true);
    });

    it('should reject allocation not summing to 40', () => {
      const bad = { ...validStats, strength: 10 };
      const result = validateSpecial(bad);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('total must be 40');
    });

    it('should reject stats below 1', () => {
      // Total is still 40 (10+7+5+4+8+6+0=40), but luck=0 is out of range
      const bad: SpecialStats = { ...validStats, luck: 0, strength: 10 };
      const result = validateSpecial(bad);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('between 1 and 10');
    });

    it('should reject stats above 10', () => {
      const bad: SpecialStats = { ...validStats, luck: 11, strength: -1 };
      const result = validateSpecial(bad);
      expect(result.valid).toBe(false);
    });

    it('default SPECIAL should be valid', () => {
      const def = getDefaultSpecial();
      const total = Object.values(def).reduce((s, v) => s + v, 0);
      expect(total).toBe(SPECIAL_POOL);
      expect(validateSpecial(def).valid).toBe(true);
    });
  });

  describe('calculateDerivedStats', () => {
    it('should calculate HP correctly: 15 + STR + 2*END', () => {
      const derived = calculateDerivedStats(validStats);
      expect(derived.maxHp).toBe(15 + 6 + 2 * 5);
    });

    it('should calculate AP correctly: floor(AGI/2) + 5', () => {
      const derived = calculateDerivedStats(validStats);
      expect(derived.maxAp).toBe(Math.floor(6 / 2) + 5);
    });

    it('should calculate AC as AGI', () => {
      const derived = calculateDerivedStats(validStats);
      expect(derived.ac).toBe(6);
    });

    it('should calculate sequence as 2*PER', () => {
      const derived = calculateDerivedStats(validStats);
      expect(derived.sequence).toBe(14);
    });

    it('should calculate skill points per level as 5 + 2*INT', () => {
      const derived = calculateDerivedStats(validStats);
      expect(derived.skillPointsPerLevel).toBe(5 + 2 * 8);
    });
  });
});
