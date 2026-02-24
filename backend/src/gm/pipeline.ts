import { v4 as uuid } from 'uuid';
import { SeededRNG } from '../rules/rng';
import { skillCheck, statCheck, isSuccess, isPartialOrBetter } from '../rules/checks';
import { getCharacterByCampaign, getCharacterStats, getCharacterSkills, getCharacterTraits, addXp, updateCharacterHp } from '../models/character';
import { getCampaign, advanceTurn } from '../models/campaign';
import { logEvent, getRecentEvents } from '../models/event-log';
import { getActiveQuests, createQuest, advanceQuestStage, getQuestStages } from '../models/quest';
import { getFactionRelations, getDiscoveredNodes, getWorldNode, getWorldNodes, discoverNode, updateFactionReputation } from '../models/world';
import { getActiveEncounter } from '../models/combat';
import { startCombat } from './combat-engine';
import { getDb } from '../db/database';
import { XP_REWARDS } from '../rules/progression';
import {
  Scene, ActionRequest, ActionResult, AvailableAction,
  CheckOutcome, SkillName,
} from '../models/types';
import {
  STARTER_SCENE, SCENE_TEMPLATES, ACTION_OUTCOMES,
  QUEST_TEMPLATES, pickTemplate, SceneTemplate,
} from './templates';
import { generateNarrative, generateActionOutcome, NarrativeResponse } from '../narrative/openai-client';

/**
 * GM Pipeline:
 * 1. Read character + world state
 * 2. Choose event type
 * 3. Pick template/archetype
 * 4. Calculate mechanics (difficulty, rewards, checks)
 * 5. Generate narrative (OpenAI → fallback to templates)
 * 6. Schema-validate
 * 7. Apply consequences (XP, HP, reputation, quests, items)
 * 8. Write to event log
 * 9. Return available actions
 */

export function generateStarterScene(campaignId: string): Scene {
  const campaign = getCampaign(campaignId);
  if (!campaign) throw new Error(`Campaign not found: ${campaignId}`);

  const template = STARTER_SCENE;
  const narrative = pickTemplate(template.narrativeTemplates);

  const scene: Scene = {
    id: uuid(),
    campaignId,
    narrative,
    location: 'Vault 13 Entrance',
    availableActions: template.actions,
    npcsPresent: [],
  };

  logEvent(campaignId, 'sceneGenerated', narrative, campaign.turnNumber, {
    sceneId: scene.id,
    templateId: template.id,
    location: scene.location,
  });

  // Create the main quest
  createQuest(campaignId, 'Find the Water Chip', 'main',
    'The vault\'s water recycling chip has failed. Without a replacement, Vault 13 is doomed.',
    [
      { name: 'Leave the Vault', description: 'Exit Vault 13 and enter the wasteland.' },
      { name: 'Search Vault 15', description: 'Vault 15 may have a compatible water chip.' },
      { name: 'Explore other options', description: 'If Vault 15 is a dead end, find another source.' },
      { name: 'Return the chip', description: 'Bring the water chip back to the Overseer.' },
    ],
  );

  logEvent(campaignId, 'questStarted', 'Quest begun: Find the Water Chip', campaign.turnNumber, {
    questName: 'Find the Water Chip',
  });

  // Discover Vault 13 faction
  updateFactionReputation(campaignId, 'Vault Dwellers', 20);

  return scene;
}

export async function generateScene(campaignId: string, rng: SeededRNG): Promise<Scene> {
  const campaign = getCampaign(campaignId);
  if (!campaign) throw new Error(`Campaign not found: ${campaignId}`);

  const character = getCharacterByCampaign(campaignId);
  if (!character) throw new Error(`No character in campaign: ${campaignId}`);

  const recentEvents = getRecentEvents(campaignId, 5);
  const factions = getFactionRelations(campaignId);
  const activeQuests = getActiveQuests(campaignId);

  // Try OpenAI first
  const eventType = pickEventType(rng);
  const aiResponse = await generateNarrative({
    characterName: character.name,
    characterLevel: character.level,
    location: getCurrentLocation(campaignId),
    recentEvents: recentEvents.map(e => e.description),
    eventType,
    worldContext: buildWorldContext(campaignId),
    factions: factions.filter(f => f.status !== 'unknown').map(f => `${f.factionName} (${f.status})`),
    activeQuests: activeQuests.map(q => q.name),
  });

  if (aiResponse) {
    return buildSceneFromAI(campaignId, aiResponse, campaign.turnNumber, eventType);
  }

  // Fallback to templates
  return buildSceneFromTemplate(campaignId, rng, recentEvents, campaign.turnNumber);
}

