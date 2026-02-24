import { describe, it, expect } from 'vitest';
import { calculateAllSkills, validateTagSkills, calculateBaseSkillValue, TAG_SKILL_BONUS } from '../../src/rules/skills';
import { SpecialStats, SkillName } from '../../src/models/types';

describe('Skills System', () => {
  const stats: SpecialStats = {
    strength: 6, perception: 7, endurance: 5,
    charisma: 4, intelligence: 8, agility: 6, luck: 4,
  };

  describe('validateTagSkills', () => {
    it('should accept 3 unique valid skills', () => {
      expect(validateTagSkills(['smallGuns', 'speech', 'lockpick']).valid).toBe(true);
    });

    it('should reject fewer than 3 skills', () => {
      expect(validateTagSkills(['smallGuns', 'speech'] as any).valid).toBe(false);
    });

    it('should reject duplicate skills', () => {
      expect(validateTagSkills(['smallGuns', 'smallGuns', 'speech']).valid).toBe(false);
    });

    it('should reject unknown skill names', () => {
      expect(validateTagSkills(['smallGuns', 'speech', 'unknownSkill' as any]).valid).toBe(false);
    });
  });

  describe('calculateBaseSkillValue', () => {
    it('Small Guns = 5 + 4*AGI', () => {
      expect(calculateBaseSkillValue('smallGuns', stats)).toBe(5 + 4 * 6);
    });

    it('Speech = 5*CHA', () => {
      expect(calculateBaseSkillValue('speech', stats)).toBe(5 * 4);
    });

    it('Science = 4*INT', () => {
      expect(calculateBaseSkillValue('science', stats)).toBe(4 * 8);
    });
  });

  describe('calculateAllSkills', () => {
    it('should return all 18 skills', () => {
      const skills = calculateAllSkills(stats, ['smallGuns', 'speech', 'lockpick']);
      expect(skills).toHaveLength(18);
    });

    it('tag skills should get +20 bonus', () => {
      const skills = calculateAllSkills(stats, ['smallGuns', 'speech', 'lockpick']);
      const smallGuns = skills.find(s => s.skillName === 'smallGuns')!;
      expect(smallGuns.tagBonus).toBe(TAG_SKILL_BONUS);
      expect(smallGuns.effectiveValue).toBe(smallGuns.baseValue + TAG_SKILL_BONUS);
    });

    it('non-tag skills should have 0 tag bonus', () => {
      const skills = calculateAllSkills(stats, ['smallGuns', 'speech', 'lockpick']);
      const science = skills.find(s => s.skillName === 'science')!;
      expect(science.tagBonus).toBe(0);
      expect(science.effectiveValue).toBe(science.baseValue);
    });
  });
});
