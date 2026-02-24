import { TraitName, TRAIT_NAMES, SpecialStats } from '../models/types';

export const MAX_TRAITS = 2;

interface TraitDefinition {
  name: TraitName;
  label: string;
  description: string;
  benefits: string;
  penalties: string;
}

export const TRAIT_DEFINITIONS: TraitDefinition[] = [
  {
    name: 'bloodyMess',
    label: 'Bloody Mess',
    description: 'By some strange luck, people around you tend to die violently.',
    benefits: '+5% bonus to damage',
    penalties: 'More violent death animations (cosmetic)',
  },
  {
    name: 'bruiser',
    label: 'Bruiser',
    description: 'A little slower but a lot harder hitting.',
    benefits: '+2 Melee Damage',
    penalties: '-2 Action Points',
  },
  {
    name: 'chemReliant',
    label: 'Chem Reliant',
    description: 'Chems are twice as effective, but addiction rate doubles.',
    benefits: 'Double chem duration',
    penalties: 'Double addiction chance',
  },
  {
    name: 'chemResistant',
    label: 'Chem Resistant',
    description: 'Half the effect, but half the addiction risk.',
    benefits: 'Addiction chance halved',
    penalties: 'Chem duration halved',
  },
  {
    name: 'fastMetabolism',
    label: 'Fast Metabolism',
    description: 'Your body heals faster, but is less resistant to poison and radiation.',
    benefits: '+2 Healing Rate',
    penalties: 'Poison and Radiation Resistance = 0',
  },
  {
    name: 'fastShot',
    label: 'Fast Shot',
    description: 'You shoot faster, but cannot aim.',
    benefits: '-1 AP cost for ranged attacks',
    penalties: 'Cannot perform aimed shots',
  },
  {
    name: 'finesse',
    label: 'Finesse',
    description: 'More likely to cause critical hits, but your attacks are weaker.',
    benefits: '+10% Critical Chance',
    penalties: '-30% base damage',
  },
  {
    name: 'gifted',
    label: 'Gifted',
    description: 'You gain +1 to all stats, but fewer skill points.',
    benefits: '+1 to all SPECIAL stats',
    penalties: '-10% to all skills, -5 skill points per level',
  },
  {
    name: 'goodNatured',
    label: 'Good Natured',
    description: 'Better at non-combat skills, worse at combat.',
    benefits: '+15% to Speech, Barter, First Aid, Doctor, Repair',
    penalties: '-10% to Small Guns, Big Guns, Energy Weapons, Unarmed, Melee, Throwing',
  },
  {
    name: 'heavyHanded',
    label: 'Heavy Handed',
    description: 'More raw damage, fewer criticals.',
    benefits: '+4 Melee Damage',
    penalties: '-30% Critical Hit damage modifier',
  },
  {
    name: 'jinxed',
    label: 'Jinxed',
    description: 'Everyone has bad luck — including enemies.',
    benefits: 'Enemies fumble more often',
    penalties: 'You also fumble more often',
  },
  {
    name: 'kamikaze',
    label: 'Kamikaze',
    description: 'More attack power, but less defense.',
    benefits: '+5 Sequence',
    penalties: 'Armor Class = 0 (base)',
  },
  {
    name: 'nightPerson',
    label: 'Night Person',
    description: 'Gain stat bonuses at night, but suffer during the day.',
    benefits: '+1 Intelligence, +1 Perception at night',
    penalties: '-1 Intelligence, -1 Perception during day',
  },
  {
    name: 'oneHander',
    label: 'One Hander',
    description: 'Better with one-handed weapons, worse with two-handed.',
    benefits: '+20% accuracy with one-handed weapons',
    penalties: '-40% accuracy with two-handed weapons',
  },
  {
    name: 'sexAppeal',
    label: 'Sex Appeal',
    description: 'More persuasive to the opposite sex, but not same sex.',
    benefits: '+40 Speech with opposite sex NPCs',
    penalties: '-40 Speech with same sex NPCs',
  },
  {
    name: 'skilled',
    label: 'Skilled',
    description: 'More skill points, but slower perk progression.',
    benefits: '+5 skill points per level',
    penalties: 'Perk every 4 levels instead of 3',
  },
  {
    name: 'smallFrame',
    label: 'Small Frame',
    description: 'More agile, but carry less.',
    benefits: '+1 Agility',
    penalties: 'Carry Weight reduced by 25%',
  },
];

