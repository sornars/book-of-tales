export interface TableContext {
  locationNumber: number | null;
  currentAge: number | null;
}

export type FormulaVariable = 'location' | 'age';

export interface FormulaEvaluation {
  resolved: number | null;
  formula: string;
  missing?: FormulaVariable;
  isDynamic: boolean;
}

const PURE_INT_RE = /^\s*(\d+)\s*$/;
const DIFF_LOC_RE = /^\s*(\d+)\s*\+\s*Location\s*(?:#|Number)\s*$/i;
const DIFF_AGE_RE = /^\s*(\d+)\s*\+\s*(?:Current\s+)?Age\s*(?:#|Number)\s*$/i;

const REWARD_LOC_ONLY_RE = /^Gain\s+Destiny\s*=\s*Location\s*(?:#|Number)\s*$/i;
const REWARD_LOC_ADD_RE =
  /^Gain\s+Destiny\s*=\s*(\d+)\s*\+\s*Location\s*(?:#|Number)\s*$/i;
const REWARD_AGE_ONLY_RE =
  /^Gain\s+Destiny\s*=\s*(?:Current\s+)?Age\s*(?:#|Number)\s*$/i;
const REWARD_AGE_ADD_RE =
  /^Gain\s+Destiny\s*=\s*(\d+)\s*\+\s*(?:Current\s+)?Age\s*(?:#|Number)\s*$/i;

export function evaluateDifficulty(
  difficulty: string | undefined | null,
  ctx: TableContext,
): FormulaEvaluation | null {
  if (!difficulty) return null;
  const trimmed = difficulty.trim();
  if (!trimmed) return null;

  const pureMatch = PURE_INT_RE.exec(trimmed);
  if (pureMatch) {
    return {
      resolved: Number(pureMatch[1]),
      formula: trimmed,
      isDynamic: false,
    };
  }

  const locMatch = DIFF_LOC_RE.exec(trimmed);
  if (locMatch) {
    const base = Number(locMatch[1]);
    return {
      resolved: ctx.locationNumber !== null ? base + ctx.locationNumber : null,
      formula: trimmed,
      missing: ctx.locationNumber === null ? 'location' : undefined,
      isDynamic: true,
    };
  }

  const ageMatch = DIFF_AGE_RE.exec(trimmed);
  if (ageMatch) {
    const base = Number(ageMatch[1]);
    return {
      resolved: ctx.currentAge !== null ? base + ctx.currentAge : null,
      formula: trimmed,
      missing: ctx.currentAge === null ? 'age' : undefined,
      isDynamic: true,
    };
  }

  return null;
}

export function evaluateReward(
  reward: string,
  ctx: TableContext,
): FormulaEvaluation | null {
  const trimmed = reward.trim();
  if (!trimmed) return null;

  if (REWARD_LOC_ONLY_RE.test(trimmed)) {
    return {
      resolved: ctx.locationNumber !== null ? ctx.locationNumber : null,
      formula: trimmed,
      missing: ctx.locationNumber === null ? 'location' : undefined,
      isDynamic: true,
    };
  }

  const locAdd = REWARD_LOC_ADD_RE.exec(trimmed);
  if (locAdd) {
    const base = Number(locAdd[1]);
    return {
      resolved: ctx.locationNumber !== null ? base + ctx.locationNumber : null,
      formula: trimmed,
      missing: ctx.locationNumber === null ? 'location' : undefined,
      isDynamic: true,
    };
  }

  if (REWARD_AGE_ONLY_RE.test(trimmed)) {
    return {
      resolved: ctx.currentAge !== null ? ctx.currentAge : null,
      formula: trimmed,
      missing: ctx.currentAge === null ? 'age' : undefined,
      isDynamic: true,
    };
  }

  const ageAdd = REWARD_AGE_ADD_RE.exec(trimmed);
  if (ageAdd) {
    const base = Number(ageAdd[1]);
    return {
      resolved: ctx.currentAge !== null ? base + ctx.currentAge : null,
      formula: trimmed,
      missing: ctx.currentAge === null ? 'age' : undefined,
      isDynamic: true,
    };
  }

  return null;
}
