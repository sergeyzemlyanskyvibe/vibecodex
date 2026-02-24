import { SeededRNG } from './rng';
import { CheckOutcome } from '../models/types';
import { performCheck } from './checks';

// ===== AP Costs =====
export const AP_COSTS = {
  move: 1,           // per hex/tile
  attack: 5,         // basic attack
  aimedAttack: 6,    // aimed attack (+1 AP, can target location)
  useItem: 2,        // use consumable
  reload: 2,         // reload weapon
  defend: 4,         // take cover / defensive stance
} as const;

// ===== Weapon Types =====
export interface WeaponStats {
  name: string;
  damage: { min: number; max: number };
  apCost: number;
  range: number;
  ammoType: string | null;
  ammoPerShot: number;
  skillRequired: string;
  damageType: DamageType;
}

export type DamageType = 'normal' | 'laser' | 'plasma' | 'explosive' | 'fire' | 'electrical';

// ===== Armor =====
export interface ArmorStats {
  name: string;
  dt: number;  // Damage Threshold
  dr: number;  // Damage Resistance (percentage)
}

// ===== Combat Participant =====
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
  weapon: WeaponStats | null;
  armor: ArmorStats | null;
  luck: number;
  position: { x: number; y: number };
  isPlayer: boolean;
}

// ===== Initiative =====
export function calculateInitiative(participants: CombatParticipant[], rng: SeededRNG): CombatParticipant[] {
  return [...participants].sort((a, b) => {
    const seqDiff = b.sequence - a.sequence;
    if (seqDiff !== 0) return seqDiff;
    // Tie-breaker: random
    return rng.next() - 0.5;
  });
}

// ===== Attack Resolution =====
export interface AttackResult {
  hit: boolean;
  check: CheckOutcome;
  damageDealt: number;
  damageRaw: number;
  targetHpAfter: number;
  killed: boolean;
  critical: boolean;
}

export function resolveAttack(
  attacker: CombatParticipant,
  target: CombatParticipant,
  rng: SeededRNG,
  aimed: boolean = false,
): AttackResult {
  // Hit check: attacker's skill vs target AC + distance penalty
  const distance = getDistance(attacker.position, target.position);
  const distancePenalty = Math.max(0, (distance - 1) * 4);
  const aimPenalty = aimed ? 10 : 0;
  const difficulty = target.ac + distancePenalty + aimPenalty;

  const check = performCheck({
    skillValue: attacker.attackSkill,
    difficulty,
    luckStat: attacker.luck,
    rng,
  });

  const hit = check.result === 'criticalSuccess' || check.result === 'success';
  let damageRaw = 0;
  let damageDealt = 0;
  let critical = check.result === 'criticalSuccess';

  if (hit && attacker.weapon) {
    // Roll damage
    damageRaw = rng.nextInt(attacker.weapon.damage.min, attacker.weapon.damage.max);

    // Critical hit: double damage
    if (critical) {
      damageRaw *= 2;
    }

    // Aimed shot bonus
    if (aimed) {
      damageRaw = Math.floor(damageRaw * 1.2);
    }

    // Apply armor
    damageDealt = applyArmor(damageRaw, attacker.weapon.damageType, target.armor);
  }

  const targetHpAfter = Math.max(0, target.hp - damageDealt);
  const killed = targetHpAfter <= 0;

  return {
    hit,
    check,
    damageDealt,
    damageRaw,
    targetHpAfter,
    killed,
    critical,
  };
}

// ===== Armor Calculation =====
export function applyArmor(rawDamage: number, damageType: DamageType, armor: ArmorStats | null): number {
  if (!armor) return Math.max(0, rawDamage);

  // Subtract Damage Threshold
  let reduced = rawDamage - armor.dt;
  if (reduced <= 0) return 0;

  // Apply Damage Resistance percentage
  reduced = Math.floor(reduced * (1 - armor.dr / 100));

  return Math.max(0, reduced);
}

// ===== Distance =====
export function getDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); // Chebyshev distance for grid
}

// ===== AP Validation =====
export function canPerformAction(participant: CombatParticipant, action: keyof typeof AP_COSTS): boolean {
  return participant.ap >= AP_COSTS[action];
}

export function spendAP(participant: CombatParticipant, action: keyof typeof AP_COSTS): CombatParticipant {
  return {
    ...participant,
    ap: participant.ap - AP_COSTS[action],
  };
}

// ===== XP for combat =====
export function calculateCombatXP(enemyLevel: number, playerLevel: number): number {
  const base = 25 * enemyLevel;
  const levelDiff = enemyLevel - playerLevel;
  const modifier = 1 + (levelDiff * 0.1);
  return Math.max(5, Math.floor(base * Math.max(0.1, modifier)));
}
