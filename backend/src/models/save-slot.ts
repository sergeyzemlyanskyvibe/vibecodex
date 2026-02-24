import { getDb } from '../db/database';
import { SaveSlot } from './types';

export interface SaveData {
  campaignId: string;
  timestamp: string;
  turnNumber: number;
  characterSnapshot: Record<string, unknown>;
  worldSnapshot: Record<string, unknown>;
}

export function getSaveSlots(): SaveSlot[] {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM save_slots ORDER BY slot_number`).all() as any[];
  return rows.map(mapSaveSlotRow);
}

export function getSaveSlot(slotNumber: number): SaveSlot | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM save_slots WHERE slot_number = ?`).get(slotNumber) as any;
  if (!row) return null;
  return mapSaveSlotRow(row);
}

export function saveGame(slotNumber: number, campaignId: string, name: string): SaveSlot {
  const db = getDb();
  const now = new Date().toISOString();

  // Gather full campaign state as save data
  const campaign = db.prepare(`SELECT * FROM campaigns WHERE id = ?`).get(campaignId) as any;
  const character = db.prepare(`SELECT * FROM characters WHERE campaign_id = ?`).get(campaignId) as any;
  const stats = character ? db.prepare(`SELECT * FROM character_stats WHERE character_id = ?`).get(character.id) as any : null;
  const skills = character ? db.prepare(`SELECT * FROM skill_progress WHERE character_id = ?`).all(character.id) : [];
  const traits = character ? db.prepare(`SELECT * FROM character_traits WHERE character_id = ?`).all(character.id) : [];
  const inventory = character ? db.prepare(`SELECT * FROM inventory_items WHERE character_id = ?`).all(character.id) : [];
  const perks = character ? db.prepare(`SELECT * FROM perks WHERE character_id = ?`).all(character.id) : [];
  const worldNodes = db.prepare(`SELECT * FROM world_nodes WHERE campaign_id = ?`).all(campaignId);
  const factions = db.prepare(`SELECT * FROM faction_relations WHERE campaign_id = ?`).all(campaignId);
  const quests = db.prepare(`SELECT * FROM quests WHERE campaign_id = ?`).all(campaignId);
  const questStages = db.prepare(`
    SELECT qs.* FROM quest_stages qs JOIN quests q ON qs.quest_id = q.id WHERE q.campaign_id = ?
  `).all(campaignId);
  const eventLog = db.prepare(`SELECT * FROM event_log WHERE campaign_id = ?`).all(campaignId);

  const saveData = JSON.stringify({
    campaign, character, stats, skills, traits, inventory, perks,
    worldNodes, factions, quests, questStages, eventLog,
    savedAt: now,
  });

  db.prepare(`
    UPDATE save_slots SET campaign_id = ?, name = ?, save_data = ?, saved_at = ? WHERE slot_number = ?
  `).run(campaignId, name, saveData, now, slotNumber);

  return {
    id: `slot-${slotNumber}`,
    campaignId,
    slotNumber,
    name,
    savedAt: now,
  };
}

