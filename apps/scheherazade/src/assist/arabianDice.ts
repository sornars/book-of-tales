import type { TaleOutcome } from '@book-of-tales/core';

export type DestinyDieFace = '-' | '0' | '+';

export interface D6Bracket {
  min: number;
  max: number;
  openLow?: boolean;
  openHigh?: boolean;
}

export interface DetectedOutcomeRoller {
  kind: 'destiny' | 'd6';
  outcomes: TaleOutcome[];
}

export interface D6Resolution {
  kind: 'd6';
  dieRoll: number;
  modifier: number;
  total: number;
  matchedOutcomeId: string | null;
  matchedLabel: string | null;
}

export interface DestinyResolution {
  kind: 'destiny';
  face: DestinyDieFace;
  matchedOutcomeId: string | null;
  matchedLabel: string | null;
}

export type OutcomeRollResolution = D6Resolution | DestinyResolution;

export function rollDestinyDie(rng: () => number = Math.random): DestinyDieFace {
  const idx = Math.min(2, Math.max(0, Math.floor(rng() * 3)));
  return idx === 0 ? '-' : idx === 1 ? '0' : '+';
}

export function rollD6(rng: () => number = Math.random): number {
  const value = Math.floor(rng() * 6) + 1;
  return Math.min(6, Math.max(1, value));
}

export function formatDestinyFace(face: DestinyDieFace): string {
  return face === '-' ? '− (Minus)' : face === '0' ? '0 (Blank)' : '+ (Plus)';
}

export function shiftParagraphId(
  activeId: string,
  face: DestinyDieFace,
  min = 1,
  max = 2600,
): string | null {
  if (!/^\d+$/.test(activeId.trim())) {
    return null;
  }
  const current = Number(activeId);
  if (!Number.isInteger(current) || current < min || current > max) {
    return null;
  }
  const delta = face === '-' ? -1 : face === '+' ? 1 : 0;
  const next = current + delta;
  if (next < min || next > max) {
    return null;
  }
  return String(next);
}

function normalizeSingleDestinyToken(token: string): DestinyDieFace | null {
  const lower = token.trim().toLowerCase();
  if (lower === '-' || lower === '−' || lower === '–' || lower === 'minus') {
    return '-';
  }
  if (lower === '0' || lower === 'blank') {
    return '0';
  }
  if (lower === '+' || lower === 'plus') {
    return '+';
  }
  return null;
}

export function parseDestinyBracket(text: string | undefined): DestinyDieFace[] | null {
  if (!text) return null;
  const cleaned = text.trim().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;

  const direct = normalizeSingleDestinyToken(cleaned);
  if (direct) return [direct];

  // Match explicit combinations like "-/0", "0/+", "Minus or Blank", "Blank / Plus"
  const comboMatch =
    /^(minus|blank|plus|[-−–0+])\s*(?:\/|\bor\b|,)\s*(minus|blank|plus|[-−–0+])$/i.exec(
      cleaned,
    );
  if (comboMatch) {
    const first = normalizeSingleDestinyToken(comboMatch[1]);
    const second = normalizeSingleDestinyToken(comboMatch[2]);
    if (first && second) {
      return first === second ? [first] : [first, second];
    }
  }

  // Match "Minus (-)", "Blank (0)", "Plus (+)" style labels
  const namedMatch = /^(minus|blank|plus)\s+([-−–0+])$/i.exec(
    cleaned.replace(/\s+/g, ' '),
  );
  if (namedMatch) {
    const face = normalizeSingleDestinyToken(namedMatch[1]);
    return face ? [face] : null;
  }

  return null;
}

