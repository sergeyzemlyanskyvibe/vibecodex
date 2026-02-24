import { v4 as uuid } from 'uuid';
import { getDb } from '../db/database';
import {
  Character, CharacterCreateInput, SpecialStats, SkillEntry,
  SkillName, TraitName,
} from './types';
import { validateSpecial, calculateDerivedStats } from '../rules/special';
import { calculateAllSkills, validateTagSkills } from '../rules/skills';
import { validateTraits, applyTraitModifiers, applyGiftedBonus, getTraitSkillModifiers } from '../rules/traits';
import { canLevelUp, skillPointsPerLevel } from '../rules/progression';

export interface CreateCharacterResult {
  character: Character;
  special: SpecialStats;
  skills: SkillEntry[];
  traits: TraitName[];
}

export function createCharacter(campaignId: string, input: CharacterCreateInput): CreateCharacterResult {
  // Validate inputs
  const specialValidation = validateSpecial(input.special);
  if (!specialValidation.valid) throw new Error(specialValidation.error);

  const tagValidation = validateTagSkills(input.tagSkills);
  if (!tagValidation.valid) throw new Error(tagValidation.error);

  const traitValidation = validateTraits(input.traits);
  if (!traitValidation.valid) throw new Error(traitValidation.error);

  // Apply Gifted trait if selected
  let effectiveSpecial = { ...input.special };
  if (input.traits.includes('gifted')) {
    effectiveSpecial = applyGiftedBonus(effectiveSpecial);
  }

  // Calculate derived stats
  let derived = calculateDerivedStats(effectiveSpecial);
  derived = applyTraitModifiers(input.traits, derived, effectiveSpecial);

  // Calculate skills with trait modifiers
  const skills = calculateAllSkills(effectiveSpecial, input.tagSkills);
  const traitMods = getTraitSkillModifiers(input.traits);
  for (const skill of skills) {
    const mod = traitMods.get(skill.skillName) || 0;
    skill.miscBonus += mod;
    skill.effectiveValue += mod;
  }

  const db = getDb();
  const charId = uuid();
  const statsId = uuid();

  const character: Character = {
    id: charId,
    campaignId,
    name: input.name,
    level: 1,
    xp: 0,
    hp: derived.maxHp,
    maxHp: derived.maxHp,
    ap: derived.maxAp,
    maxAp: derived.maxAp,
    ac: derived.ac,
    healingRate: derived.healingRate,
    critChance: derived.critChance,
    meleeDamage: derived.meleeDamage,
    carryWeight: derived.carryWeight,
    sequence: derived.sequence,
    poisonResist: derived.poisonResist,
    radiationResist: derived.radiationResist,
    createdAt: new Date().toISOString(),
  };

  db.transaction(() => {
    // Insert character
    db.prepare(`
      INSERT INTO characters (id, campaign_id, name, level, xp, hp, max_hp, ap, max_ap,
        ac, healing_rate, crit_chance, melee_damage, carry_weight, sequence,
        poison_resist, radiation_resist)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      charId, campaignId, input.name, 1, 0,
      derived.maxHp, derived.maxHp, derived.maxAp, derived.maxAp,
      derived.ac, derived.healingRate, derived.critChance,
      derived.meleeDamage, derived.carryWeight, derived.sequence,
      derived.poisonResist, derived.radiationResist,
    );

    // Insert SPECIAL stats
    db.prepare(`
      INSERT INTO character_stats (id, character_id, strength, perception, endurance,
        charisma, intelligence, agility, luck)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      statsId, charId,
      effectiveSpecial.strength, effectiveSpecial.perception,
      effectiveSpecial.endurance, effectiveSpecial.charisma,
      effectiveSpecial.intelligence, effectiveSpecial.agility,
      effectiveSpecial.luck,
    );

    // Insert skills
    const insertSkill = db.prepare(`
      INSERT INTO skill_progress (id, character_id, skill_name, base_value, tag_bonus, misc_bonus)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const skill of skills) {
      insertSkill.run(uuid(), charId, skill.skillName, skill.baseValue, skill.tagBonus, skill.miscBonus);
    }

    // Insert traits
    const insertTrait = db.prepare(`
      INSERT INTO character_traits (id, character_id, trait_name) VALUES (?, ?, ?)
    `);
    for (const trait of input.traits) {
      insertTrait.run(uuid(), charId, trait);
    }

    // Give starter inventory
    const insertItem = db.prepare(`
      INSERT INTO inventory_items (id, character_id, item_template_id, name, type, quantity, equipped, properties_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertItem.run(uuid(), charId, 'knife', 'Knife', 'weapon', 1, 1, JSON.stringify({
      damage: { min: 1, max: 6 }, apCost: 3, range: 1, damageType: 'normal', skillRequired: 'meleeWeapons',
    }));
    insertItem.run(uuid(), charId, 'stimpak', 'Stimpak', 'consumable', 2, 0, JSON.stringify({
      healAmount: 10,
    }));
    insertItem.run(uuid(), charId, 'caps', 'Bottle Caps', 'misc', 50, 0, JSON.stringify({
      isCurrency: true,
    }));
  })();

  return { character, special: effectiveSpecial, skills, traits: input.traits };
}

export function getCharacterByCampaign(campaignId: string): Character | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM characters WHERE campaign_id = ?`).get(campaignId) as any;
  if (!row) return null;
  return mapCharacterRow(row);
}

export function getCharacterStats(characterId: string): SpecialStats | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM character_stats WHERE character_id = ?`).get(characterId) as any;
  if (!row) return null;
  return {
    strength: row.strength,
    perception: row.perception,
    endurance: row.endurance,
    charisma: row.charisma,
    intelligence: row.intelligence,
    agility: row.agility,
    luck: row.luck,
  };
}

