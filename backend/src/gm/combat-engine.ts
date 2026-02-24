import { v4 as uuid } from 'uuid';
import { SeededRNG } from '../rules/rng';
import {
  CombatParticipant, WeaponStats, ArmorStats,
  AP_COSTS, resolveAttack, calculateInitiative,
  getDistance, canPerformAction, spendAP, calculateCombatXP, AttackResult,
} from '../rules/combat';
import {
  createEncounter, getEncounter, getEncounterProps, updateEncounterProps,
  endEncounter, addCombatTurn, EncounterProps,
} from '../models/combat';
import { getCharacterByCampaign, getCharacterStats, getCharacterSkills, addXp, updateCharacterHp } from '../models/character';
import { getCampaign } from '../models/campaign';
import { logEvent } from '../models/event-log';
import { CombatActionType } from '../models/types';

// ===== Grid Constants =====
const GRID_W = 12;
const GRID_H = 12;

// ===== Enemy Templates =====
export interface EnemyTemplate {
  name: string;
  level: number;
  hp: number;
  ap: number;
  ac: number;
  sequence: number;
  attackSkill: number;
  luck: number;
  weapon: WeaponStats;
  armor: ArmorStats | null;
  xpReward: number;
}

const ENEMY_TEMPLATES: EnemyTemplate[] = [
  {
    name: 'Radscorpion',
    level: 3, hp: 26, ap: 7, ac: 4, sequence: 10, attackSkill: 55, luck: 5,
    weapon: { name: 'Pincers', damage: { min: 3, max: 10 }, apCost: 5, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'unarmed', damageType: 'normal' },
    armor: { name: 'Chitin', dt: 2, dr: 10 },
    xpReward: 75,
  },
  {
    name: 'Raider',
    level: 2, hp: 20, ap: 7, ac: 5, sequence: 8, attackSkill: 50, luck: 4,
    weapon: { name: '10mm Pistol', damage: { min: 5, max: 12 }, apCost: 5, range: 8, ammoType: '10mm', ammoPerShot: 1, skillRequired: 'smallGuns', damageType: 'normal' },
    armor: { name: 'Leather Armor', dt: 2, dr: 15 },
    xpReward: 50,
  },
  {
    name: 'Raider Melee',
    level: 2, hp: 22, ap: 8, ac: 4, sequence: 9, attackSkill: 55, luck: 4,
    weapon: { name: 'Spear', damage: { min: 3, max: 12 }, apCost: 4, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'meleeWeapons', damageType: 'normal' },
    armor: { name: 'Leather Jacket', dt: 1, dr: 10 },
    xpReward: 50,
  },
  {
    name: 'Giant Rat',
    level: 1, hp: 10, ap: 6, ac: 3, sequence: 6, attackSkill: 40, luck: 3,
    weapon: { name: 'Bite', damage: { min: 1, max: 4 }, apCost: 4, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'unarmed', damageType: 'normal' },
    armor: null,
    xpReward: 25,
  },
  {
    name: 'Mole Rat',
    level: 2, hp: 16, ap: 7, ac: 3, sequence: 7, attackSkill: 45, luck: 3,
    weapon: { name: 'Claws', damage: { min: 2, max: 6 }, apCost: 4, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'unarmed', damageType: 'normal' },
    armor: { name: 'Tough Hide', dt: 1, dr: 5 },
    xpReward: 40,
  },
  {
    name: 'Super Mutant',
    level: 5, hp: 55, ap: 8, ac: 5, sequence: 6, attackSkill: 60, luck: 5,
    weapon: { name: 'Sledgehammer', damage: { min: 4, max: 16 }, apCost: 5, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'meleeWeapons', damageType: 'normal' },
    armor: { name: 'Mutant Armor', dt: 4, dr: 25 },
    xpReward: 150,
  },
  {
    name: 'Gecko',
    level: 1, hp: 8, ap: 5, ac: 2, sequence: 5, attackSkill: 35, luck: 3,
    weapon: { name: 'Bite', damage: { min: 1, max: 3 }, apCost: 4, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'unarmed', damageType: 'normal' },
    armor: null,
    xpReward: 20,
  },
  {
    name: 'Mantis',
    level: 2, hp: 14, ap: 8, ac: 6, sequence: 12, attackSkill: 50, luck: 4,
    weapon: { name: 'Forearms', damage: { min: 2, max: 8 }, apCost: 4, range: 1, ammoType: null, ammoPerShot: 0, skillRequired: 'unarmed', damageType: 'normal' },
    armor: { name: 'Exoskeleton', dt: 1, dr: 10 },
    xpReward: 45,
  },
];

