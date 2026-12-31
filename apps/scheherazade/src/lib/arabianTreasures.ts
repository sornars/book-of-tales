import type { TextSegment } from '@book-of-tales/core';

const ARABIAN_SKILLS = new Set([
  'ACTING AND DISGUISE',
  'APPEARANCE',
  'BARGAINING AND EVALUATION',
  'BEGUILING',
  'COURTLY GRACES',
  'ENDURING HARDSHIP',
  'LUCK',
  'MAGIC',
  'PIETY',
  'QUICK THINKING',
  'SCHOLARSHIP',
  'SEAMANSHIP',
  'SEDUCTION',
  'STEALTH AND STEALING',
  'STORYTELLING',
  'WEAPON USE',
  'WILDERNESS LORE',
  'WISDOM',
]);

const NON_TREASURE_ALL_CAPS = new Set([
  'NO SKILL',
  'ANY TREASURE',
  'ALL',
  'NONE',
  'DEATH',
  'ENDINGS',
  'MILESTONE',
  'BARELY SUCCESSFUL',
  'MILDLY SUCCESSFUL',
  'MODESTLY SUCCESSFUL',
  'FAIRLY SUCCESSFUL',
  'SUCCESSFUL',
  'GREATLY SUCCESSFUL',
  'SPECTACULARLY SUCCESSFUL',
  'UNSUCCESSFUL',
  'MUST FIGHT',
  'NOT CHARMED',
  'GRIEF STRICKEN',
  'PRINCELY OR ANY TREASURE',
  'BABY GIRL',
  'CAVE OF WONDERS',
  'HAUNTED HOUSE',
  'THE CITY OF BRASS',
  'THE JEWELED FORTRESS',
  'THE LAKE OF COLORS',
  'THE VALLEY OF DIAMONDS',
  'THE UNDERSEA KINGDOM',
  'THE DUSKY LAND',
  'THE SEPULCHRE OF SOLOMON',
  'THE ISLAND OF CAMPHOR',
  'THE ISLAND OF WAK-WAK',
  'MOUNT KAF',
  'MT. KAF',
  'MAGNETIC MOUNTAIN',
  'CITY OF BRASS',
  'JEWELED FORTRESS',
  'VALLEY OF DIAMONDS',
  'LAKE OF COLORS',
  'UNDERSEA KINGDOM',
  'DUSKY LAND',
  'SEPULCHRE OF SOLOMON',
  'HIGH PASSES',
]);

export const KNOWN_BASE_TREASURES = [
  'Book of Hidden Treasures',
  'Book of Hidden Secrets',
  'Celestial Planisphere',
  'Protective Talisman',
  'Sword of Invisibility',
  'Thunderbolt Sword',
  'Magic Saddlebags',
  'One Hundred Keys',
  'Ring of Solomon',
  'Sparkling Spear',
  'Giant Diamonds',
  'Brass Horseman',
  'Carnelian Idol',
  'Giant Diamond',
  'Parchment Map',
  'Robe of Honor',
  'Flying Carpet',
  'Brass Trumpet',
  'Clear Potion',
  'Magic Carpet',
  'Golden Apple',
  'Copper Drum',
  'Ebony Horse',
  'Dendan Oil',
  'Magic Bead',
  'Magic Lamp',
  'Seal Ring',
] as const;

export const KNOWN_ARABIAN_STATUSES = [
  // Base 28 statuses
  'Accursed',
  'Beast Form',
  'Beloved',
  'Blessed',
  'Crippled',
  'Determined',
  'Diseased',
  'Enslaved',
  'Ensorcelled',
  'Envious',
  'Fated',
  'Grief-Stricken',
  'Grief Stricken',
  'Imprisoned',
  'Insane',
  'Lost',
  'Love Struck',
  'Married',
  'On Pilgrimage',
  'Outlaw',
  'Pursued',
  'Respected',
  'Scorned',
  'Sex-Changed',
  'Sultan',
  'Under Geas',
  'Vizier',
  'Wounded',
  // Common Solo Quest statuses
  'A Little Learning',
  'Acquired Knowledge',
  'Ali Enslaved',
  'Ali Freed',
  'Ali Lost',
  'Ally',
  'Betrayed',
  'Captive',
  'Enlightened',
  'Exiled',
  'Forewarned',
  'Guided',
  'In Pursuit',
  'Indebted',
  'Late',
  'Mustapha Escapes',
  'Mysterious Stranger',
  'Nemesis',
  'Oathbound',
  'Paid',
  'Smitten',
  'Torc Stolen',
  'Visions',
  'Voices',
] as const;

