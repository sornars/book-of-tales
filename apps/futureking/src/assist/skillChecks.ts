import type { TaleOutcome } from '@book-of-tales/core';
import { evaluateDifficulty } from './formulaEval';

export interface SkillCheckPair {
  key: string;
  skill: string;
  successOutcome: TaleOutcome;
  failureOutcome?: TaleOutcome;
  difficulty: string;
  isCompositeTotal: boolean;
}

export interface SkillCheckResolution {
  skill: string;
  dieRoll: number;
  skillRank: number;
  total: number;
  target: number;
  passed: boolean;
  matchedOutcomeId: string | null;
}

const STATIC_PROBE_CTX = { locationNumber: 1, currentAge: 1 };

export function extractRolledSkillChecks(outcomes: TaleOutcome[]): SkillCheckPair[] {
  const failureBySkill = new Map<string, TaleOutcome>();
  for (const outcome of outcomes) {
    if (outcome.isFailure && outcome.skill) {
      const key = outcome.skill.trim().toLowerCase();
      if (!failureBySkill.has(key)) {
        failureBySkill.set(key, outcome);
      }
    }
  }

  const pairs: SkillCheckPair[] = [];
  for (const outcome of outcomes) {
    if (outcome.isFailure || !outcome.skill || !outcome.difficulty) {
      continue;
    }
    if (!evaluateDifficulty(outcome.difficulty, STATIC_PROBE_CTX)) {
      continue;
    }

    const normalizedSkill = outcome.skill.trim();
    const failureOutcome = failureBySkill.get(normalizedSkill.toLowerCase());
    pairs.push({
      key: outcome.id,
      skill: normalizedSkill,
      successOutcome: outcome,
      failureOutcome,
      difficulty: outcome.difficulty.trim(),
      isCompositeTotal: /^total\s+/i.test(normalizedSkill),
    });
  }

  return pairs;
}

export function resolveSkillCheck(
  pair: SkillCheckPair,
  dieRoll: number,
  skillRank: number,
  target: number,
): SkillCheckResolution {
  const total = dieRoll + skillRank;
  const passed = total >= target;
  const matchedOutcomeId = passed
    ? pair.successOutcome.id
    : (pair.failureOutcome?.id ?? null);

  return {
    skill: pair.skill,
    dieRoll,
    skillRank,
    total,
    target,
    passed,
    matchedOutcomeId,
  };
}

export function rollD6(rng: () => number = Math.random): number {
  const value = Math.floor(rng() * 6) + 1;
  return Math.min(6, Math.max(1, value));
}
