import { SpecialStats, SkillName, SKILL_NAMES, SkillEntry } from '../models/types';

/** Tag skill bonus: +20 to base value */
export const TAG_SKILL_BONUS = 20;

/** Number of tag skills a character must pick */
export const TAG_SKILL_COUNT = 3;

interface SkillDefinition {
  name: SkillName;
  label: string;
  baseFormula: (s: SpecialStats) => number;
  governingStat: keyof SpecialStats;
}

/**
 * Skill base value formulas following Fallout 1/2 conventions.
 * Formula: base% = f(SPECIAL stats)
 */
export const SKILL_DEFINITIONS: SkillDefinition[] = [
  { name: 'smallGuns',      label: 'Small Guns',      governingStat: 'agility',      baseFormula: s => 5 + (4 * s.agility) },
  { name: 'bigGuns',        label: 'Big Guns',        governingStat: 'agility',      baseFormula: s => 2 * s.agility },
  { name: 'energyWeapons',  label: 'Energy Weapons',  governingStat: 'agility',      baseFormula: s => 2 * s.agility },
  { name: 'unarmed',        label: 'Unarmed',         governingStat: 'agility',      baseFormula: s => 30 + 2 * (s.agility + s.strength) },
  { name: 'meleeWeapons',   label: 'Melee Weapons',   governingStat: 'strength',     baseFormula: s => 20 + 2 * (s.agility + s.strength) },
  { name: 'throwing',       label: 'Throwing',        governingStat: 'agility',      baseFormula: s => 4 * s.agility },
  { name: 'firstAid',       label: 'First Aid',       governingStat: 'perception',   baseFormula: s => 2 * (s.perception + s.endurance) },
  { name: 'doctor',         label: 'Doctor',          governingStat: 'perception',   baseFormula: s => 5 + s.perception + s.intelligence },
  { name: 'sneak',          label: 'Sneak',           governingStat: 'agility',      baseFormula: s => 5 + 3 * s.agility },
  { name: 'lockpick',       label: 'Lockpick',        governingStat: 'perception',   baseFormula: s => 10 + s.perception + s.agility },
  { name: 'steal',          label: 'Steal',           governingStat: 'agility',      baseFormula: s => 3 * s.agility },
  { name: 'traps',          label: 'Traps',           governingStat: 'perception',   baseFormula: s => 10 + s.perception + s.agility },
  { name: 'science',        label: 'Science',         governingStat: 'intelligence', baseFormula: s => 4 * s.intelligence },
  { name: 'repair',         label: 'Repair',          governingStat: 'intelligence', baseFormula: s => 3 * s.intelligence },
  { name: 'speech',         label: 'Speech',          governingStat: 'charisma',     baseFormula: s => 5 * s.charisma },
  { name: 'barter',         label: 'Barter',          governingStat: 'charisma',     baseFormula: s => 4 * s.charisma },
  { name: 'gambling',       label: 'Gambling',        governingStat: 'luck',         baseFormula: s => 5 * s.luck },
  { name: 'outdoorsman',    label: 'Outdoorsman',     governingStat: 'endurance',    baseFormula: s => 2 * (s.endurance + s.intelligence) },
];

const SKILL_MAP = new Map(SKILL_DEFINITIONS.map(d => [d.name, d]));

export function getSkillDefinition(name: SkillName): SkillDefinition {
  const def = SKILL_MAP.get(name);
  if (!def) throw new Error(`Unknown skill: ${name}`);
  return def;
}

export function calculateBaseSkillValue(skillName: SkillName, special: SpecialStats): number {
  const def = getSkillDefinition(skillName);
  return def.baseFormula(special);
}

export function calculateAllSkills(
  special: SpecialStats,
  tagSkills: SkillName[],
): SkillEntry[] {
  return SKILL_NAMES.map(skillName => {
    const baseValue = calculateBaseSkillValue(skillName, special);
    const tagBonus = tagSkills.includes(skillName) ? TAG_SKILL_BONUS : 0;
    return {
      skillName,
      baseValue,
      tagBonus,
      miscBonus: 0,
      effectiveValue: baseValue + tagBonus,
    };
  });
}

export function validateTagSkills(tagSkills: SkillName[]): { valid: boolean; error?: string } {
  if (tagSkills.length !== TAG_SKILL_COUNT) {
    return { valid: false, error: `Must select exactly ${TAG_SKILL_COUNT} tag skills` };
  }

  const unique = new Set(tagSkills);
  if (unique.size !== tagSkills.length) {
    return { valid: false, error: 'Tag skills must be unique' };
  }

  for (const skill of tagSkills) {
    if (!SKILL_NAMES.includes(skill)) {
      return { valid: false, error: `Unknown skill: ${skill}` };
    }
  }

  return { valid: true };
}

export function getSkillLabel(name: SkillName): string {
  return getSkillDefinition(name).label;
}