const KNOWN_STATUS_SET_LOWER = new Set<string>(
  KNOWN_ARABIAN_STATUSES.map((name) => name.toLowerCase()),
);
const MULTI_WORD_TITLE_STATUSES = KNOWN_ARABIAN_STATUSES.filter((name) =>
  /[ -]/.test(name),
);
const MULTI_WORD_TITLE_STATUS_LOWER = new Set<string>(
  MULTI_WORD_TITLE_STATUSES.map((name) => name.toLowerCase()),
);
const SINGLE_WORD_TITLE_STATUSES = KNOWN_ARABIAN_STATUSES.filter(
  (name) => !/[ -]/.test(name),
);

const MULTI_WORD_TITLE_SKILLS = [
  'Bargaining and Evaluation',
  'Stealth and Stealing',
  'Acting and Disguise',
  'Enduring Hardship',
  'Wilderness Lore',
  'Courtly Graces',
  'Quick Thinking',
  'Weapon Use',
] as const;

const KNOWN_TREASURE_SET_LOWER = new Set<string>(
  KNOWN_BASE_TREASURES.map((name) => name.toLowerCase()),
);
const MULTI_WORD_TITLE_SKILL_LOWER = new Set<string>(
  MULTI_WORD_TITLE_SKILLS.map((name) => name.toLowerCase()),
);

const LOSS_PREFIX_RE = /^(?:Lose(?:\s+(?:one|a|all))?|Discard)\s+/i;
const GAIN_PREFIX_RE = /^(?:Gain|Draw\s+(?:one|two|a))\s+/i;
const STAT_OR_REF_CODE_RE = /^(?:[DSWQ][+-=]?\d|SI$|DI$|SQ\d)/i;
const SKILL_TIER_SUFFIX_RE = /\s*\((?:Master|Skill|Talent)\)\s*$/i;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KNOWN_TREASURE_PATTERN = KNOWN_BASE_TREASURES.map(escapeRe).join('|');
const TITLE_SKILL_PATTERN = MULTI_WORD_TITLE_SKILLS.map(escapeRe).join('|');
const TITLE_STATUS_PATTERN = MULTI_WORD_TITLE_STATUSES.map(escapeRe).join('|');
const CONDITIONAL_STATUS_PATTERN = SINGLE_WORD_TITLE_STATUSES.map(escapeRe).join('|');
const ALL_CAPS_SKILL_PATTERN = Array.from(ARABIAN_SKILLS)
  .sort((a, b) => b.length - a.length)
  .map(escapeRe)
  .join('|');

const INLINE_OBJECT_REGEX = new RegExp(
  `\\b(${KNOWN_TREASURE_PATTERN})\\b|\\b(${TITLE_SKILL_PATTERN})\\b|\\b(Accompanied:\\s*[A-Z][a-zA-Z'’-]+)\\b|\\b(${TITLE_STATUS_PATTERN})\\b|(\\b[Ii]f\\s+you\\s+(?:have|are)\\s+)(${CONDITIONAL_STATUS_PATTERN})\\b|\\b([A-Z]{2,}(?:['’][A-Z]+)?(?:[ -][A-Z]{2,}(?:['’][A-Z]+)?)+)\\b|\\b(${ALL_CAPS_SKILL_PATTERN})\\b`,
  'g',
);

const MINOR_TITLE_WORDS = new Set([
  'of',
  'and',
  'the',
  'in',
  'on',
  'to',
  'for',
  'a',
  'an',
  'or',
  'by',
]);

function capitalizeSegment(segment: string): string {
  const lower = segment.toLowerCase();
  const idx = lower.search(/[a-z]/);
  if (idx === -1) return lower;
  return lower.slice(0, idx) + lower[idx].toUpperCase() + lower.slice(idx + 1);
}

export function formatArabianTitleCase(text: string): string {
  return text
    .trim()
    .split(/(\s+)/)
    .map((token, idx) => {
      if (/^\s+$/.test(token)) return token;
      const lower = token.toLowerCase();
      if (idx > 0 && MINOR_TITLE_WORDS.has(lower)) {
        return lower;
      }
      return token
        .split('-')
        .map((part) => capitalizeSegment(part))
        .join('-');
    })
    .join('');
}

function normalizePrefix(rawPrefix: string): string {
  if (!rawPrefix) return '';
  const trimmed = rawPrefix.trimEnd();
  if (trimmed === trimmed.toUpperCase()) {
    const words = trimmed.split(/\s+/);
    const formatted = words
      .map((w, idx) => (idx === 0 ? capitalizeSegment(w) : w.toLowerCase()))
      .join(' ');
    return `${formatted} `;
  }
  return `${trimmed} `;
}

