import { SpecialStats, SpecialStat } from '../models/types';

/** Starting pool for SPECIAL: 5 base per stat + 5 bonus = 40 total */
export const SPECIAL_POOL = 40;
export const SPECIAL_MIN = 1;
export const SPECIAL_MAX = 10;
export const SPECIAL_DEFAULT = 5;

export const SPECIAL_STAT_NAMES: SpecialStat[] = [
  'strength', 'perception', 'endurance', 'charisma',
  'intelligence', 'agility', 'luck',
];

export function validateSpecial(stats: SpecialStats): { valid: boolean; error?: string } {
  const total = Object.values(stats).reduce((sum, v) => sum + v, 0);

  if (total !== SPECIAL_POOL) {
    return { valid: false, error: `SPECIAL total must be ${SPECIAL_POOL}, got ${total}` };
  }

  for (const [stat, value] of Object.entries(stats)) {
    if (!Number.isInteger(value)) {
      return { valid: false, error: `${stat} must be an integer` };
    }
    if (value < SPECIAL_MIN || value > SPECIAL_MAX) {
      return { valid: false, error: `${stat} must be between ${SPECIAL_MIN} and ${SPECIAL_MAX}, got ${value}` };
    }
  }

  return { valid: true };
}

/** Derived stats from SPECIAL (Fallout 1/2 formulas) */
export function calculateDerivedStats(special: SpecialStats) {
  const { strength, perception, endurance, charisma, intelligence, agility, luck } = special;

  return {
    maxHp: 15 + strength + (2 * endurance),
    maxAp: Math.floor(agility / 2) + 5,
    ac: agility,
    healingRate: Math.max(1, Math.floor(endurance / 3)),
    critChance: luck,
    meleeDamage: Math.max(1, strength - 5),
    carryWeight: 25 + (strength * 25),
    sequence: 2 * perception,
    poisonResist: endurance * 5,
    radiationResist: (endurance - 1) * 2,
    skillPointsPerLevel: 5 + (2 * intelligence),
    perkRate: 3,  // perk every 3 levels
  };
}

export function getDefaultSpecial(): SpecialStats {
  return {
    strength: SPECIAL_DEFAULT,
    perception: SPECIAL_DEFAULT,
    endurance: SPECIAL_DEFAULT,
    charisma: SPECIAL_DEFAULT,
    intelligence: SPECIAL_DEFAULT + 2,
    agility: SPECIAL_DEFAULT + 2,
    luck: SPECIAL_DEFAULT + 1,
  };
}
