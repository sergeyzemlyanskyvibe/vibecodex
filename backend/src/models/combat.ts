import { v4 as uuid } from 'uuid';
import { getDb } from '../db/database';
import { CombatEncounter, CombatTurn, CombatActionType, CombatStatus } from './types';
import { CombatParticipant } from '../rules/combat';

// ===== Encounter CRUD =====

export function createEncounter(
  campaignId: string,
  participants: CombatParticipant[],
  gridWidth: number = 12,
  gridHeight: number = 12,
): CombatEncounter {
  const db = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  const props = JSON.stringify({ participants, gridWidth, gridHeight, turnOrder: [], currentTurnIdx: 0 });

  db.prepare(`
    INSERT INTO combat_encounters (id, campaign_id, status, turn_number, properties_json, created_at)
    VALUES (?, ?, 'active', 0, ?, ?)
  `).run(id, campaignId, props, now);

  return { id, campaignId, status: 'active', turnNumber: 0, propertiesJson: props, createdAt: now };
}

export function getEncounter(encounterId: string): CombatEncounter | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM combat_encounters WHERE id = ?`).get(encounterId) as any;
  if (!row) return null;
  return mapEncounterRow(row);
}

export function getActiveEncounter(campaignId: string): CombatEncounter | null {
  const db = getDb();
  const row = db.prepare(
    `SELECT * FROM combat_encounters WHERE campaign_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1`
  ).get(campaignId) as any;
  if (!row) return null;
  return mapEncounterRow(row);
}

export function updateEncounterProps(encounterId: string, props: EncounterProps, turnNumber?: number): void {
  const db = getDb();
  const json = JSON.stringify(props);
  if (turnNumber !== undefined) {
    db.prepare(`UPDATE combat_encounters SET properties_json = ?, turn_number = ? WHERE id = ?`)
      .run(json, turnNumber, encounterId);
  } else {
    db.prepare(`UPDATE combat_encounters SET properties_json = ? WHERE id = ?`).run(json, encounterId);
  }
}

export function endEncounter(encounterId: string, status: CombatStatus): void {
  const db = getDb();
  db.prepare(`UPDATE combat_encounters SET status = ? WHERE id = ?`).run(status, encounterId);
}

// ===== Combat Turns =====

export function addCombatTurn(
  encounterId: string,
  actorId: string,
  actorType: 'player' | 'npc',
  actionType: CombatActionType,
  details: Record<string, unknown>,
  turnOrder: number,
): CombatTurn {
  const db = getDb();
  const id = uuid();
  const detailsJson = JSON.stringify(details);

  db.prepare(`
    INSERT INTO combat_turns (id, encounter_id, actor_id, actor_type, action_type, details_json, turn_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, encounterId, actorId, actorType, actionType, detailsJson, turnOrder);

  return { id, encounterId, actorId, actorType, actionType, detailsJson, turnOrder };
}

export function getEncounterTurns(encounterId: string): CombatTurn[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT * FROM combat_turns WHERE encounter_id = ? ORDER BY turn_order ASC`
  ).all(encounterId) as any[];
  return rows.map(r => ({
    id: r.id,
    encounterId: r.encounter_id,
    actorId: r.actor_id,
    actorType: r.actor_type,
    actionType: r.action_type,
    detailsJson: r.details_json,
    turnOrder: r.turn_order,
  }));
}

// ===== Encounter Properties =====

export interface EncounterProps {
  participants: CombatParticipant[];
  gridWidth: number;
  gridHeight: number;
  turnOrder: string[]; // participant IDs in initiative order
  currentTurnIdx: number;
}

export function getEncounterProps(encounter: CombatEncounter): EncounterProps {
  return JSON.parse(encounter.propertiesJson);
}

// ===== Helper =====

function mapEncounterRow(row: any): CombatEncounter {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    status: row.status as CombatStatus,
    turnNumber: row.turn_number,
    propertiesJson: row.properties_json,
    createdAt: row.created_at,
  };
}