// ===== Start Combat =====

export interface StartCombatResult {
  encounterId: string;
  state: CombatState;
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

export interface CombatLogEntry {
  actor: string;
  action: string;
  result: string;
  details?: Record<string, unknown>;
}

export function startCombat(campaignId: string, rng: SeededRNG, enemyCount?: number): StartCombatResult {
  const campaign = getCampaign(campaignId);
  if (!campaign) throw new Error(`Campaign not found: ${campaignId}`);

  const character = getCharacterByCampaign(campaignId);
  if (!character) throw new Error(`No character in campaign: ${campaignId}`);

  const stats = getCharacterStats(character.id);
  if (!stats) throw new Error(`No stats for character: ${character.id}`);

  const skills = getCharacterSkills(character.id);
  const combatSkill = skills.find(s => s.skillName === 'smallGuns')?.effectiveValue
    || skills.find(s => s.skillName === 'meleeWeapons')?.effectiveValue
    || 30;

  // Build player participant
  const playerWeapon: WeaponStats = {
    name: 'Knife', damage: { min: 1, max: 6 }, apCost: 3,
    range: 1, ammoType: null, ammoPerShot: 0,
    skillRequired: 'meleeWeapons', damageType: 'normal',
  };

  const player: CombatParticipant = {
    id: character.id,
    name: character.name,
    hp: character.hp,
    maxHp: character.maxHp,
    ap: character.maxAp,
    maxAp: character.maxAp,
    sequence: character.sequence,
    ac: character.ac,
    attackSkill: combatSkill,
    weapon: playerWeapon,
    armor: null,
    luck: stats.luck,
    position: { x: 1, y: Math.floor(GRID_H / 2) },
    isPlayer: true,
  };

  // Generate enemies
  const count = enemyCount ?? rng.nextInt(1, 3);
  const enemies: CombatParticipant[] = [];

  for (let i = 0; i < count; i++) {
    // Pick template weighted by player level
    const suitableTemplates = ENEMY_TEMPLATES.filter(
      t => t.level <= character.level + 2 && t.level >= Math.max(1, character.level - 2)
    );
    const template = rng.pick(suitableTemplates.length > 0 ? suitableTemplates : ENEMY_TEMPLATES.slice(0, 4));

    const enemyId = uuid();
    enemies.push({
      id: enemyId,
      name: count > 1 ? `${template.name} ${String.fromCharCode(65 + i)}` : template.name,
      hp: template.hp,
      maxHp: template.hp,
      ap: template.ap,
      maxAp: template.ap,
      sequence: template.sequence,
      ac: template.ac,
      attackSkill: template.attackSkill,
      weapon: template.weapon,
      armor: template.armor,
      luck: template.luck,
      position: { x: GRID_W - 2, y: Math.max(1, Math.min(GRID_H - 2, Math.floor(GRID_H / 2) - count + 1 + i * 2)) },
      isPlayer: false,
    });
  }

  const participants = [player, ...enemies];

  // Calculate initiative
  const ordered = calculateInitiative(participants, rng);
  const turnOrder = ordered.map(p => p.id);

  // Create encounter in DB
  const encounter = createEncounter(campaignId, participants, GRID_W, GRID_H);

  // Store turn order
  const props: EncounterProps = {
    participants,
    gridWidth: GRID_W,
    gridHeight: GRID_H,
    turnOrder,
    currentTurnIdx: 0,
  };
  updateEncounterProps(encounter.id, props, 1);

  // Log
  logEvent(campaignId, 'combatStarted',
    `Combat started: ${enemies.map(e => e.name).join(', ')} appeared!`,
    campaign.turnNumber,
    { encounterId: encounter.id, enemyCount: count },
  );

  const state = buildCombatState(encounter.id, props, 1, []);
  return { encounterId: encounter.id, state };
}

// ===== Process Player Action =====

export interface PlayerActionInput {
  encounterId: string;
  actionType: CombatActionType;
  targetId?: string;
  targetPosition?: { x: number; y: number };
}

export interface PlayerActionResult {
  state: CombatState;
  playerAction: CombatLogEntry;
  npcActions: CombatLogEntry[];
  combatEnded: boolean;
  endResult?: 'victory' | 'defeat' | 'fled';
  xpGained?: number;
}

export function processPlayerAction(
  campaignId: string,
  input: PlayerActionInput,
  rng: SeededRNG,
): PlayerActionResult {
  const encounter = getEncounter(input.encounterId);
  if (!encounter) throw new Error(`Encounter not found: ${input.encounterId}`);
  if (encounter.status !== 'active') throw new Error(`Combat already ended: ${encounter.status}`);

  const props = getEncounterProps(encounter);
  const participants = props.participants;

  // Find player
  const playerIdx = participants.findIndex(p => p.isPlayer);
  if (playerIdx === -1) throw new Error('No player in combat');
  let player = participants[playerIdx];

  const log: CombatLogEntry[] = [];
  let turnCounter = encounter.turnNumber;

  // Validate it's player's turn
  const currentActorId = props.turnOrder[props.currentTurnIdx];
  if (currentActorId !== player.id) {
    throw new Error('Not your turn');
  }

  // Process player action
  const playerEntry = resolveAction(player, participants, input, rng);
  log.push(playerEntry.logEntry);

  // Update participant state after player action
  if (playerEntry.updatedActor) {
    participants[playerIdx] = playerEntry.updatedActor;
    player = playerEntry.updatedActor;
  }
  if (playerEntry.updatedTarget !== undefined && playerEntry.targetIdx !== undefined) {
    participants[playerEntry.targetIdx] = playerEntry.updatedTarget;
  }

  // Record turn
  addCombatTurn(input.encounterId, player.id, 'player', input.actionType,
    playerEntry.logEntry.details || {}, turnCounter);

  // Check combat end after player action
  let endResult = checkCombatEnd(participants);
  if (endResult) {
    return finalizeCombat(campaignId, encounter.id, props, participants, turnCounter, log, [playerEntry.logEntry], endResult, rng);
  }

  // Advance turn index
  let turnIdx = advanceTurnIndex(props.turnOrder, props.currentTurnIdx, participants);

  // Process NPC turns
  const npcActions: CombatLogEntry[] = [];
  while (true) {
    const actorId = props.turnOrder[turnIdx];
    const actor = participants.find(p => p.id === actorId);

    if (!actor || actor.hp <= 0) {
      turnIdx = advanceTurnIndex(props.turnOrder, turnIdx, participants);
      // Check if we looped back to player
      if (props.turnOrder[turnIdx] === player.id) break;
      continue;
    }

    if (actor.isPlayer) break; // Back to player turn

    // Reset AP for new round
    const actorIdx = participants.findIndex(p => p.id === actor.id);
    participants[actorIdx] = { ...actor, ap: actor.maxAp };
    const refreshedActor = participants[actorIdx];

    // NPC AI
    const npcResult = runNpcTurn(refreshedActor, participants, rng);
    npcActions.push(...npcResult.logEntries);

    // Apply updates
    participants[actorIdx] = npcResult.updatedActor;
    for (const update of npcResult.targetUpdates) {
      const tIdx = participants.findIndex(p => p.id === update.id);
      if (tIdx !== -1) participants[tIdx] = update;
    }

    for (const entry of npcResult.logEntries) {
      turnCounter++;
      addCombatTurn(input.encounterId, actor.id, 'npc', (entry.action as CombatActionType) || 'attack',
        entry.details || {}, turnCounter);
    }

    // Check end after NPC action
    endResult = checkCombatEnd(participants);
    if (endResult) {
      return finalizeCombat(campaignId, encounter.id, props, participants, turnCounter,
        [...log, ...npcActions], [playerEntry.logEntry], endResult, rng);
    }

    turnIdx = advanceTurnIndex(props.turnOrder, turnIdx, participants);
    if (props.turnOrder[turnIdx] === player.id) break;
  }

  // New round: reset player AP
  const pIdx = participants.findIndex(p => p.isPlayer);
  participants[pIdx] = { ...participants[pIdx], ap: participants[pIdx].maxAp };
  turnCounter++;

  // Save state
  const newProps: EncounterProps = {
    ...props,
    participants,
    currentTurnIdx: turnIdx,
  };
  updateEncounterProps(encounter.id, newProps, turnCounter);

  return {
    state: buildCombatState(encounter.id, newProps, turnCounter, [...log, ...npcActions]),
    playerAction: playerEntry.logEntry,
    npcActions,
    combatEnded: false,
  };
}

// ===== Flee Combat =====

export function fleeCombat(campaignId: string, encounterId: string, rng: SeededRNG): PlayerActionResult {
  const encounter = getEncounter(encounterId);
  if (!encounter || encounter.status !== 'active') throw new Error('No active encounter');

  const props = getEncounterProps(encounter);
  const log: CombatLogEntry[] = [{ actor: 'Player', action: 'flee', result: 'You fled from combat!' }];

  endEncounter(encounterId, 'fled');

  const campaign = getCampaign(campaignId);
  logEvent(campaignId, 'combatEnded', 'Player fled from combat', campaign?.turnNumber || 0, {
    encounterId, result: 'fled',
  });

  return {
    state: { ...buildCombatState(encounterId, props, encounter.turnNumber, log), status: 'fled' },
    playerAction: log[0],
    npcActions: [],
    combatEnded: true,
    endResult: 'fled',
  };
}

// ===== Get Current State =====

export function getCombatState(encounterId: string): CombatState | null {
  const encounter = getEncounter(encounterId);
  if (!encounter) return null;
  const props = getEncounterProps(encounter);
  return buildCombatState(encounter.id, props, encounter.turnNumber, []);
}

// ===== Internal: Action Resolution =====

interface ActionResolution {
  logEntry: CombatLogEntry;
  updatedActor: CombatParticipant;
  updatedTarget?: CombatParticipant;
  targetIdx?: number;
}

function resolveAction(
  actor: CombatParticipant,
  participants: CombatParticipant[],
  input: PlayerActionInput,
  rng: SeededRNG,
): ActionResolution {
  switch (input.actionType) {
    case 'move': {
      if (!input.targetPosition) throw new Error('Move requires targetPosition');
      const dist = getDistance(actor.position, input.targetPosition);
      const moveCost = dist * AP_COSTS.move;
      if (actor.ap < moveCost) throw new Error(`Not enough AP: need ${moveCost}, have ${actor.ap}`);
      // Check destination is not occupied
      const occupied = participants.some(p =>
        p.id !== actor.id && p.hp > 0 &&
        p.position.x === input.targetPosition!.x && p.position.y === input.targetPosition!.y
      );
      if (occupied) throw new Error('Destination is occupied');
      // Validate within grid
      if (input.targetPosition.x < 0 || input.targetPosition.x >= GRID_W ||
          input.targetPosition.y < 0 || input.targetPosition.y >= GRID_H) {
        throw new Error('Position out of bounds');
      }

      const updated = { ...actor, ap: actor.ap - moveCost, position: input.targetPosition };
      return {
        logEntry: { actor: actor.name, action: 'move', result: `Moved to (${input.targetPosition.x},${input.targetPosition.y})`, details: { from: actor.position, to: input.targetPosition, apSpent: moveCost } },
        updatedActor: updated,
      };
    }

    case 'attack':
    case 'aimedAttack': {
      if (!input.targetId) throw new Error('Attack requires targetId');
      const apKey = input.actionType === 'aimedAttack' ? 'aimedAttack' : 'attack';
      if (!canPerformAction(actor, apKey)) throw new Error(`Not enough AP for ${input.actionType}`);

      const targetIdx = participants.findIndex(p => p.id === input.targetId);
      if (targetIdx === -1) throw new Error('Target not found');
      const target = participants[targetIdx];
      if (target.hp <= 0) throw new Error('Target is already dead');

      const atkResult = resolveAttack(actor, target, rng, input.actionType === 'aimedAttack');
      const updatedActor = spendAP(actor, apKey);
      const updatedTarget = { ...target, hp: atkResult.targetHpAfter };

      const resultText = atkResult.hit
        ? `Hit! ${atkResult.damageDealt} damage${atkResult.critical ? ' (CRITICAL!)' : ''}${atkResult.killed ? ' — KILLED!' : ''}`
        : `Missed! (${atkResult.check.result})`;

      return {
        logEntry: {
          actor: actor.name,
          action: input.actionType,
          result: `${actor.name} attacks ${target.name}: ${resultText}`,
          details: { ...atkResult, targetName: target.name },
        },
        updatedActor,
        updatedTarget,
        targetIdx,
      };
    }

    case 'defend': {
      if (!canPerformAction(actor, 'defend')) throw new Error('Not enough AP to defend');
      const updated = { ...spendAP(actor, 'defend'), ac: actor.ac + 10 };
      return {
        logEntry: { actor: actor.name, action: 'defend', result: `${actor.name} takes a defensive stance (+10 AC)`, details: { acBonus: 10 } },
        updatedActor: updated,
      };
    }

    case 'useItem': {
      if (!canPerformAction(actor, 'useItem')) throw new Error('Not enough AP to use item');
      // Simple stimpak heal
      const healAmt = 10;
      const newHp = Math.min(actor.maxHp, actor.hp + healAmt);
      const healed = newHp - actor.hp;
      const updated = { ...spendAP(actor, 'useItem'), hp: newHp };
      return {
        logEntry: { actor: actor.name, action: 'useItem', result: `${actor.name} used a Stimpak (+${healed} HP)`, details: { healed } },
        updatedActor: updated,
      };
    }

    case 'reload': {
      if (!canPerformAction(actor, 'reload')) throw new Error('Not enough AP to reload');
      const updated = spendAP(actor, 'reload');
      return {
        logEntry: { actor: actor.name, action: 'reload', result: `${actor.name} reloads weapon`, details: {} },
        updatedActor: updated,
      };
    }

    default:
      throw new Error(`Unknown action: ${input.actionType}`);
  }
}

// ===== Internal: NPC AI =====

interface NpcTurnResult {
  updatedActor: CombatParticipant;
  targetUpdates: CombatParticipant[];
  logEntries: CombatLogEntry[];
}

function runNpcTurn(actor: CombatParticipant, participants: CombatParticipant[], rng: SeededRNG): NpcTurnResult {
  const logEntries: CombatLogEntry[] = [];
  let current = { ...actor };
  const targetUpdates: CombatParticipant[] = [];

  // Find player target
  const player = participants.find(p => p.isPlayer && p.hp > 0);
  if (!player) return { updatedActor: current, targetUpdates, logEntries };

  const dist = getDistance(current.position, player.position);
  const weaponRange = current.weapon?.range || 1;

  // Strategy: move toward player if out of range, then attack
  // Move phase: if out of weapon range, move closer
  if (dist > weaponRange) {
    const moveBudget = Math.min(current.ap - (current.weapon?.apCost || AP_COSTS.attack), Math.floor(current.ap / 2));
    if (moveBudget > 0) {
      const newPos = moveToward(current.position, player.position, moveBudget, participants, current.id);
      const moveDist = getDistance(current.position, newPos);
      if (moveDist > 0) {
        current = { ...current, ap: current.ap - moveDist * AP_COSTS.move, position: newPos };
        logEntries.push({
          actor: current.name, action: 'move',
          result: `${current.name} moves to (${newPos.x},${newPos.y})`,
          details: { from: actor.position, to: newPos },
        });
      }
    }
  }

  // Attack phase: attack if in range and have AP
  const newDist = getDistance(current.position, player.position);
  if (newDist <= weaponRange && current.weapon && current.ap >= (current.weapon.apCost || AP_COSTS.attack)) {
    const atkResult = resolveAttack(current, player, rng, false);
    current = { ...current, ap: current.ap - (current.weapon.apCost || AP_COSTS.attack) };

    const updatedPlayer = { ...player, hp: atkResult.targetHpAfter };
    targetUpdates.push(updatedPlayer);

    const resultText = atkResult.hit
      ? `Hit! ${atkResult.damageDealt} damage${atkResult.critical ? ' (CRITICAL!)' : ''}${atkResult.killed ? ' — KILLED!' : ''}`
      : `Missed!`;

    logEntries.push({
      actor: current.name, action: 'attack',
      result: `${current.name} attacks ${player.name}: ${resultText}`,
      details: { ...atkResult, targetName: player.name },
    });

    // Second attack if enough AP and target still alive
    if (atkResult.targetHpAfter > 0 && current.weapon && current.ap >= (current.weapon.apCost || AP_COSTS.attack)) {
      const atkResult2 = resolveAttack(current, updatedPlayer, rng, false);
      current = { ...current, ap: current.ap - (current.weapon!.apCost || AP_COSTS.attack) };

      const updatedPlayer2 = { ...updatedPlayer, hp: atkResult2.targetHpAfter };
      // Replace previous update
      targetUpdates[targetUpdates.length - 1] = updatedPlayer2;

      const resultText2 = atkResult2.hit
        ? `Hit! ${atkResult2.damageDealt} damage${atkResult2.critical ? ' (CRITICAL!)' : ''}${atkResult2.killed ? ' — KILLED!' : ''}`
        : `Missed!`;

      logEntries.push({
        actor: current.name, action: 'attack',
        result: `${current.name} attacks again: ${resultText2}`,
        details: { ...atkResult2, targetName: player.name },
      });
    }
  }

  if (logEntries.length === 0) {
    // NPC couldn't do anything meaningful
    logEntries.push({ actor: current.name, action: 'defend', result: `${current.name} waits`, details: {} });
  }

  return { updatedActor: current, targetUpdates, logEntries };
}

function moveToward(
  from: { x: number; y: number },
  to: { x: number; y: number },
  maxSteps: number,
  participants: CombatParticipant[],
  actorId: string,
): { x: number; y: number } {
  let pos = { ...from };
  for (let i = 0; i < maxSteps; i++) {
    const dx = Math.sign(to.x - pos.x);
    const dy = Math.sign(to.y - pos.y);
    const next = { x: pos.x + dx, y: pos.y + dy };

    // Don't step on occupied tiles or out of bounds
    if (next.x < 0 || next.x >= GRID_W || next.y < 0 || next.y >= GRID_H) break;
    const occupied = participants.some(p =>
      p.id !== actorId && p.hp > 0 && p.position.x === next.x && p.position.y === next.y
    );
    if (occupied) break;

    // Don't walk onto the target's exact position
    if (next.x === to.x && next.y === to.y) break;

    pos = next;
  }
  return pos;
}

// ===== Internal: Combat End Check =====

function checkCombatEnd(participants: CombatParticipant[]): 'victory' | 'defeat' | null {
  const player = participants.find(p => p.isPlayer);
  if (!player || player.hp <= 0) return 'defeat';

  const enemiesAlive = participants.filter(p => !p.isPlayer && p.hp > 0);
  if (enemiesAlive.length === 0) return 'victory';

  return null;
}

function finalizeCombat(
  campaignId: string,
  encounterId: string,
  props: EncounterProps,
  participants: CombatParticipant[],
  turnCounter: number,
  allLog: CombatLogEntry[],
  playerLogEntries: CombatLogEntry[],
  result: 'victory' | 'defeat',
  rng: SeededRNG,
): PlayerActionResult {
  endEncounter(encounterId, result);

  const campaign = getCampaign(campaignId);
  const player = participants.find(p => p.isPlayer);
  let xpGained = 0;

  if (result === 'victory' && player) {
    // Award XP based on enemies
    const enemies = participants.filter(p => !p.isPlayer);
    for (const enemy of enemies) {
      const template = ENEMY_TEMPLATES.find(t => enemy.name.startsWith(t.name));
      xpGained += template?.xpReward || calculateCombatXP(3, player.maxHp > 30 ? 3 : 1);
    }

    const character = getCharacterByCampaign(campaignId);
    if (character) {
      addXp(character.id, xpGained);
      // Update character HP to post-combat HP
      updateCharacterHp(character.id, Math.max(1, player.hp));
    }

    allLog.push({ actor: 'System', action: 'victory', result: `Victory! Gained ${xpGained} XP.` });
  } else if (result === 'defeat') {
    allLog.push({ actor: 'System', action: 'defeat', result: 'You have been defeated...' });
  }

  logEvent(campaignId, 'combatEnded',
    `Combat ended: ${result}${xpGained ? ` (+${xpGained} XP)` : ''}`,
    campaign?.turnNumber || 0,
    { encounterId, result, xpGained },
  );

  // Save final state
  const newProps: EncounterProps = { ...props, participants };
  updateEncounterProps(encounterId, newProps, turnCounter);

  return {
    state: { ...buildCombatState(encounterId, newProps, turnCounter, allLog), status: result },
    playerAction: playerLogEntries[0] || { actor: 'System', action: 'end', result },
    npcActions: allLog.filter(l => l.actor !== 'Player' && l.actor !== 'System'),
    combatEnded: true,
    endResult: result,
    xpGained: xpGained || undefined,
  };
}

// ===== Internal: Helpers =====

function advanceTurnIndex(turnOrder: string[], current: number, participants: CombatParticipant[]): number {
  const len = turnOrder.length;
  let next = (current + 1) % len;
  let attempts = 0;
  while (attempts < len) {
    const actor = participants.find(p => p.id === turnOrder[next]);
    if (actor && actor.hp > 0) return next;
    next = (next + 1) % len;
    attempts++;
  }
  return 0;
}

function buildCombatState(
  encounterId: string,
  props: EncounterProps,
  roundNumber: number,
  log: CombatLogEntry[],
): CombatState {
  const currentActorId = props.turnOrder[props.currentTurnIdx] || '';
  const currentActor = props.participants.find(p => p.id === currentActorId);
  return {
    encounterId,
    status: 'active',
    roundNumber,
    gridWidth: props.gridWidth,
    gridHeight: props.gridHeight,
    participants: props.participants,
    turnOrder: props.turnOrder,
    currentTurnIdx: props.currentTurnIdx,
    currentActorId,
    isPlayerTurn: currentActor?.isPlayer || false,
    log,
  };
}