export async function processAction(request: ActionRequest, rng: SeededRNG): Promise<ActionResult> {
  const { actionId, campaignId, actionType, params } = request;

  const campaign = getCampaign(campaignId);
  if (!campaign) throw new Error(`Campaign not found: ${campaignId}`);

  const character = getCharacterByCampaign(campaignId);
  if (!character) throw new Error(`No character in campaign: ${campaignId}`);

  const stats = getCharacterStats(character.id);
  if (!stats) throw new Error(`No stats for character: ${character.id}`);

  const skills = getCharacterSkills(character.id);

  // Idempotency check
  const db = getDb();
  const existing = db.prepare(`SELECT action_id FROM processed_actions WHERE action_id = ?`).get(actionId);
  if (existing) {
    throw new Error(`Action already processed: ${actionId}`);
  }

  const selectedAction = (params as any)?.selectedAction as AvailableAction | undefined;

  // === Check if this is a combat action ===
  if (actionType === 'combat' || selectedAction?.type === 'combat') {
    return handleCombatAction(campaignId, actionId, character, rng, selectedAction);
  }

  // Perform skill/stat check if required
  let check: CheckOutcome | undefined;
  let checkPassed = true;

  if (selectedAction?.requiresCheck) {
    const req = selectedAction.requiresCheck;
    if (req.skill) {
      const skillEntry = skills.find(s => s.skillName === req.skill);
      const skillValue = skillEntry?.effectiveValue || 10;
      check = skillCheck(skillValue, req.difficulty, stats.luck, rng);
    } else if (req.stat) {
      const statValue = stats[req.stat as keyof typeof stats] as number;
      check = statCheck(statValue, req.difficulty, stats.luck, rng);
    }
    checkPassed = check ? isPartialOrBetter(check.result) : true;
  }

  // Try OpenAI for action outcome narrative
  let narrative: string;
  let nextActions: AvailableAction[];

  const aiOutcome = await generateActionOutcome({
    characterName: character.name,
    actionLabel: selectedAction?.label || actionType,
    actionType,
    checkResult: check?.result || null,
    location: getCurrentLocation(campaignId),
    context: buildWorldContext(campaignId),
  });

  if (aiOutcome) {
    narrative = aiOutcome.narrative;
    nextActions = aiOutcome.options.map(mapAIOption);
  } else {
    // Fallback to templates
    const outcomeType = check?.result || 'success';
    const outcomeTemplates = ACTION_OUTCOMES[outcomeType as keyof typeof ACTION_OUTCOMES] || ACTION_OUTCOMES.success;
    narrative = pickTemplate(outcomeTemplates);
    narrative = narrative
      .replace('{action}', selectedAction?.label || actionType)
      .replace('{description}', generateActionDescription(actionType, checkPassed, rng));

    const nextScene = await generateScene(campaignId, rng);
    nextActions = nextScene.availableActions;
  }

  // === Apply consequences ===
  const consequences: ActionResult['consequences'] = {};

  // XP for skill checks
  if (check && isSuccess(check.result)) {
    consequences.xpGained = check.result === 'criticalSuccess' ? XP_REWARDS.skillCheckCritical : XP_REWARDS.skillCheckSuccess;
  }

  // Base XP for any action (exploration, dialogue, etc.)
  if (!check && checkPassed) {
    consequences.xpGained = 10;
  }

  // Apply XP to character
  if (consequences.xpGained) {
    const xpResult = addXp(character.id, consequences.xpGained);
    if (xpResult.leveledUp) {
      logEvent(campaignId, 'levelUp',
        `${character.name} reached level ${xpResult.newLevel}!`,
        campaign.turnNumber,
        { newLevel: xpResult.newLevel, newXp: xpResult.newXp },
      );
    }
  }

  // Reputation changes based on action type
  const reputationChanges = computeReputationChanges(actionType, checkPassed, rng);
  if (reputationChanges.length > 0) {
    consequences.reputationChanges = reputationChanges;
    for (const rc of reputationChanges) {
      updateFactionReputation(campaignId, rc.faction, rc.delta);
      logEvent(campaignId, 'reputationChanged',
        `${rc.faction}: ${rc.delta > 0 ? '+' : ''}${rc.delta} reputation`,
        campaign.turnNumber,
        { faction: rc.faction, delta: rc.delta },
      );
    }
  }

  // HP consequences (critical failures, some actions)
  if (check?.result === 'criticalFailure') {
    const hpLoss = -rng.nextInt(1, 5);
    consequences.hpChange = hpLoss;
    const newHp = Math.max(1, character.hp + hpLoss);
    updateCharacterHp(character.id, newHp);
  }

  // Discover world nodes on exploration
  if (actionType === 'explore' && checkPassed) {
    maybeDiscoverNode(campaignId, rng);
  }

  // Quest stage advancement
  maybeAdvanceQuest(campaignId, actionType, checkPassed, campaign.turnNumber);

  // Maybe offer a quest
  if (actionType === 'quest' || (rng.next() < 0.2 && !aiOutcome)) {
    maybeOfferQuest(campaignId, rng);
  }

  const newTurn = advanceTurn(campaignId);

  // Log events
  logEvent(campaignId, 'actionPerformed', narrative, newTurn, {
    actionId, actionType, check: check || null, checkPassed, consequences,
  });

  if (check) {
    logEvent(campaignId, 'checkRolled',
      `${selectedAction?.label || actionType}: ${check.result} (rolled ${check.roll} vs ${check.target})`,
      newTurn, { check });
  }

  // Record processed action
  db.prepare(`INSERT INTO processed_actions (action_id, campaign_id) VALUES (?, ?)`).run(actionId, campaignId);

  return {
    actionId,
    success: checkPassed,
    narrative,
    check,
    consequences,
    availableActions: nextActions,
  };
}

