import { v4 as uuid } from 'uuid';
import { getDb } from '../db/database';
import { Quest, QuestStage, QuestStatus } from './types';

export function createQuest(
  campaignId: string,
  name: string,
  type: string,
  description: string,
  stages: Array<{ name: string; description: string }>,
  properties: Record<string, unknown> = {},
): Quest {
  const db = getDb();
  const questId = uuid();
  const propertiesJson = JSON.stringify(properties);

  db.transaction(() => {
    db.prepare(`
      INSERT INTO quests (id, campaign_id, name, type, status, description, properties_json)
      VALUES (?, ?, ?, ?, 'active', ?, ?)
    `).run(questId, campaignId, name, type, description, propertiesJson);

    const insertStage = db.prepare(`
      INSERT INTO quest_stages (id, quest_id, name, description, status, stage_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    let firstStageId: string | null = null;
    stages.forEach((stage, i) => {
      const stageId = uuid();
      if (i === 0) firstStageId = stageId;
      insertStage.run(stageId, questId, stage.name, stage.description, i === 0 ? 'active' : 'pending', i);
    });

    if (firstStageId) {
      db.prepare(`UPDATE quests SET current_stage_id = ? WHERE id = ?`).run(firstStageId, questId);
    }
  })();

  return {
    id: questId,
    campaignId,
    name,
    type,
    status: 'active',
    currentStageId: null,
    description,
    propertiesJson,
    createdAt: new Date().toISOString(),
  };
}

export function getActiveQuests(campaignId: string): Quest[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT * FROM quests WHERE campaign_id = ? AND status = 'active' ORDER BY created_at DESC`
  ).all(campaignId) as any[];
  return rows.map(mapQuestRow);
}

export function getQuest(questId: string): Quest | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM quests WHERE id = ?`).get(questId) as any;
  if (!row) return null;
  return mapQuestRow(row);
}

export function getQuestStages(questId: string): QuestStage[] {
  const db = getDb();
  const rows = db.prepare(
    `SELECT * FROM quest_stages WHERE quest_id = ? ORDER BY stage_order`
  ).all(questId) as any[];
  return rows.map(r => ({
    id: r.id,
    questId: r.quest_id,
    name: r.name,
    description: r.description,
    status: r.status,
    stageOrder: r.stage_order,
  }));
}

export function advanceQuestStage(questId: string): QuestStage | null {
  const db = getDb();

  return db.transaction(() => {
    // Complete current stage
    const quest = db.prepare(`SELECT current_stage_id FROM quests WHERE id = ?`).get(questId) as any;
    if (quest.current_stage_id) {
      db.prepare(`UPDATE quest_stages SET status = 'completed' WHERE id = ?`).run(quest.current_stage_id);
    }

    // Find next pending stage
    const next = db.prepare(`
      SELECT * FROM quest_stages WHERE quest_id = ? AND status = 'pending' ORDER BY stage_order LIMIT 1
    `).get(questId) as any;

    if (next) {
      db.prepare(`UPDATE quest_stages SET status = 'active' WHERE id = ?`).run(next.id);
      db.prepare(`UPDATE quests SET current_stage_id = ? WHERE id = ?`).run(next.id, questId);
      return { id: next.id, questId: next.quest_id, name: next.name, description: next.description, status: 'active' as const, stageOrder: next.stage_order };
    } else {
      // All stages complete
      db.prepare(`UPDATE quests SET status = 'completed', current_stage_id = NULL WHERE id = ?`).run(questId);
      return null;
    }
  })();
}

export function updateQuestStatus(questId: string, status: QuestStatus): void {
  const db = getDb();
  db.prepare(`UPDATE quests SET status = ? WHERE id = ?`).run(status, questId);
}

function mapQuestRow(row: any): Quest {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    name: row.name,
    type: row.type,
    status: row.status,
    currentStageId: row.current_stage_id,
    description: row.description,
    propertiesJson: row.properties_json,
    createdAt: row.created_at,
  };
}
