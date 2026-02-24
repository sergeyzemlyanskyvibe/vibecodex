import { describe, it, expect } from 'vitest';
import { skillCheck, statCheck, isSuccess, isPartialOrBetter, getDifficultyModifier } from '../../src/rules/checks';
import { SeededRNG } from '../../src/rules/rng';

describe('Check System', () => {
  describe('skillCheck', () => {
    it('should produce deterministic results with same seed', () => {
      const rng1 = new SeededRNG(42);
      const rng2 = new SeededRNG(42);

      const result1 = skillCheck(60, 0, 5, rng1);
      const result2 = skillCheck(60, 0, 5, rng2);

      expect(result1.roll).toBe(result2.roll);
      expect(result1.result).toBe(result2.result);
    });

    it('should return valid check outcome fields', () => {
      const rng = new SeededRNG(100);
      const result = skillCheck(50, 0, 5, rng);

      expect(result.roll).toBeGreaterThanOrEqual(1);
      expect(result.roll).toBeLessThanOrEqual(100);
      expect(result.target).toBeDefined();
      expect(['criticalSuccess', 'success', 'partialSuccess', 'failure', 'criticalFailure']).toContain(result.result);
    });

    it('higher skill should succeed more often (statistical)', () => {
      let highSuccesses = 0;
      let lowSuccesses = 0;

      for (let i = 0; i < 1000; i++) {
        const rng1 = new SeededRNG(i);
        const rng2 = new SeededRNG(i + 10000);

        if (isSuccess(skillCheck(80, 0, 5, rng1).result)) highSuccesses++;
        if (isSuccess(skillCheck(20, 0, 5, rng2).result)) lowSuccesses++;
      }

      expect(highSuccesses).toBeGreaterThan(lowSuccesses);
    });
  });

  describe('statCheck', () => {
    it('should use stat * 10 as base skill value', () => {
      const rng = new SeededRNG(42);
      const result = statCheck(7, 0, 5, rng);
      // target should be based on 70 (7 * 10)
      expect(result.target).toBeLessThanOrEqual(70);
      expect(result.target).toBeGreaterThanOrEqual(1);
    });
  });

  describe('difficulty modifiers', () => {
    it('trivial should be negative (easier)', () => {
      expect(getDifficultyModifier('trivial')).toBeLessThan(0);
    });

    it('hard should be positive (harder)', () => {
      expect(getDifficultyModifier('hard')).toBeGreaterThan(0);
    });

    it('normal should be 0', () => {
      expect(getDifficultyModifier('normal')).toBe(0);
    });
  });

  describe('result helpers', () => {
    it('isSuccess should match critical and regular success', () => {
      expect(isSuccess('criticalSuccess')).toBe(true);
      expect(isSuccess('success')).toBe(true);
      expect(isSuccess('partialSuccess')).toBe(false);
      expect(isSuccess('failure')).toBe(false);
    });

    it('isPartialOrBetter should include partial success', () => {
      expect(isPartialOrBetter('criticalSuccess')).toBe(true);
      expect(isPartialOrBetter('success')).toBe(true);
      expect(isPartialOrBetter('partialSuccess')).toBe(true);
      expect(isPartialOrBetter('failure')).toBe(false);
    });
  });
});