// === Combat action handler ===
function handleCombatAction(
  campaignId: string,
  actionId: string,
  character: any,
  rng: SeededRNG,
  selectedAction?: AvailableAction,
): ActionResult {
  const db = getDb();

  // Check no active encounter already
  const active = getActiveEncounter(campaignId);
  if (active) {
    throw new Error('Combat already in progress');
  }

  const combatResult = startCombat(campaignId, rng);

  const narrative = selectedAction?.label
    ? `You chose to fight! ${selectedAction.label}. Enemies appear before you!`
    : 'Combat begins! Hostiles engage you!';

  const newTurn = advanceTurn(campaignId);

  logEvent(campaignId, 'actionPerformed', narrative, newTurn, {
    actionId, actionType: 'combat', combatTriggered: true, encounterId: combatResult.encounterId,
  });

  db.prepare(`INSERT INTO processed_actions (action_id, campaign_id) VALUES (?, ?)`).run(actionId, campaignId);

  return {
    actionId,
    success: true,
    narrative,
    consequences: {
      combatEncounterId: combatResult.encounterId,
    } as any,
    availableActions: [],
  };
}

export function getWorldState(campaignId: string) {
  const campaign = getCampaign(campaignId);
  if (!campaign) throw new Error(`Campaign not found: ${campaignId}`);

  const character = getCharacterByCampaign(campaignId);
  const stats = character ? getCharacterStats(character.id) : null;
  const skills = character ? getCharacterSkills(character.id) : [];
  const factions = getFactionRelations(campaignId);
  const activeQuests = getActiveQuests(campaignId);
  const recentEvents = getRecentEvents(campaignId, 10);
  const discoveredNodes = getDiscoveredNodes(campaignId);

  // Check for pending level-up (has unspent skill points)
  let pendingLevelUp = false;
  if (character) {
    const traits = getCharacterTraits(character.id);
    const db = getDb();
    const spentRow = db.prepare(
      `SELECT COALESCE(SUM(misc_bonus), 0) as spent FROM skill_progress WHERE character_id = ? AND misc_bonus > 0`
    ).get(character.id) as any;
    // Simple heuristic: if level > 1 and we haven't flagged, check pending
    // We store allocated points in a separate tracking; for now, expose level info
    pendingLevelUp = false; // Frontend checks via pendingSkillPoints
  }

  return { campaign, character, stats, skills, factions, activeQuests, recentEvents, discoveredNodes, pendingLevelUp };
}

