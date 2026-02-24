import { SkillName, SKILL_NAMES } from '../models/types';

/** XP required to reach a given level (Fallout 1/2 formula) */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  // Fallout formula: n*(n-1)*500
  return level * (level - 1) * 500;
}

/** Check if character can level up */
export function canLevelUp(currentXp: number, currentLevel: number): boolean {
  return currentXp >= xpForLevel(currentLevel + 1);
}

/** Calculate skill points per level */
export function skillPointsPerLevel(intelligence: number, skilledTrait: boolean): number {
  const base = 5 + (2 * intelligence);
  return skilledTrait ? base + 5 : base;
}

/** Check if character earns a perk at this level */
export function earnsPerkAtLevel(level: number, perkRate: number): boolean {
  return level > 1 && level % perkRate === 0;
}

/** Validate skill point allocation */
export function validateSkillPointAllocation(
  allocation: Partial<Record<SkillName, number>>,
  availablePoints: number,
): { valid: boolean; error?: string } {
  let total = 0;

  for (const [skill, points] of Object.entries(allocation)) {
    if (!SKILL_NAMES.includes(skill as SkillName)) {
      return { valid: false, error: `Unknown skill: ${skill}` };
    }
    if (!Number.isInteger(points) || (points as number) < 0) {
      return { valid: false, error: `Invalid points for ${skill}: ${points}` };
    }
    total += points as number;
  }

  if (total > availablePoints) {
    return { valid: false, error: `Allocated ${total} points but only ${availablePoints} available` };
  }

  return { valid: true };
}

/** XP rewards for various actions */
export const XP_REWARDS = {
  questComplete: 400,
  questStageComplete: 100,
  skillCheckSuccess: 25,
  skillCheckCritical: 50,
  combatKill: 0,  // calculated dynamically based on enemy level
  discovery: 50,
  speechSuccess: 30,
} as const;
