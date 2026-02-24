import { v4 as uuid } from 'uuid';
import { getDb } from '../db/database';
import { Campaign } from './types';

export function createCampaign(playerId: string, name: string, seed: number): Campaign {
  const db = getDb();
  const id = uuid();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO campaigns (id, player_id, name, seed, turn_number, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 0, 'active', ?, ?)
  `).run(id, playerId, name, seed, now, now);

  return {
    id,
    playerId,
    name,
    seed,
    currentWorldNodeId: null,
    turnNumber: 0,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

export function getCampaign(id: string): Campaign | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM campaigns WHERE id = ?`).get(id) as any;
  if (!row) return null;
  return mapCampaignRow(row);
}

export function getActiveCampaigns(playerId: string): Campaign[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT * FROM campaigns WHERE player_id = ? AND status = 'active' ORDER BY updated_at DESC`
  ).all(playerId) as any[];
  return rows.map(mapCampaignRow);
}

export function advanceTurn(campaignId: string): number {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE campaigns SET turn_number = turn_number + 1, updated_at = ? WHERE id = ?
  `).run(now, campaignId);

  const row = db.prepare(`SELECT turn_number FROM campaigns WHERE id = ?`).get(campaignId) as any;
  return row.turn_number;
}

export function setCurrentWorldNode(campaignId: string, nodeId: string): void {
  const db = getDb();
  db.prepare(`UPDATE campaigns SET current_world_node_id = ?, updated_at = ? WHERE id = ?`)
    .run(nodeId, new Date().toISOString(), campaignId);
}

function mapCampaignRow(row: any): Campaign {
  return {
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    seed: row.seed,
    currentWorldNodeId: row.current_world_node_id,
    turnNumber: row.turn_number,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
