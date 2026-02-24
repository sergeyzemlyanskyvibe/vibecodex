import { v4 as uuid } from 'uuid';
import { getDb } from '../db/database';
import { WorldNode, WorldNodeType, FactionRelation } from './types';

// ===== World Nodes =====

export function createWorldNode(
  campaignId: string,
  name: string,
  type: WorldNodeType,
  description: string,
  discovered: boolean = false,
  properties: Record<string, unknown> = {},
): WorldNode {
  const db = getDb();
  const id = uuid();
  const propertiesJson = JSON.stringify(properties);

  db.prepare(`
    INSERT INTO world_nodes (id, campaign_id, name, type, description, discovered, properties_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, campaignId, name, type, description, discovered ? 1 : 0, propertiesJson);

  return { id, campaignId, name, type, description, discovered, propertiesJson };
}

export function getWorldNodes(campaignId: string): WorldNode[] {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM world_nodes WHERE campaign_id = ?`).all(campaignId) as any[];
  return rows.map(mapWorldNodeRow);
}

export function getDiscoveredNodes(campaignId: string): WorldNode[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT * FROM world_nodes WHERE campaign_id = ? AND discovered = 1`
  ).all(campaignId) as any[];
  return rows.map(mapWorldNodeRow);
}

export function discoverNode(nodeId: string): void {
  const db = getDb();
  db.prepare(`UPDATE world_nodes SET discovered = 1 WHERE id = ?`).run(nodeId);
}

export function getWorldNode(nodeId: string): WorldNode | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM world_nodes WHERE id = ?`).get(nodeId) as any;
  if (!row) return null;
  return mapWorldNodeRow(row);
}

// ===== Factions =====

const STARTER_FACTIONS = [
  { name: 'Vault Dwellers', description: 'Survivors from the local Vault' },
  { name: 'Desert Rangers', description: 'Wasteland peacekeepers and scouts' },
  { name: 'Water Merchants', description: 'Control water trade routes' },
  { name: 'Brotherhood of Steel', description: 'Tech-hoarding military order' },
  { name: 'Hub Traders', description: 'Merchant caravans and trading companies' },
  { name: 'Khans', description: 'Raider tribe terrorizing settlements' },
  { name: 'Followers of the Apocalypse', description: 'Humanitarian scholars and healers' },
  { name: 'Children of the Cathedral', description: 'Mysterious religious cult' },
];

export function initializeStarterFactions(campaignId: string): FactionRelation[] {
  const db = getDb();
  const results: FactionRelation[] = [];

  const insert = db.prepare(`
    INSERT INTO faction_relations (id, campaign_id, faction_name, reputation, status)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const faction of STARTER_FACTIONS) {
    const id = uuid();
    insert.run(id, campaignId, faction.name, 0, 'unknown');
    results.push({
      id,
      campaignId,
      factionName: faction.name,
      reputation: 0,
      status: 'unknown',
    });
  }

  return results;
}

export function getFactionRelations(campaignId: string): FactionRelation[] {
  const db = getDb();
  const rows = db.prepare(`SELECT * FROM faction_relations WHERE campaign_id = ?`).all(campaignId) as any[];
  return rows.map(r => ({
    id: r.id,
    campaignId: r.campaign_id,
    factionName: r.faction_name,
    reputation: r.reputation,
    status: r.status,
  }));
}

export function updateFactionReputation(campaignId: string, factionName: string, delta: number): FactionRelation {
  const db = getDb();

  db.prepare(`
    UPDATE faction_relations SET reputation = MIN(100, MAX(-100, reputation + ?))
    WHERE campaign_id = ? AND faction_name = ?
  `).run(delta, campaignId, factionName);

  // Update status based on reputation
  const row = db.prepare(
    `SELECT * FROM faction_relations WHERE campaign_id = ? AND faction_name = ?`
  ).get(campaignId, factionName) as any;

  let status: string;
  if (row.reputation >= 60) status = 'allied';
  else if (row.reputation >= 20) status = 'friendly';
  else if (row.reputation >= -20) status = 'neutral';
  else if (row.reputation >= -60) status = 'hostile';
  else status = 'enemy';

  db.prepare(`UPDATE faction_relations SET status = ? WHERE id = ?`).run(status, row.id);

  return {
    id: row.id,
    campaignId: row.campaign_id,
    factionName: row.faction_name,
    reputation: row.reputation,
    status: status as any,
  };
}

// ===== Starter Region =====

export function initializeStarterRegion(campaignId: string): WorldNode[] {
  const nodes: WorldNode[] = [];

  nodes.push(createWorldNode(campaignId, 'Vault 13', 'vault',
    'Your home for the past years. The water chip has failed, and you must venture out into the wasteland.', true));
  nodes.push(createWorldNode(campaignId, 'Shady Sands', 'settlement',
    'A small farming community eking out an existence in the desert.', false));
  nodes.push(createWorldNode(campaignId, 'Vault 15', 'vault',
    'An abandoned vault, rumored to still hold pre-war technology.', false));
  nodes.push(createWorldNode(campaignId, 'Raiders Camp', 'camp',
    'A fortified encampment of the Khans raider tribe.', false));
  nodes.push(createWorldNode(campaignId, 'The Hub', 'settlement',
    'The largest trading center in the wasteland. All roads lead here.', false));
  nodes.push(createWorldNode(campaignId, 'Junktown', 'settlement',
    'A small walled town built from pre-war scrap and determination.', false));
  nodes.push(createWorldNode(campaignId, 'Necropolis', 'ruins',
    'A crumbling city inhabited by ghouls. Few outsiders are welcome.', false));
  nodes.push(createWorldNode(campaignId, 'Wasteland Road', 'road',
    'The dusty trails connecting settlements across the desert.', false));

  return nodes;
}

function mapWorldNodeRow(row: any): WorldNode {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    type: row.type,
    description: row.description,
    discovered: !!row.discovered,
    propertiesJson: row.properties_json,
  };
}