export function loadGame(slotNumber: number): any | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM save_slots WHERE slot_number = ?`).get(slotNumber) as any;
  if (!row || !row.save_data) return null;

  const saveData = JSON.parse(row.save_data);

  // Restore campaign state by clearing and re-inserting all data
  db.transaction(() => {
    const campaignId = saveData.campaign.id;

    // Clear existing data for this campaign
    // Detach save_slots FK reference before deleting campaign
    db.prepare(`UPDATE save_slots SET campaign_id = NULL WHERE campaign_id = ?`).run(campaignId);
    db.prepare(`DELETE FROM combat_turns WHERE encounter_id IN (SELECT id FROM combat_encounters WHERE campaign_id = ?)`).run(campaignId);
    db.prepare(`DELETE FROM combat_encounters WHERE campaign_id = ?`).run(campaignId);
    db.prepare(`DELETE FROM event_log WHERE campaign_id = ?`).run(campaignId);
    db.prepare(`DELETE FROM quest_stages WHERE quest_id IN (SELECT id FROM quests WHERE campaign_id = ?)`).run(campaignId);
    db.prepare(`DELETE FROM quests WHERE campaign_id = ?`).run(campaignId);
    db.prepare(`DELETE FROM faction_relations WHERE campaign_id = ?`).run(campaignId);
    db.prepare(`DELETE FROM world_nodes WHERE campaign_id = ?`).run(campaignId);

    const charRow = db.prepare(`SELECT id FROM characters WHERE campaign_id = ?`).get(campaignId) as any;
    if (charRow) {
      db.prepare(`DELETE FROM inventory_items WHERE character_id = ?`).run(charRow.id);
      db.prepare(`DELETE FROM perks WHERE character_id = ?`).run(charRow.id);
      db.prepare(`DELETE FROM skill_progress WHERE character_id = ?`).run(charRow.id);
      db.prepare(`DELETE FROM character_traits WHERE character_id = ?`).run(charRow.id);
      db.prepare(`DELETE FROM character_stats WHERE character_id = ?`).run(charRow.id);
      db.prepare(`DELETE FROM characters WHERE id = ?`).run(charRow.id);
    }

    db.prepare(`DELETE FROM campaigns WHERE id = ?`).run(campaignId);
    db.prepare(`DELETE FROM processed_actions WHERE campaign_id = ?`).run(campaignId);

    // Re-insert everything from save data
    const c = saveData.campaign;
    db.prepare(`
      INSERT INTO campaigns (id, player_id, name, seed, current_world_node_id, turn_number, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(c.id, c.player_id, c.name, c.seed, c.current_world_node_id, c.turn_number, c.status, c.created_at, c.updated_at);

    if (saveData.character) {
      const ch = saveData.character;
      db.prepare(`
        INSERT INTO characters (id, campaign_id, name, level, xp, hp, max_hp, ap, max_ap,
          ac, healing_rate, crit_chance, melee_damage, carry_weight, sequence, poison_resist, radiation_resist)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(ch.id, ch.campaign_id, ch.name, ch.level, ch.xp, ch.hp, ch.max_hp, ch.ap, ch.max_ap,
        ch.ac, ch.healing_rate, ch.crit_chance, ch.melee_damage, ch.carry_weight, ch.sequence,
        ch.poison_resist, ch.radiation_resist);

      if (saveData.stats) {
        const s = saveData.stats;
        db.prepare(`
          INSERT INTO character_stats (id, character_id, strength, perception, endurance, charisma, intelligence, agility, luck)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(s.id, s.character_id, s.strength, s.perception, s.endurance, s.charisma, s.intelligence, s.agility, s.luck);
      }

      for (const sk of saveData.skills) {
        db.prepare(`INSERT INTO skill_progress (id, character_id, skill_name, base_value, tag_bonus, misc_bonus) VALUES (?, ?, ?, ?, ?, ?)`)
          .run(sk.id, sk.character_id, sk.skill_name, sk.base_value, sk.tag_bonus, sk.misc_bonus);
      }

      for (const t of saveData.traits) {
        db.prepare(`INSERT INTO character_traits (id, character_id, trait_name) VALUES (?, ?, ?)`)
          .run(t.id, t.character_id, t.trait_name);
      }

      for (const item of saveData.inventory) {
        db.prepare(`INSERT INTO inventory_items (id, character_id, item_template_id, name, type, quantity, equipped, properties_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(item.id, item.character_id, item.item_template_id, item.name, item.type, item.quantity, item.equipped, item.properties_json);
      }

      for (const p of saveData.perks) {
        db.prepare(`INSERT INTO perks (id, character_id, perk_name, rank, level_acquired) VALUES (?, ?, ?, ?, ?)`)
          .run(p.id, p.character_id, p.perk_name, p.rank, p.level_acquired);
      }
    }

    for (const wn of saveData.worldNodes) {
      db.prepare(`INSERT INTO world_nodes (id, campaign_id, name, type, description, discovered, properties_json) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(wn.id, wn.campaign_id, wn.name, wn.type, wn.description, wn.discovered, wn.properties_json);
    }

    for (const f of saveData.factions) {
      db.prepare(`INSERT INTO faction_relations (id, campaign_id, faction_name, reputation, status) VALUES (?, ?, ?, ?, ?)`)
        .run(f.id, f.campaign_id, f.faction_name, f.reputation, f.status);
    }

    for (const q of saveData.quests) {
      db.prepare(`INSERT INTO quests (id, campaign_id, name, type, status, current_stage_id, description, properties_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(q.id, q.campaign_id, q.name, q.type, q.status, q.current_stage_id, q.description, q.properties_json, q.created_at);
    }

    for (const qs of saveData.questStages) {
      db.prepare(`INSERT INTO quest_stages (id, quest_id, name, description, status, stage_order) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(qs.id, qs.quest_id, qs.name, qs.description, qs.status, qs.stage_order);
    }

    for (const e of saveData.eventLog) {
      db.prepare(`INSERT INTO event_log (id, campaign_id, event_type, description, details_json, turn_number, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(e.id, e.campaign_id, e.event_type, e.description, e.details_json, e.turn_number, e.created_at);
    }
  })();

  return saveData;
}

function mapSaveSlotRow(row: any): SaveSlot {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    slotNumber: row.slot_number,
    name: row.name,
    savedAt: row.saved_at,
  };
}