export function parseD6Bracket(text: string | undefined): D6Bracket | null {
  if (!text) return null;
  const cleaned = text.trim().replace(/^die\s+roll\s*/i, '');
  if (!cleaned) return null;

  // "5 or more", "5+"
  const openHigh =
    /^(\d+)\s*\+$/.exec(cleaned) ??
    /^(\d+)\s+or\s+(?:more|higher)$/i.exec(cleaned);
  if (openHigh) {
    const n = Number(openHigh[1]);
    if (Number.isInteger(n) && n >= 0 && n <= 12) {
      return { min: n, max: Number.POSITIVE_INFINITY, openHigh: true };
    }
  }

  // "1 or less", "2 or lower"
  const openLow = /^(\d+)\s+or\s+(?:less|lower)$/i.exec(cleaned);
  if (openLow) {
    const n = Number(openLow[1]);
    if (Number.isInteger(n) && n >= 0 && n <= 12) {
      return { min: Number.NEGATIVE_INFINITY, max: n, openLow: true };
    }
  }

  // "1-2", "1–3", "4 - 6", "1 or 2", "5 or 6"
  const rangeMatch = /^(\d+)\s*(?:[-–—]|or)\s*(\d+)$/i.exec(cleaned);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (Number.isInteger(a) && Number.isInteger(b) && a <= b && a >= 0 && b <= 12) {
      return { min: a, max: b };
    }
  }

  // Single digit "1".."6" (not "0", which belongs to Destiny Die Blank)
  const singleMatch = /^([1-6])$/.exec(cleaned);
  if (singleMatch) {
    const n = Number(singleMatch[1]);
    return { min: n, max: n };
  }

  return null;
}

function getOutcomeBracketSource(outcome: TaleOutcome): string | undefined {
  return outcome.badge ?? outcome.difficulty ?? outcome.label;
}

export function detectOutcomeRoller(
  outcomes: TaleOutcome[],
): DetectedOutcomeRoller | null {
  if (outcomes.length < 2) return null;

  const destinyMatches = outcomes.filter((o) =>
    Boolean(parseDestinyBracket(o.badge) ?? parseDestinyBracket(o.label)),
  );
  if (destinyMatches.length >= 2) {
    return { kind: 'destiny', outcomes: destinyMatches };
  }

  const d6Matches = outcomes.filter((o) =>
    Boolean(parseD6Bracket(o.badge) ?? parseD6Bracket(o.label)),
  );
  if (d6Matches.length >= 2) {
    return { kind: 'd6', outcomes: d6Matches };
  }

  return null;
}

export function resolveDestinyOutcome(
  outcomes: TaleOutcome[],
  face: DestinyDieFace,
): DestinyResolution {
  for (const outcome of outcomes) {
    const bracket =
      parseDestinyBracket(outcome.badge) ??
      parseDestinyBracket(getOutcomeBracketSource(outcome));
    if (bracket && bracket.includes(face)) {
      return {
        kind: 'destiny',
        face,
        matchedOutcomeId: outcome.id,
        matchedLabel: outcome.label,
      };
    }
  }
  return {
    kind: 'destiny',
    face,
    matchedOutcomeId: null,
    matchedLabel: null,
  };
}

export function resolveD6Outcome(
  outcomes: TaleOutcome[],
  dieRoll: number,
  modifier = 0,
): D6Resolution {
  const rawTotal = dieRoll + modifier;
  const parsedList = outcomes
    .map((outcome) => ({
      outcome,
      bracket:
        parseD6Bracket(outcome.badge) ??
        parseD6Bracket(getOutcomeBracketSource(outcome)),
    }))
    .filter(
      (item): item is { outcome: TaleOutcome; bracket: D6Bracket } =>
        item.bracket !== null,
    );

  // If no bracket explicitly reaches below 1 or above 6, clamp standard d6 totals into [1, 6]
  const hasBelowOne = parsedList.some(
    ({ bracket }) => bracket.openLow || bracket.min < 1,
  );
  const hasAboveSix = parsedList.some(
    ({ bracket }) => bracket.openHigh || bracket.max > 6,
  );

  let effectiveTotal = rawTotal;
  if (effectiveTotal < 1 && !hasBelowOne) effectiveTotal = 1;
  if (effectiveTotal > 6 && !hasAboveSix) effectiveTotal = 6;

  for (const { outcome, bracket } of parsedList) {
    if (effectiveTotal >= bracket.min && effectiveTotal <= bracket.max) {
      return {
        kind: 'd6',
        dieRoll,
        modifier,
        total: rawTotal,
        matchedOutcomeId: outcome.id,
        matchedLabel: outcome.badge ? `${outcome.label} (${outcome.badge})` : outcome.label,
      };
    }
  }

  return {
    kind: 'd6',
    dieRoll,
    modifier,
    total: rawTotal,
    matchedOutcomeId: null,
    matchedLabel: null,
  };
}
