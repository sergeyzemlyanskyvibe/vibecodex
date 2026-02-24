// ===== SPECIAL Stats =====
export interface SpecialStats {
  strength: number;
  perception: number;
  endurance: number;
  charisma: number;
  intelligence: number;
  agility: number;
  luck: number;
}

export type SpecialStat = keyof SpecialStats;

// ===== Skills =====
export const SKILL_NAMES = [
  'smallGuns', 'bigGuns', 'energyWeapons',
  'unarmed', 'meleeWeapons', 'throwing',
  'firstAid', 'doctor',
  'sneak', 'lockpick', 'steal', 'traps',
  'science', 'repair',
  'speech', 'barter',
  'gambling', 'outdoorsman',
] as const;

export type SkillName = typeof SKILL_NAMES[number];

export interface SkillEntry {
  skillName: SkillName;
  baseValue: number;
  tagBonus: number;
  miscBonus: number;
  effectiveValue: number;
}

// ===== Traits =====
export const TRAIT_NAMES = [
  'bloodyMess', 'bruiser', 'chemReliant', 'chemResistant',
  'fastMetabolism', 'fastShot', 'finesse', 'gifted',
  'goodNatured', 'heavyHanded', 'jinxed', 'kamikaze',
  'nightPerson', 'oneHander', 'sexAppeal', 'skilled', 'smallFrame',
] as const;

export type TraitName = typeof TRAIT_NAMES[number];

// ===== Check Results =====
export type CheckResult = 'criticalSuccess' | 'success' | 'partialSuccess' | 'failure' | 'criticalFailure';

export interface CheckOutcome {
  result: CheckResult;
  roll: number;
  target: number;
  margin: number;
}

// ===== Character =====
export interface Character {
  id: string;
  campaignId: string;
  name: string;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  ac: number;
  healingRate: number;
  critChance: number;
  meleeDamage: number;
  carryWeight: number;
  sequence: number;
  poisonResist: number;
  radiationResist: number;
  createdAt: string;
}

export interface CharacterCreateInput {
  name: string;
  special: SpecialStats;
  tagSkills: [SkillName, SkillName, SkillName];
  traits: TraitName[];
}

// ===== Campaign =====
export interface Campaign {
  id: string;
  playerId: string;
  name: string;
  seed: number;
  currentWorldNodeId: string | null;
  turnNumber: number;
  status: 'active' | 'completed' | 'abandoned';
  createdAt: string;
  updatedAt: string;
}

// ===== Save Slot =====
export interface SaveSlot {
  id: string;
  campaignId: string | null;
  slotNumber: number;
  name: string;
  savedAt: string | null;
}

// ===== World =====
export type WorldNodeType = 'settlement' | 'ruins' | 'road' | 'dungeon' | 'wasteland' | 'vault' | 'camp';

export interface WorldNode {
  id: string;
  campaignId: string;
  name: string;
  type: WorldNodeType;
  description: string;
  discovered: boolean;
  propertiesJson: string;
}

// ===== Factions =====
export interface FactionRelation {
  id: string;
  campaignId: string;
  factionName: string;
  reputation: number;  // -100 to 100
  status: 'unknown' | 'neutral' | 'friendly' | 'allied' | 'hostile' | 'enemy';
}

// ===== Quests =====
export type QuestStatus = 'active' | 'completed' | 'failed' | 'abandoned';

export interface Quest {
  id: string;
  campaignId: string;
  name: string;
  type: string;
  status: QuestStatus;
  currentStageId: string | null;
  description: string;
  propertiesJson: string;
  createdAt: string;
}

export interface QuestStage {
  id: string;
  questId: string;
  name: string;
  description: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  stageOrder: number;
}

// ===== Event Log =====
export type EventType =
  | 'characterCreated' | 'sceneGenerated' | 'actionPerformed'
  | 'checkRolled' | 'combatStarted' | 'combatEnded'
  | 'questStarted' | 'questStageAdvanced' | 'questCompleted'
  | 'itemAcquired' | 'itemUsed' | 'levelUp'
  | 'reputationChanged' | 'worldNodeDiscovered'
  | 'campaignStarted' | 'gameSaved' | 'gameLoaded';

export interface EventLogEntry {
  id: string;
  campaignId: string;
  eventType: EventType;
  description: string;
  detailsJson: string;
  turnNumber: number;
  createdAt: string;
}

// ===== Combat =====
export type CombatStatus = 'active' | 'victory' | 'defeat' | 'fled';

export interface CombatEncounter {
  id: string;
  campaignId: string;
  status: CombatStatus;
  turnNumber: number;
  propertiesJson: string;
  createdAt: string;
}

export type CombatActionType = 'move' | 'attack' | 'aimedAttack' | 'useItem' | 'reload' | 'defend';

export interface CombatTurn {
  id: string;
  encounterId: string;
  actorId: string;
  actorType: 'player' | 'npc';
  actionType: CombatActionType;
  detailsJson: string;
  turnOrder: number;
}

// ===== Inventory =====
export type ItemType = 'weapon' | 'armor' | 'ammo' | 'consumable' | 'misc' | 'quest';

export interface InventoryItem {
  id: string;
  characterId: string;
  itemTemplateId: string;
  name: string;
  type: ItemType;
  quantity: number;
  equipped: boolean;
  propertiesJson: string;
}

// ===== Perk =====
export interface Perk {
  id: string;
  characterId: string;
  perkName: string;
  rank: number;
  levelAcquired: number;
}

// ===== Player =====
export interface Player {
  id: string;
  name: string;
  createdAt: string;
}

// ===== Action =====
export interface ActionRequest {
  actionId: string;
  campaignId: string;
  actionType: string;
  params: Record<string, unknown>;
}

export interface ActionResult {
  actionId: string;
  success: boolean;
  narrative: string;
  check?: CheckOutcome;
  consequences: {
    xpGained?: number;
    itemsGained?: Array<{ name: string; quantity: number }>;
    reputationChanges?: Array<{ faction: string; delta: number }>;
    hpChange?: number;
    worldChanges?: Array<{ nodeId: string; change: string }>;
  };
  availableActions: AvailableAction[];
}

export interface AvailableAction {
  id: string;
  label: string;
  type: string;
  requiresCheck?: { skill?: SkillName; stat?: SpecialStat; difficulty: number };
  description?: string;
}

// ===== Scene =====
export interface Scene {
  id: string;
  campaignId: string;
  narrative: string;
  location: string;
  availableActions: AvailableAction[];
  npcsPresent: string[];
}