// ===== Internal Helpers =====

function buildSceneFromAI(
  campaignId: string,
  response: NarrativeResponse,
  turnNumber: number,
  eventType: string,
): Scene {
  const scene: Scene = {
    id: uuid(),
    campaignId,
    narrative: response.narrative,
    location: getCurrentLocation(campaignId),
    availableActions: response.options.map(mapAIOption),
    npcsPresent: [],
  };

  logEvent(campaignId, 'sceneGenerated', response.narrative, turnNumber, {
    sceneId: scene.id,
    source: 'openai',
    eventType,
    location: scene.location,
  });

  return scene;
}

function buildSceneFromTemplate(
  campaignId: string,
  rng: SeededRNG,
  recentEvents: any[],
  turnNumber: number,
): Scene {
  const recentTemplateIds = recentEvents
    .map(e => { try { return JSON.parse(e.detailsJson).templateId; } catch { return null; } })
    .filter(Boolean);

  let available = SCENE_TEMPLATES.filter(t => !recentTemplateIds.includes(t.id));
  if (available.length === 0) available = SCENE_TEMPLATES;

  // Bias template selection by faction status
  const factions = getFactionRelations(campaignId);
  const hostileFactions = factions.filter(f => f.status === 'hostile' || f.status === 'enemy');
  if (hostileFactions.length > 0 && rng.next() < 0.3) {
    // Higher chance of encounter templates when hostile factions exist
    const encounters = available.filter(t => t.tags.includes('encounter') || t.tags.includes('combat'));
    if (encounters.length > 0) available = encounters;
  }

  const template = rng.pick(available);
  const narrative = pickTemplate(template.narrativeTemplates);

  const scene: Scene = {
    id: uuid(),
    campaignId,
    narrative,
    location: resolveTemplateLocation(template),
    availableActions: template.actions,
    npcsPresent: [],
  };

  logEvent(campaignId, 'sceneGenerated', narrative, turnNumber, {
    sceneId: scene.id,
    templateId: template.id,
    source: 'template',
    location: scene.location,
  });

  return scene;
}

function mapAIOption(opt: { label: string; type: string; skillCheck?: { skill: string; difficulty: number } | null; description?: string }): AvailableAction {
  return {
    id: uuid(),
    label: opt.label,
    type: opt.type,
    description: opt.description,
    requiresCheck: opt.skillCheck ? {
      skill: opt.skillCheck.skill as SkillName,
      difficulty: opt.skillCheck.difficulty,
    } : undefined,
  };
}

function resolveTemplateLocation(template: SceneTemplate): string {
  if (template.tags.includes('settlement')) return 'Settlement';
  if (template.tags.includes('vault')) return 'Vault';
  if (template.tags.includes('ruins') || template.tags.includes('city')) return 'Ruins';
  if (template.tags.includes('bar')) return 'Bar';
  if (template.tags.includes('camp')) return 'Camp';
  return 'Wasteland';
}

