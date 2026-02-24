import Database from 'better-sqlite3';

export function up(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL REFERENCES players(id),
      name TEXT NOT NULL,
      seed INTEGER NOT NULL,
      current_world_node_id TEXT,
      turn_number INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','abandoned')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS save_slots (
      id TEXT PRIMARY KEY,
      campaign_id TEXT REFERENCES campaigns(id),
      slot_number INTEGER NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      save_data TEXT,
      saved_at TEXT,
      UNIQUE(slot_number)
    );

    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id),
      name TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      xp INTEGER NOT NULL DEFAULT 0,
      hp INTEGER NOT NULL,
      max_hp INTEGER NOT NULL,
      ap INTEGER NOT NULL,
      max_ap INTEGER NOT NULL,
      ac INTEGER NOT NULL DEFAULT 0,
      healing_rate INTEGER NOT NULL DEFAULT 1,
      crit_chance INTEGER NOT NULL DEFAULT 0,
      melee_damage INTEGER NOT NULL DEFAULT 0,
      carry_weight INTEGER NOT NULL DEFAULT 0,
      sequence INTEGER NOT NULL DEFAULT 0,
      poison_resist INTEGER NOT NULL DEFAULT 0,
      radiation_resist INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS character_stats (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL UNIQUE REFERENCES characters(id),
      strength INTEGER NOT NULL CHECK(strength BETWEEN 1 AND 10),
      perception INTEGER NOT NULL CHECK(perception BETWEEN 1 AND 10),
      endurance INTEGER NOT NULL CHECK(endurance BETWEEN 1 AND 10),
      charisma INTEGER NOT NULL CHECK(charisma BETWEEN 1 AND 10),
      intelligence INTEGER NOT NULL CHECK(intelligence BETWEEN 1 AND 10),
      agility INTEGER NOT NULL CHECK(agility BETWEEN 1 AND 10),
      luck INTEGER NOT NULL CHECK(luck BETWEEN 1 AND 10)
    );

    CREATE TABLE IF NOT EXISTS skill_progress (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id),
      skill_name TEXT NOT NULL,
      base_value INTEGER NOT NULL DEFAULT 0,
      tag_bonus INTEGER NOT NULL DEFAULT 0,
      misc_bonus INTEGER NOT NULL DEFAULT 0,
      UNIQUE(character_id, skill_name)
    );

    CREATE TABLE IF NOT EXISTS perks (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id),
      perk_name TEXT NOT NULL,
      rank INTEGER NOT NULL DEFAULT 1,
      level_acquired INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id),
      item_template_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('weapon','armor','ammo','consumable','misc','quest')),
      quantity INTEGER NOT NULL DEFAULT 1,
      equipped INTEGER NOT NULL DEFAULT 0,
      properties_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS world_nodes (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id),
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('settlement','ruins','road','dungeon','wasteland','vault','camp')),
      description TEXT NOT NULL DEFAULT '',
      discovered INTEGER NOT NULL DEFAULT 0,
      properties_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS faction_relations (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id),
      faction_name TEXT NOT NULL,
      reputation INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'unknown' CHECK(status IN ('unknown','neutral','friendly','allied','hostile','enemy')),
      UNIQUE(campaign_id, faction_name)
    );

    CREATE TABLE IF NOT EXISTS quests (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id),
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','failed','abandoned')),
      current_stage_id TEXT,
      description TEXT NOT NULL DEFAULT '',
      properties_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quest_stages (
      id TEXT PRIMARY KEY,
      quest_id TEXT NOT NULL REFERENCES quests(id),
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','completed','failed')),
      stage_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_log (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id),
      event_type TEXT NOT NULL,
      description TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      turn_number INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS combat_encounters (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','victory','defeat','fled')),
      turn_number INTEGER NOT NULL DEFAULT 0,
      properties_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS combat_turns (
      id TEXT PRIMARY KEY,
      encounter_id TEXT NOT NULL REFERENCES combat_encounters(id),
      actor_id TEXT NOT NULL,
      actor_type TEXT NOT NULL CHECK(actor_type IN ('player','npc')),
      action_type TEXT NOT NULL CHECK(action_type IN ('move','attack','aimedAttack','useItem','reload','defend')),
      details_json TEXT NOT NULL DEFAULT '{}',
      turn_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS character_traits (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL REFERENCES characters(id),
      trait_name TEXT NOT NULL,
      UNIQUE(character_id, trait_name)
    );

    -- Processed action IDs for idempotency
    CREATE TABLE IF NOT EXISTS processed_actions (
      action_id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL,
      processed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_campaigns_player ON campaigns(player_id);
    CREATE INDEX IF NOT EXISTS idx_characters_campaign ON characters(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_event_log_campaign ON event_log(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_event_log_turn ON event_log(campaign_id, turn_number);
    CREATE INDEX IF NOT EXISTS idx_quests_campaign ON quests(campaign_id, status);
    CREATE INDEX IF NOT EXISTS idx_world_nodes_campaign ON world_nodes(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_character ON inventory_items(character_id);
    CREATE INDEX IF NOT EXISTS idx_combat_encounters_campaign ON combat_encounters(campaign_id);

    -- Schema version tracking
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO schema_migrations (version) VALUES (1);

    -- Pre-create 3 save slots
    INSERT OR IGNORE INTO save_slots (id, slot_number, name) VALUES
      ('slot-1', 1, 'Slot 1'),
      ('slot-2', 2, 'Slot 2'),
      ('slot-3', 3, 'Slot 3');
  `);
}