const TRAIT_MAP = new Map(TRAIT_DEFINITIONS.map(d => [d.name, d]));

export function getTraitDefinition(name: TraitName): TraitDefinition {
  const def = TRAIT_MAP.get(name);
  if (!def) throw new Error(`Unknown trait: ${name}`);
  return def;
}

export function validateTraits(traits: TraitName[]): { valid: boolean; error?: string } {
  if (traits.length > MAX_TRAITS) {
    return { valid: false, error: `Can select at most ${MAX_TRAITS} traits` };
  }

  const unique = new Set(traits);
  if (unique.size !== traits.length) {
    return { valid: false, error: 'Traits must be unique' };
  }

  // Mutually exclusive traits
  if (traits.includes('chemReliant') && traits.includes('chemResistant')) {
    return { valid: false, error: 'Chem Reliant and Chem Resistant are mutually exclusive' };
  }

  for (const trait of traits) {
    if (!TRAIT_NAMES.includes(trait)) {
      return { valid: false, error: `Unknown trait: ${trait}` };
    }
  }

  return { valid: true };
}

/** Apply trait modifiers to derived stats */
export function applyTraitModifiers(
  traits: TraitName[],
  derived: {
    maxHp: number; maxAp: number; ac: number; healingRate: number;
    critChance: number; meleeDamage: number; carryWeight: number;
    sequence: number; poisonResist: number; radiationResist: number;
    skillPointsPerLevel: number; perkRate: number;
  },
  special: SpecialStats,
): typeof derived {
  const result = { ...derived };

  for (const trait of traits) {
    switch (trait) {
      case 'bruiser':
        result.meleeDamage += 2;
        result.maxAp -= 2;
        break;
      case 'fastMetabolism':
        result.healingRate += 2;
        result.poisonResist = 0;
        result.radiationResist = 0;
        break;
      case 'finesse':
        result.critChance += 10;
        break;
      case 'gifted':
        result.skillPointsPerLevel -= 5;
        break;
      case 'heavyHanded':
        result.meleeDamage += 4;
        break;
      case 'kamikaze':
        result.sequence += 5;
        result.ac = 0;
        break;
      case 'skilled':
        result.skillPointsPerLevel += 5;
        result.perkRate = 4;
        break;
      case 'smallFrame':
        result.carryWeight = Math.floor(result.carryWeight * 0.75);
        break;
    }
  }

  return result;
}

/** Apply Gifted trait SPECIAL bonus */
export function applyGiftedBonus(special: SpecialStats): SpecialStats {
  return {
    strength: Math.min(10, special.strength + 1),
    perception: Math.min(10, special.perception + 1),
    endurance: Math.min(10, special.endurance + 1),
    charisma: Math.min(10, special.charisma + 1),
    intelligence: Math.min(10, special.intelligence + 1),
    agility: Math.min(10, special.agility + 1),
    luck: Math.min(10, special.luck + 1),
  };
}

/** Apply Good Natured / Gifted skill modifiers */
export function getTraitSkillModifiers(traits: TraitName[]): Map<string, number> {
  const mods = new Map<string, number>();

  if (traits.includes('goodNatured')) {
    const combatSkills = ['smallGuns', 'bigGuns', 'energyWeapons', 'unarmed', 'meleeWeapons', 'throwing'];
    const nonCombat = ['speech', 'barter', 'firstAid', 'doctor', 'repair'];
    for (const s of combatSkills) mods.set(s, (mods.get(s) || 0) - 10);
    for (const s of nonCombat) mods.set(s, (mods.get(s) || 0) + 15);
  }

  if (traits.includes('gifted')) {
    // -10% to all skills from Gifted
    const allSkills = [
      'smallGuns', 'bigGuns', 'energyWeapons', 'unarmed', 'meleeWeapons', 'throwing',
      'firstAid', 'doctor', 'sneak', 'lockpick', 'steal', 'traps',
      'science', 'repair', 'speech', 'barter', 'gambling', 'outdoorsman',
    ];
    for (const s of allSkills) mods.set(s, (mods.get(s) || 0) - 10);
  }

  return mods;
}