function pickEventType(rng: SeededRNG): string {
  const types = ['exploration', 'encounter', 'social', 'discovery', 'quest_hook', 'environmental', 'mystery'];
  const weights = [0.2, 0.25, 0.15, 0.15, 0.1, 0.1, 0.05];

  const roll = rng.next();
  let cumulative = 0;
  for (let i = 0; i < types.length; i++) {
    cumulative += weights[i];
    if (roll < cumulative) return types[i];
  }
  return 'exploration';
}

function getCurrentLocation(campaignId: string): string {
  const campaign = getCampaign(campaignId);
  if (campaign?.currentWorldNodeId) {
    const node = getWorldNode(campaign.currentWorldNodeId);
    if (node) return node.name;
  }
  return 'Wasteland';
}

function buildWorldContext(campaignId: string): string {
  const factions = getFactionRelations(campaignId);
  const knownFactions = factions.filter(f => f.status !== 'unknown');
  const quests = getActiveQuests(campaignId);

  const parts: string[] = [];
  if (knownFactions.length > 0) {
    parts.push(`Known factions: ${knownFactions.map(f => `${f.factionName}(${f.reputation})`).join(', ')}`);
  }
  if (quests.length > 0) {
    parts.push(`Active quests: ${quests.map(q => q.name).join(', ')}`);
  }
  return parts.join('. ') || 'Fresh out of the vault. The wasteland is unknown.';
}

function maybeOfferQuest(campaignId: string, rng: SeededRNG): void {
  const activeQuests = getActiveQuests(campaignId);
  const activeNames = new Set(activeQuests.map(q => q.name));

  const available = QUEST_TEMPLATES.filter(qt =>
    qt.type === 'side' && !activeNames.has(qt.name)
  );

  if (available.length === 0) return;

  const template = rng.pick(available);
  createQuest(campaignId, template.name, template.type, template.description, template.stages);

  const campaign = getCampaign(campaignId);
  logEvent(campaignId, 'questStarted', `New quest available: ${template.name}`, campaign?.turnNumber || 0, {
    questName: template.name,
    questType: template.type,
  });
}

function maybeAdvanceQuest(campaignId: string, actionType: string, success: boolean, turnNumber: number): void {
  if (!success) return;

  const quests = getActiveQuests(campaignId);

  for (const quest of quests) {
    const stages = getQuestStages(quest.id);
    const currentStage = stages.find(s => s.status === 'active');
    if (!currentStage) continue;

    // Check if action type matches stage advancement conditions
    let shouldAdvance = false;

    // Main quest: "Leave the Vault" advances on explore
    if (currentStage.name === 'Leave the Vault' && actionType === 'explore') {
      shouldAdvance = true;
    }
    // Generic advancement: side quest stages advance on matching action types
    if (quest.type === 'side') {
      if ((currentStage.name.toLowerCase().includes('find') || currentStage.name.toLowerCase().includes('search'))
          && (actionType === 'explore' || actionType === 'investigate')) {
        shouldAdvance = true;
      }
      if ((currentStage.name.toLowerCase().includes('talk') || currentStage.name.toLowerCase().includes('speak') || currentStage.name.toLowerCase().includes('negotiate'))
          && actionType === 'dialogue') {
        shouldAdvance = true;
      }
      if (currentStage.name.toLowerCase().includes('defeat') && actionType === 'combat') {
        shouldAdvance = true;
      }
      if (currentStage.name.toLowerCase().includes('deliver') || currentStage.name.toLowerCase().includes('return')) {
        if (actionType === 'dialogue' || actionType === 'quest') {
          shouldAdvance = true;
        }
      }
    }

    if (shouldAdvance) {
      const nextStage = advanceQuestStage(quest.id);
      const xpReward = nextStage ? XP_REWARDS.questStageComplete : XP_REWARDS.questComplete;

      const character = getCharacterByCampaign(campaignId);
      if (character) {
        const xpResult = addXp(character.id, xpReward);
        if (xpResult.leveledUp) {
          logEvent(campaignId, 'levelUp',
            `${character.name} reached level ${xpResult.newLevel}!`,
            turnNumber,
            { newLevel: xpResult.newLevel },
          );
        }
      }

      if (nextStage) {
        logEvent(campaignId, 'questStageAdvanced',
          `Quest "${quest.name}": completed "${currentStage.name}", now on "${nextStage.name}"`,
          turnNumber,
          { questId: quest.id, completedStage: currentStage.name, newStage: nextStage.name, xpReward },
        );
      } else {
        logEvent(campaignId, 'questCompleted',
          `Quest "${quest.name}" completed! (+${xpReward} XP)`,
          turnNumber,
          { questId: quest.id, questName: quest.name, xpReward },
        );
      }
      break; // Only advance one quest per action
    }
  }
}