export function classifyTreasureReward(
  raw: string,
): { isLoss: boolean; label: string; display: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lossMatch = LOSS_PREFIX_RE.exec(trimmed);
  const gainMatch = !lossMatch ? GAIN_PREFIX_RE.exec(trimmed) : null;
  const isLoss = Boolean(lossMatch);
  const rawPrefix = lossMatch?.[0] ?? gainMatch?.[0] ?? '';
  const core = rawPrefix ? trimmed.slice(rawPrefix.length).trim() : trimmed;

  if (!core) return null;
  if (/^(?:ACCOMPANIED|PURSUED)\b/i.test(core)) return null;
  if (STAT_OR_REF_CODE_RE.test(core)) return null;

  const prefix = normalizePrefix(rawPrefix);

  // Generic Treasure / Treasures tokens (e.g. "Treasure", "Lose one Treasure", "Draw two Treasures")
  if (/^treasures?(?:\s+of\s+your\s+choice)?$/i.test(core)) {
    const normCore = core === core.toUpperCase() ? formatArabianTitleCase(core) : core;
    return { isLoss, label: normCore, display: `${prefix}${normCore}` };
  }

  const coreLower = core.toLowerCase();
  if (KNOWN_TREASURE_SET_LOWER.has(coreLower)) {
    const normCore = core === core.toUpperCase() ? formatArabianTitleCase(core) : core;
    return { isLoss, label: normCore, display: `${prefix}${normCore}` };
  }

  // Solo Quest ALL-CAPS object tokens (single or multi-word), excluding Skills & structural headers
  const coreUpper = core.toUpperCase();
  if (
    core === coreUpper &&
    /[A-Z]{3,}/.test(core) &&
    !core.includes(':') &&
    !ARABIAN_SKILLS.has(coreUpper) &&
    !NON_TREASURE_ALL_CAPS.has(coreUpper)
  ) {
    const normCore = formatArabianTitleCase(core);
    return { isLoss, label: normCore, display: `${prefix}${normCore}` };
  }

  return null;
}

export function classifySkillReward(
  raw: string,
): { isLoss: boolean; label: string; display: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lossMatch = LOSS_PREFIX_RE.exec(trimmed);
  const gainMatch = !lossMatch ? GAIN_PREFIX_RE.exec(trimmed) : null;
  const isLoss = Boolean(lossMatch);
  const rawPrefix = lossMatch?.[0] ?? gainMatch?.[0] ?? '';
  const body = rawPrefix ? trimmed.slice(rawPrefix.length).trim() : trimmed;

  const tierMatch = SKILL_TIER_SUFFIX_RE.exec(body);
  const tierSuffix = tierMatch ? ` ${tierMatch[0].trim()}` : '';
  const core = tierMatch ? body.slice(0, tierMatch.index).trim() : body;
  if (!core) return null;

  const prefix = normalizePrefix(rawPrefix);

  if (/^(?:any\s+)?(?:one|1)\s+skill$/i.test(core)) {
    return { isLoss, label: core, display: `${prefix}${core}${tierSuffix}` };
  }

  if (ARABIAN_SKILLS.has(core.toUpperCase())) {
    const normCore = core === core.toUpperCase() ? formatArabianTitleCase(core) : core;
    return { isLoss, label: normCore, display: `${prefix}${normCore}${tierSuffix}` };
  }

  return null;
}

const TRAILING_PAREN_RE = /\s*\(([^)]+)\)\s*$/;

