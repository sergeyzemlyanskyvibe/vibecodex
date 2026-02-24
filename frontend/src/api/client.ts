const API_BASE = 'http://localhost:3001';

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || `Request failed: ${res.status}`);
  }

  return data as T;
}

// ===== Characters =====
export function createCharacter(input: {
  characterName: string;
  campaignName?: string;
  special: Record<string, number>;
  tagSkills: [string, string, string];
  traits: string[];
}) {
  return request<any>('POST', '/characters', input);
}

export function getCharacter(campaignId: string) {
  return request<any>('GET', `/characters/${campaignId}`);
}

// ===== World =====
export function getWorldState(campaignId: string) {
  return request<any>('GET', `/world/state?campaignId=${campaignId}`);
}

// ===== Actions =====
export function performAction(input: {
  actionId: string;
  campaignId: string;
  actionType: string;
  params: Record<string, unknown>;
}) {
  return request<any>('POST', '/actions', input);
}

export function generateScene(campaignId: string) {
  return request<any>('POST', '/actions/scene', { campaignId });
}

// ===== Quests =====
export function getActiveQuests(campaignId: string) {
  return request<any>('GET', `/quests/active?campaignId=${campaignId}`);
}

// ===== Event Log =====
export function getEventLog(campaignId: string, limit = 50, offset = 0) {
  return request<any>('GET', `/log?campaignId=${campaignId}&limit=${limit}&offset=${offset}`);
}

// ===== Combat =====
export function startCombat(campaignId: string, enemyCount?: number) {
  return request<any>('POST', '/combat/start', { campaignId, enemyCount });
}

export function combatAction(input: {
  actionId: string;
  campaignId: string;
  encounterId: string;
  actionType: string;
  targetId?: string;
  targetPosition?: { x: number; y: number };
}) {
  return request<any>('POST', '/combat/actions', input);
}

export function fleeCombat(campaignId: string, encounterId: string) {
  return request<any>('POST', '/combat/flee', { campaignId, encounterId });
}

export function getCombatState(campaignId: string) {
  return request<any>('GET', `/combat/state?campaignId=${campaignId}`);
}

// ===== Skill Allocation =====
export function allocateSkillPoints(campaignId: string, allocation: Record<string, number>) {
  return request<{ skills: any[]; skillPointsAvailable: number }>('POST', `/characters/${campaignId}/skills`, { allocation });
}

// ===== Saves =====
export function getSaveSlots() {
  return request<any>('GET', '/saves');
}

export function saveGame(slotId: number, campaignId: string, name?: string) {
  return request<any>('POST', `/saves/${slotId}/save`, { campaignId, name });
}

export function loadGame(slotId: number) {
  return request<any>('POST', `/saves/${slotId}/load`, {});
}