function computeReputationChanges(actionType: string, success: boolean, rng: SeededRNG): Array<{ faction: string; delta: number }> {
  const changes: Array<{ faction: string; delta: number }> = [];

  // 15% chance of reputation change on any action
  if (rng.next() > 0.15) return changes;

  const factionPool = [
    'Vault Dwellers', 'Desert Rangers', 'Water Merchants',
    'Brotherhood of Steel', 'Hub Traders', 'Khans',
    'Followers of the Apocalypse', 'Children of the Cathedral',
  ];

  const faction = rng.pick(factionPool);

  if (actionType === 'dialogue' && success) {
    changes.push({ faction, delta: rng.nextInt(3, 8) });
  } else if (actionType === 'combat') {
    // Combat may anger some factions
    changes.push({ faction: 'Khans', delta: rng.nextInt(-5, -1) });
  } else if (actionType === 'explore' && success) {
    changes.push({ faction, delta: rng.nextInt(1, 5) });
  } else if (actionType === 'sneak' && !success) {
    changes.push({ faction, delta: rng.nextInt(-8, -2) });
  }

  return changes;
}

function maybeDiscoverNode(campaignId: string, rng: SeededRNG): void {
  const allNodes = getWorldNodes(campaignId);
  const undiscovered = allNodes.filter(n => !n.discovered);

  if (undiscovered.length === 0 || rng.next() > 0.3) return;

  const node = rng.pick(undiscovered);
  discoverNode(node.id);

  const campaign = getCampaign(campaignId);
  logEvent(campaignId, 'worldNodeDiscovered',
    `Discovered new location: ${node.name}`,
    campaign?.turnNumber || 0,
    { nodeId: node.id, nodeName: node.name, nodeType: node.type },
  );
}

function generateActionDescription(actionType: string, success: boolean, rng: SeededRNG): string {
  const descriptions: Record<string, { success: string[]; failure: string[] }> = {
    explore: {
      success: [
        'You find traces of a recent campfire and some scattered supplies.',
        'Your keen eyes spot a hidden path leading to a sheltered area.',
        'Among the rubble, you discover a stash of pre-war goods.',
      ],
      failure: [
        'The area yields nothing but dust and broken dreams.',
        'You stumble over loose rocks and nearly twist your ankle.',
        'The terrain is more treacherous than it appeared.',
      ],
    },
    investigate: {
      success: [
        'Your careful inspection reveals something useful.',
        'You manage to extract what you were looking for.',
      ],
      failure: [
        'Despite your efforts, the task proves too difficult.',
        'You can\'t quite figure out how to make it work.',
      ],
    },
    dialogue: {
      success: [
        'Your words find their mark. The conversation goes well.',
        'You manage to convince them to see things your way.',
      ],
      failure: [
        'Your words fall flat. They\'re not buying what you\'re selling.',
        'The conversation takes an uncomfortable turn.',
      ],
    },
    sneak: {
      success: [
        'You move like a shadow, undetected.',
        'Nobody notices as you slip past.',
      ],
      failure: [
        'A loose stone gives away your position.',
        'You\'re spotted almost immediately.',
      ],
    },
    default: {
      success: ['You accomplish what you set out to do.'],
      failure: ['Things don\'t go as planned.'],
    },
  };

  const group = descriptions[actionType] || descriptions.default;
  const options = success ? group.success : group.failure;
  return rng.pick(options);
}
