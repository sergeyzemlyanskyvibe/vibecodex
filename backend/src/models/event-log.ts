import { v4 as uuid } from 'uuid';
import { getDb } from '../db/database';
import { EventLogEntry, EventType } from './types';

export function logEvent(
  campaignId: string,
  eventType: EventType,
  description: string,
  turnNumber: number,
  details: Record<string, unknown> = {},
): EventLogEntry {
  const db = getDb();
  const id = uuid();
  const detailsJson = JSON.stringify(details);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO event_log (id, campaign_id, event_type, description, details_json, turn_number, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, campaignId, eventType, description, detailsJson, turnNumber, now);

  return {
    id,
    campaignId,
    eventType,
    description,
    detailsJson,
    turnNumber,
    createdAt: now,
  };
}

export function getEventLog(campaignId: string, limit: number = 50, offset: number = 0): EventLogEntry[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT * FROM event_log WHERE campaign_id = ?
    ORDER BY turn_number DESC, created_at DESC
    LIMIT ? OFFSET ?
  `).all(campaignId, limit, offset) as any[];

  return rows.map(mapEventLogRow);
}

export function getEventsByType(campaignId: string, eventType: EventType): EventLogEntry[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT * FROM event_log WHERE campaign_id = ? AND event_type = ? ORDER BY turn_number DESC`
  ).all(campaignId, eventType) as any[];

  return rows.map(mapEventLogRow);
}

export function getRecentEvents(campaignId: string, count: number = 10): EventLogEntry[] {
  return getEventLog(campaignId, count, 0);
}

function mapEventLogRow(row: any): EventLogEntry {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    eventType: row.event_type as EventType,
    description: row.description,
    detailsJson: row.details_json,
    turnNumber: row.turn_number,
    createdAt: row.created_at,
  };
}
