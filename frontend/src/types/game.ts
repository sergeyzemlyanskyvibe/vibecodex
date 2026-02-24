export interface SpecialStats {
  strength: number;
  perception: number;
  endurance: number;
  charisma: number;
  intelligence: number;
  agility: number;
  luck: number;
}

export interface SkillEntry {
  skillName: string;
  baseValue: number;
  tagBonus: number;
  miscBonus: number;
  effectiveValue: number;
}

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
  critChance: number;
  meleeDamage: number;
  carryWeight: number;
  sequence: number;
}

export interface Campaign {
  id: string;
  name: string;
  seed: number;
  turnNumber: number;
  status: string;
}

export interface AvailableAction {
  id: string;
  label: string;
  type: string;
  description?: string;
  requiresCheck?: { skill?: string; stat?: string; difficulty: number };
}

export interface Scene {
  id: string;
  campaignId: string;
  narrative: string;
  location: string;
  availableActions: AvailableAction[];
  npcsPresent: string[];
}

export interface EventLogEntry {
  id: string;
  eventType: string;
  description: string;
  detailsJson: string;
  turnNumber: number;
  createdAt: string;
}

export interface Quest {
  id: string;
  name: string;
  type: string;
  status: string;
  description: string;
  stages: QuestStage[];
}

export interface QuestStage {
  id: string;
  name: string;
  description: string;
  status: string;
  stageOrder: number;
}

export interface FactionRelation {
  factionName: string;
  reputation: number;
  status: string;
}

export interface SaveSlot {
  id: string;
  campaignId: string | null;
  slotNumber: number;
  name: string;
  savedAt: string | null;
}

export interface ActionResult {
  actionId: string;
  success: boolean;
  narrative: string;
  check?: {
    result: string;
    roll: number;
    target: number;
    margin: number;
  };
  consequences: {
    xpGained?: number;
    combatEncounterId?: string;
    reputationChanges?: Array<{ faction: string; delta: number }>;
    hpChange?: number;
    itemsGained?: Array<{ name: string; quantity: number }>;
  };
  availableActions: AvailableAction[];
}

export interface CheckOutcome {
  result: string;
  roll: number;
  target: number;
  margin: number;
}

export const SKILL_LABELS: Record<string, string> = {
  smallGuns: 'Small Guns', bigGuns: 'Big Guns', energyWeapons: 'Energy Weapons',
  unarmed: 'Unarmed', meleeWeapons: 'Melee Weapons', throwing: 'Throwing',
  firstAid: 'First Aid', doctor: 'Doctor',
  sneak: 'Sneak', lockpick: 'Lockpick', steal: 'Steal', traps: 'Traps',
  science: 'Science', repair: 'Repair',
  speech: 'Speech', barter: 'Barter', gambling: 'Gambling', outdoorsman: 'Outdoorsman',
};

export const TRAIT_INFO: Record<string, { label: string; description: string }> = {
  bloodyMess: { label: 'Bloody Mess', description: '+5% damage' },
  bruiser: { label: 'Bruiser', description: '+2 Melee Damage, -2 AP' },
  chemReliant: { label: 'Chem Reliant', description: 'Double chem duration, double addiction' },
  chemResistant: { label: 'Chem Resistant', description: 'Half addiction, half chem duration' },
  fastMetabolism: { label: 'Fast Metabolism', description: '+2 Healing Rate, no Poison/Rad Resist' },
  fastShot: { label: 'Fast Shot', description: '-1 AP ranged attacks, no aimed shots' },
  finesse: { label: 'Finesse', description: '+10% Crit Chance, -30% damage' },
  gifted: { label: 'Gifted', description: '+1 all SPECIAL, -10% skills, -5 skill pts/lvl' },
  goodNatured: { label: 'Good Natured', description: '+15% non-combat, -10% combat skills' },
  heavyHanded: { label: 'Heavy Handed', description: '+4 Melee Damage, -30% crit modifier' },
  jinxed: { label: 'Jinxed', description: 'Everyone fumbles more often' },
  kamikaze: { label: 'Kamikaze', description: '+5 Sequence, AC=0' },
  nightPerson: { label: 'Night Person', description: '+1 INT/PER at night, -1 during day' },
  oneHander: { label: 'One Hander', description: '+20% one-hand accuracy, -40% two-hand' },
  sexAppeal: { label: 'Sex Appeal', description: 'Speech bonus/penalty by NPC gender' },
  skilled: { label: 'Skilled', description: '+5 skill pts/lvl, perk every 4 levels' },
  smallFrame: { label: 'Small Frame', description: '+1 Agility, -25% carry weight' },
};

// ===== Combat Types =====

export type CombatActionType = 'move' | 'attack' | 'aimedAttack' | 'useItem' | 'reload' | 'defend';

export interface CombatParticipant {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  sequence: number;
  ac: number;
  attackSkill: number;
  weapon: { name: string; damage: { min: number; max: number }; range: number; apCost: number } | null;
  armor: { name: string; dt: number; dr: number } | null;
  luck: number;
  position: { x: number; y: number };
  isPlayer: boolean;
}

export interface CombatLogEntry {
  actor: string;
  action: string;
  result: string;
  details?: Record<string, unknown>;
}

export interface CombatState {
  encounterId: string;
  status: 'active' | 'victory' | 'defeat' | 'fled';
  roundNumber: number;
  gridWidth: number;
  gridHeight: number;
  participants: CombatParticipant[];
  turnOrder: string[];
  currentTurnIdx: number;
  currentActorId: string;
  isPlayerTurn: boolean;
  log: CombatLogEntry[];
}

export interface CombatActionResult {
  state: CombatState;
  playerAction: CombatLogEntry;
  npcActions: CombatLogEntry[];
  combatEnded: boolean;
  endResult?: 'victory' | 'defeat' | 'fled';
  xpGained?: number;
}

export const AP_COSTS: Record<CombatActionType, number> = {
  move: 1,
  attack: 5,
  aimedAttack: 6,
  useItem: 2,
  reload: 2,
  defend: 4,
};

export const ALL_SKILLS = [
  'smallGuns', 'bigGuns', 'energyWeapons', 'unarmed', 'meleeWeapons', 'throwing',
  'firstAid', 'doctor', 'sneak', 'lockpick', 'steal', 'traps',
  'science', 'repair', 'speech', 'barter', 'gambling', 'outdoorsman',
] as const;

export const ALL_TRAITS = [
  'bloodyMess', 'bruiser', 'chemReliant', 'chemResistant', 'fastMetabolism', 'fastShot',
  'finesse', 'gifted', 'goodNatured', 'heavyHanded', 'jinxed', 'kamikaze',
  'nightPerson', 'oneHander', 'sexAppeal', 'skilled', 'smallFrame',
] as const;
