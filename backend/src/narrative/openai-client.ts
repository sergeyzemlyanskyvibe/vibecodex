import { z } from 'zod';
import { config } from '../config';
import { SkillName, SKILL_NAMES } from '../models/types';

// ===== Schema for LLM responses =====

const skillCheckSchema = z.object({
  skill: z.string(),
  difficulty: z.number().int().min(0).max(100),
}).nullable().optional();

const actionOptionSchema = z.object({
  label: z.string().min(1).max(200),
  type: z.string().min(1),
  skillCheck: skillCheckSchema,
  description: z.string().optional(),
});

const narrativeResponseSchema = z.object({
  narrative: z.string().min(10).max(3000),
  options: z.array(actionOptionSchema).min(2).max(5),
});

export type NarrativeResponse = z.infer<typeof narrativeResponseSchema>;

export interface NarrativeRequest {
  characterName: string;
  characterLevel: number;
  location: string;
  recentEvents: string[];
  eventType: string;
  worldContext: string;
  factions: string[];
  activeQuests: string[];
}

const SYSTEM_PROMPT = `You are the Game Master for a classic Fallout 1/2 style RPG set in post-apocalyptic Southern California.

SETTING RULES (strict):
- Only Fallout 1 and Fallout 2 canon. No Fallout 3, New Vegas, 4, 76, or Tactics content.
- Post-apocalyptic wasteland: ruins, settlements, vaults, raiders, mutants, ghouls, brahmin, radscorpions.
- Factions: Brotherhood of Steel, Followers of the Apocalypse, Hub merchants, Khans, Children of the Cathedral, Vault Dwellers, Desert Rangers, Water Merchants.
- Tone: dark humor, moral ambiguity, resource scarcity, tough choices with consequences.
- No real-world brands, modern tech references, or internet culture.
- Currency: bottle caps. Medicine: stimpaks, Rad-X, RadAway.

GENERATION RULES:
- Write vivid, atmospheric descriptions in 2-3 paragraphs.
- Always provide 3-4 distinct player action options.
- Actions must cover different playstyles (combat, stealth, speech, science, etc.).
- Include skill check requirements where appropriate using these skills: ${SKILL_NAMES.join(', ')}.
- Difficulty ranges: 5-15 easy, 20-35 normal, 40-60 hard, 65+ very hard.
- Never resolve the player's choice — only describe the situation and options.

Respond ONLY with valid JSON matching this schema:
{
  "narrative": "scene description text",
  "options": [
    {"label": "action text", "type": "explore|dialogue|combat|investigate|rest|travel|sneak|barter|quest|merchant", "skillCheck": {"skill": "skillName", "difficulty": 25} | null, "description": "what this does"}
  ]
}`;

/** Attempt OpenAI generation; returns null on failure (fallback to templates) */
export async function generateNarrative(request: NarrativeRequest): Promise<NarrativeResponse | null> {
  if (!config.openai.apiKey || config.openai.apiKey === 'sk-your-key-here') {
    return null;
  }

  try {
    const OpenAI = (await import('openai')).default;
    const client = new OpenAI({
      apiKey: config.openai.apiKey,
      timeout: config.openai.timeoutMs,
      maxRetries: config.openai.maxRetries,
    });

    const userPrompt = buildUserPrompt(request);

    const response = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: config.openai.maxTokens,
      temperature: 0.85,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);

    // Schema validation
    const validated = narrativeResponseSchema.safeParse(parsed);
    if (!validated.success) {
      console.warn('OpenAI response schema validation failed:', validated.error.issues);
      return null;
    }

    // Lore validation
    if (!validateLore(validated.data.narrative)) {
      console.warn('Lore validation failed for OpenAI response');
      return null;
    }

    // Normalize skill names in options
    for (const opt of validated.data.options) {
      if (opt.skillCheck?.skill) {
        const normalized = normalizeSkillName(opt.skillCheck.skill);
        if (normalized) {
          opt.skillCheck.skill = normalized;
        } else {
          opt.skillCheck = null;
        }
      }
    }

    return validated.data;
  } catch (err) {
    console.error('OpenAI generation failed:', (err as Error).message);
    return null;
  }
}