export function getCharacterSkills(characterId: string): SkillEntry[] {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM skill_progress WHERE character_id = ?`).all(characterId) as any[];
  return rows.map(r => ({
    skillName: r.skill_name as SkillName,
    baseValue: r.base_value,
    tagBonus: r.tag_bonus,
    miscBonus: r.misc_bonus,
    effectiveValue: r.base_value + r.tag_bonus + r.misc_bonus,
  }));
}

export function getCharacterTraits(characterId: string): TraitName[] {
  const db = getDb();
  const rows = db.prepare(`SELECT trait_name FROM character_traits WHERE character_id = ?`).all(characterId) as any[];
  return rows.map(r => r.trait_name as TraitName);
}

export function updateCharacterHp(characterId: string, newHp: number): void {
  const db = getDb();
  db.prepare(`UPDATE characters SET hp = ? WHERE id = ?`).run(newHp, characterId);
}

export function addXp(characterId: string, amount: number): { newXp: number; leveledUp: boolean; newLevel: number } {
  const db = getDb();
  const char = db.prepare(`SELECT xp, level FROM characters WHERE id = ?`).get(characterId) as any;
  const newXp = char.xp + amount;

  // Check level up
  let newLevel = char.level;
  let leveledUp = false;
  while (canLevelUp(newXp, newLevel)) {
    newLevel++;
    leveledUp = true;
  }

  db.prepare(`UPDATE characters SET xp = ?, level = ? WHERE id = ?`).run(newXp, newLevel, characterId);
  return { newXp, leveledUp, newLevel };
}

export function getSkillPointsAvailable(characterId: string): number {
  const db = getDb();
  const char = db.prepare(`SELECT level FROM characters WHERE id = ?`).get(characterId) as any;
  if (!char) return 0;

  const stats = getCharacterStats(characterId);
  if (!stats) return 0;

  const traits = getCharacterTraits(characterId);
  const hasSkilledTrait = traits.includes('skilled' as TraitName);

  // Total points earned from all level-ups
  const pointsPerLvl = skillPointsPerLevel(stats.intelligence, hasSkilledTrait);
  const totalEarned = (char.level - 1) * pointsPerLvl;

  // Points already spent (stored as allocated_points in skill_progress)
  const spentRow = db.prepare(
    `SELECT COALESCE(SUM(allocated_points), 0) as spent FROM skill_progress WHERE character_id = ?`
  ).get(characterId) as any;
  const totalSpent = spentRow.spent || 0;

  return Math.max(0, totalEarned - totalSpent);
}

export function allocateSkillPoints(characterId: string, allocation: Record<string, number>): { success: boolean; error?: string } {
  const available = getSkillPointsAvailable(characterId);
  if (available <= 0) return { success: false, error: 'No skill points available' };

  const total = Object.values(allocation).reduce((sum, v) => sum + v, 0);
  if (total > available) return { success: false, error: `Only ${available} points available, tried to spend ${total}` };
  if (total <= 0) return { success: false, error: 'Must allocate at least 1 point' };

  const db = getDb();

  db.transaction(() => {
    for (const [skillName, points] of Object.entries(allocation)) {
      if (points <= 0) continue;
      // Add to allocated_points and misc_bonus (which feeds into effectiveValue)
      db.prepare(`
        UPDATE skill_progress
        SET allocated_points = allocated_points + ?, misc_bonus = misc_bonus + ?
        WHERE character_id = ? AND skill_name = ?
      `).run(points, points, characterId, skillName);
    }
  })();

  return { success: true };
}

function mapCharacterRow(row: any): Character {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    level: row.level,
    xp: row.xp,
    hp: row.hp,
    maxHp: row.max_hp,
    ap: row.ap,
    maxAp: row.max_ap,
    ac: row.ac,
    healingRate: row.healing_rate,
    critChance: row.crit_chance,
    meleeDamage: row.melee_damage,
    carryWeight: row.carry_weight,
    sequence: row.sequence,
    poisonResist: row.poison_resist,
    radiationResist: row.radiation_resist,
    createdAt: row.created_at,
  };
}