function normalizeStatusParen(inner: string): string {
  const trimmed = inner.trim();
  if (/^[A-Z][A-Z\s'-]+$/.test(trimmed)) {
    return `(${formatArabianTitleCase(trimmed)})`;
  }
  return `(${trimmed})`;
}

export function classifyStatusReward(
  raw: string,
): { isLoss: boolean; label: string; display: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lossMatch = LOSS_PREFIX_RE.exec(trimmed);
  const gainMatch = !lossMatch ? GAIN_PREFIX_RE.exec(trimmed) : null;
  const isLoss = Boolean(lossMatch);
  const rawPrefix = lossMatch?.[0] ?? gainMatch?.[0] ?? '';
  const body = rawPrefix ? trimmed.slice(rawPrefix.length).trim() : trimmed;

  const parenMatch = TRAILING_PAREN_RE.exec(body);
  const parenSuffix = parenMatch ? ` ${normalizeStatusParen(parenMatch[1])}` : '';
  const core = parenMatch ? body.slice(0, parenMatch.index).trim() : body;
  if (!core) return null;

  const prefix = normalizePrefix(rawPrefix);

  const accompMatch = /^ACCOMPANIED:\s*(.+)$/i.exec(core);
  if (accompMatch) {
    const rawName = accompMatch[1].trim();
    const normName =
      rawName === rawName.toUpperCase() ? formatArabianTitleCase(rawName) : rawName;
    const normCore = `Accompanied: ${normName}`;
    return {
      isLoss,
      label: normCore,
      display: `${prefix}${normCore}${parenSuffix}`,
    };
  }

  if (/^(?:any\s+)?(?:one\s+)?status(?:es)?(?:\s+of\s+your\s+choice)?$/i.test(core)) {
    return { isLoss, label: core, display: `${prefix}${core}${parenSuffix}` };
  }

  if (KNOWN_STATUS_SET_LOWER.has(core.toLowerCase())) {
    const normCore = core === core.toUpperCase() ? formatArabianTitleCase(core) : core;
    return {
      isLoss,
      label: normCore,
      display: `${prefix}${normCore}${parenSuffix}`,
    };
  }

  return null;
}

function isExactTitleOrAllCaps(match: string): boolean {
  if (match === match.toUpperCase()) return true;
  // Require Title Case for known base treasures so lowercase prose ("a giant diamond") stays plain
  const words = match.split(/\s+/);
  return words.every((word) => {
    const lower = word.toLowerCase();
    if (lower === 'of' || lower === 'the' || lower === 'and') return true;
    return /^[A-Z]/.test(word);
  });
}

export function splitTextWithTreasureHighlights(text: string): TextSegment[] {
  if (!text) return [];
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = segments[segments.length - 1];
    if (prev && prev.type === 'text') {
      prev.value += chunk;
    } else {
      segments.push({ type: 'text', value: chunk });
    }
  };

  INLINE_OBJECT_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_OBJECT_REGEX.exec(text)) !== null) {
    const knownTreasure = match[1];
    const titleSkill = match[2];
    const accompaniedStatus = match[3];
    const titleStatus = match[4];
    const conditionalPrefix = match[5];
    const conditionalStatus = match[6];
    const allCapsPhrase = match[7];
    const allCapsSkill = match[8];

    if (conditionalPrefix !== undefined && conditionalStatus !== undefined) {
      if (match.index > lastIndex) {
        pushText(text.slice(lastIndex, match.index));
      }
      pushText(conditionalPrefix);
      segments.push({
        type: 'highlight',
        value: conditionalStatus,
        variant: 'status',
      });
      lastIndex = match.index + match[0].length;
      continue;
    }

    let candidate: string | undefined;
    let variant: 'treasure' | 'skill' | 'status' = 'treasure';

    if (knownTreasure !== undefined) {
      if (!isExactTitleOrAllCaps(knownTreasure)) continue;
      candidate = knownTreasure;
      variant = 'treasure';
    } else if (titleSkill !== undefined) {
      if (!MULTI_WORD_TITLE_SKILL_LOWER.has(titleSkill.toLowerCase())) continue;
      candidate = titleSkill;
      variant = 'skill';
    } else if (accompaniedStatus !== undefined) {
      candidate = accompaniedStatus;
      variant = 'status';
    } else if (titleStatus !== undefined) {
      if (!MULTI_WORD_TITLE_STATUS_LOWER.has(titleStatus.toLowerCase())) continue;
      candidate = titleStatus;
      variant = 'status';
    } else if (allCapsPhrase !== undefined) {
      const upper = allCapsPhrase.toUpperCase();
      if (ARABIAN_SKILLS.has(upper)) {
        candidate = allCapsPhrase;
        variant = 'skill';
      } else if (NON_TREASURE_ALL_CAPS.has(upper) || upper.startsWith('SQ')) {
        continue;
      } else {
        candidate = allCapsPhrase;
        variant = 'treasure';
      }
    } else if (allCapsSkill !== undefined) {
      if (allCapsSkill !== allCapsSkill.toUpperCase()) continue;
      candidate = allCapsSkill;
      variant = 'skill';
    }

    if (!candidate) continue;

    if (match.index > lastIndex) {
      pushText(text.slice(lastIndex, match.index));
    }
    segments.push({
      type: 'highlight',
      value: candidate === candidate.toUpperCase() ? formatArabianTitleCase(candidate) : candidate,
      variant,
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    pushText(text.slice(lastIndex));
  }

  return segments.length > 0 ? segments : [{ type: 'text', value: text }];
}