/** Generate action outcome narrative via OpenAI */
export async function generateActionOutcome(request: {
  characterName: string;
  actionLabel: string;
  actionType: string;
  checkResult: string | null;
  location: string;
  context: string;
}): Promise<NarrativeResponse | null> {
  if (!config.openai.apiKey || config.openai.apiKey === 'sk-your-key-here') {
    return null;
  }

  try {
    const OpenAI = (await import('openai')).default;
    const client = new OpenAI({
      apiKey: config.openai.apiKey,
      timeout: config.openai.timeoutMs,
      maxRetries: config.openai.maxRetries,
    });

    const outcome = request.checkResult || 'success';
    const userPrompt = `The player "${request.characterName}" at "${request.location}" chose: "${request.actionLabel}" (type: ${request.actionType}).
Skill check result: ${outcome}.
Context: ${request.context}

Describe the outcome of this action and present the next scene with new options. The outcome should reflect the ${outcome} result.`;

    const response = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: config.openai.maxTokens,
      temperature: 0.85,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const validated = narrativeResponseSchema.safeParse(JSON.parse(content));
    if (!validated.success) return null;
    if (!validateLore(validated.data.narrative)) return null;

    return validated.data;
  } catch {
    return null;
  }
}

function buildUserPrompt(req: NarrativeRequest): string {
  const parts = [
    `Character: ${req.characterName} (Level ${req.characterLevel})`,
    `Location: ${req.location}`,
    `Event type: ${req.eventType}`,
  ];

  if (req.worldContext) parts.push(`World context: ${req.worldContext}`);
  if (req.factions.length > 0) parts.push(`Known factions: ${req.factions.join(', ')}`);
  if (req.activeQuests.length > 0) parts.push(`Active quests: ${req.activeQuests.join(', ')}`);
  if (req.recentEvents.length > 0) parts.push(`Recent events: ${req.recentEvents.slice(0, 5).join('; ')}`);

  parts.push(`\nGenerate a ${req.eventType} scene.`);
  return parts.join('\n');
}

/** Reject non-canon content */
function validateLore(text: string): boolean {
  const forbidden = [
    'institute', 'synth', 'commonwealth', 'diamond city',
    'new vegas', 'mojave', 'courier six', 'caesar\'s legion',
    'liberty prime', 'nuka-world', 'far harbor',
    'fallout 3', 'fallout 4', 'fallout 76',
    'iphone', 'internet', 'computer virus',
  ];
  const lower = text.toLowerCase();
  return !forbidden.some(term => lower.includes(term));
}

/** Map LLM-generated skill names to our camelCase names */
function normalizeSkillName(name: string): SkillName | null {
  const mapping: Record<string, SkillName> = {
    'small guns': 'smallGuns', 'smallguns': 'smallGuns',
    'big guns': 'bigGuns', 'bigguns': 'bigGuns',
    'energy weapons': 'energyWeapons', 'energyweapons': 'energyWeapons',
    'unarmed': 'unarmed',
    'melee weapons': 'meleeWeapons', 'meleeweapons': 'meleeWeapons', 'melee': 'meleeWeapons',
    'throwing': 'throwing',
    'first aid': 'firstAid', 'firstaid': 'firstAid',
    'doctor': 'doctor',
    'sneak': 'sneak', 'stealth': 'sneak',
    'lockpick': 'lockpick',
    'steal': 'steal',
    'traps': 'traps',
    'science': 'science',
    'repair': 'repair',
    'speech': 'speech', 'persuasion': 'speech',
    'barter': 'barter',
    'gambling': 'gambling',
    'outdoorsman': 'outdoorsman', 'survival': 'outdoorsman',
  };

  const lower = name.toLowerCase().trim();
  if (SKILL_NAMES.includes(lower as SkillName)) return lower as SkillName;
  return mapping[lower] || null;
}
