import { CheckOutcome, CheckResult, SkillName, SpecialStat, SpecialStats } from '../models/types';
import { SeededRNG } from './rng';

/**
 * Skill/SPECIAL check system following Fallout 1/2 d100 roll-under.
 *
 * Roll d100:
 * - roll <= critThreshold           → criticalSuccess
 * - roll <= target                  → success
 * - roll <= target + partialMargin  → partialSuccess
 * - roll <= 95                      → failure
 * - roll > 95 (or >= fumbleThresh)  → criticalFailure
 */

const CRIT_SUCCESS_BASE = 1;   // natural 1 is always crit (before luck mod)
const PARTIAL_SUCCESS_MARGIN = 20;
const FUMBLE_THRESHOLD = 96;   // 96-100 is critical failure

export interface CheckParams {
  skillValue: number;
  difficulty: number;
  luckStat: number;
  rng: SeededRNG;
}

export function performCheck(params: CheckParams): CheckOutcome {
  const { skillValue, difficulty, luckStat, rng } = params;

  // Target number = skill value - difficulty modifier
  const target = Math.max(1, Math.min(95, skillValue - difficulty));
  const critThreshold = Math.max(1, CRIT_SUCCESS_BASE + Math.floor(luckStat / 2));

  const roll = rng.d100();
  const margin = target - roll;

  let result: CheckResult;

  if (roll <= critThreshold) {
    result = 'criticalSuccess';
  } else if (roll >= FUMBLE_THRESHOLD) {
    result = 'criticalFailure';
  } else if (roll <= target) {
    result = 'success';
  } else if (roll <= target + PARTIAL_SUCCESS_MARGIN) {
    result = 'partialSuccess';
  } else {
    result = 'failure';
  }

  return { result, roll, target, margin };
}

/** Convenience: perform a skill check */
export function skillCheck(
  skillValue: number,
  difficulty: number,
  luck: number,
  rng: SeededRNG,
): CheckOutcome {
  return performCheck({ skillValue, difficulty, luckStat: luck, rng });
}

/** Convenience: perform a SPECIAL stat check (stat * 10 as base) */
export function statCheck(
  statValue: number,
  difficulty: number,
  luck: number,
  rng: SeededRNG,
): CheckOutcome {
  return performCheck({ skillValue: statValue * 10, difficulty, luckStat: luck, rng });
}

/** Determine difficulty modifier from label */
export type DifficultyLevel = 'trivial' | 'easy' | 'normal' | 'hard' | 'veryHard' | 'impossible';

export const DIFFICULTY_MODIFIERS: Record<DifficultyLevel, number> = {
  trivial: -20,
  easy: -10,
  normal: 0,
  hard: 20,
  veryHard: 40,
  impossible: 60,
};

export function getDifficultyModifier(level: DifficultyLevel): number {
  return DIFFICULTY_MODIFIERS[level];
}

export function isSuccess(result: CheckResult): boolean {
  return result === 'criticalSuccess' || result === 'success';
}

export function isPartialOrBetter(result: CheckResult): boolean {
  return result === 'criticalSuccess' || result === 'success' || result === 'partialSuccess';
}
