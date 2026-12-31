export interface RollRange {
  min: number;
  max: number;
}

export type ParsedBlock =
  | { kind: 'prose'; text: string; rewards: string[] }
  | { kind: 'conditional'; label: string; text: string; rewards: string[] }
  | { kind: 'choice-option'; number: string; label: string; text: string; rewards: string[] }
  | { kind: 'roll-prompt'; text: string; dieCount: 1 | 2; hasModifierHint: boolean }
  | {
      kind: 'roll-option';
      badge: string;
      range: RollRange | null;
      text: string;
      rewards: string[];
    }
  | {
      kind: 'destiny-option';
      symbol: '−' | '0' | '+';
      label: string;
      text: string;
      rewards: string[];
    };

export type GroupedParagraphItem =
  | { kind: 'prose'; text: string; rewards: string[] }
  | { kind: 'conditional'; label: string; text: string; rewards: string[] }
  | {
      kind: 'choice-group';
      prompt: string | null;
      options: Array<Extract<ParsedBlock, { kind: 'choice-option' }>>;
    }
  | {
      kind: 'roll-group';
      prompt: Extract<ParsedBlock, { kind: 'roll-prompt' }> | null;
      options: Array<Extract<ParsedBlock, { kind: 'roll-option' }>>;
    }
  | {
      kind: 'destiny-group';
      options: Array<Extract<ParsedBlock, { kind: 'destiny-option' }>>;
    };

export interface MatchedChoiceMeta {
  number: string;
  description: string;
  rewards: string[];
}

const ALL_CAPS_HEADING_RE = /^[A-Z][A-Z0-9\s'’\-&,]{2,55}$/;

const CHOICE_OPTION_RE = /^choice\s+(\d+)\s*:\s*(.*)$/i;

const CONDITIONAL_RE =
  /^(If\s+(?:you|the\s+other|he|she|it|not|any|both)\b[^:]{0,70}|Otherwise)\s*:\s*(.*)$/i;

const ROLL_PROMPT_RE =
  /^Roll\s+(one|two|1|2)\s+di(?:e|ce)\b|^Roll\s+(1|2)d6\b/i;

const ROLL_OPTION_RE =
  /^(?:[*•·❖♦◆\-]\s*)?(?:Die\s+Roll\s*)?\(?\s*(\d+\s*(?:[-–—]|or)\s*\d+|\d+\s*\+|\d+\s+or\s+(?:more|higher|less|lower)|1[0-2]|[1-9])\s*\)?\s*:\s*(.*)$/i;

const DESTINY_OPTION_RE =
  /^(Minus\s*\([−\-]\)|Blank\s*\(0\)|Plus\s*\(\+\))\s*:\s*(.*)$/i;

export function extractInlineRewards(text: string): { text: string; rewards: string[] } {
  const trimmed = text.trimEnd();
  if (!trimmed.endsWith(']')) {
    return { text, rewards: [] };
  }

  let depth = 0;
  let start = -1;
  for (let i = trimmed.length - 1; i >= 0; i -= 1) {
    const ch = trimmed[i];
    if (ch === ']') {
      depth += 1;
    } else if (ch === '[') {
      depth -= 1;
      if (depth === 0) {
        start = i;
        break;
      }
    }
  }

  if (start === -1) {
    return { text, rewards: [] };
  }

  const rawInner = trimmed
    .slice(start + 1, trimmed.length - 1)
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .trim();

  if (!rawInner) {
    return { text, rewards: [] };
  }

  let hasTopPipe = false;
  let parenDepth = 0;
  for (const ch of rawInner) {
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '|' && parenDepth === 0) {
      hasTopPipe = true;
      break;
    }
  }

  const delimiter = hasTopPipe ? '|' : '/';
  const rewards: string[] = [];
  let buf = '';
  parenDepth = 0;
  for (const ch of rawInner) {
    if (ch === '(') {
      parenDepth += 1;
      buf += ch;
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      buf += ch;
    } else if (ch === delimiter && parenDepth === 0) {
      const part = buf.trim();
      if (part) rewards.push(part);
      buf = '';
    } else {
      buf += ch;
    }
  }
  const tail = buf.trim();
  if (tail) rewards.push(tail);

  if (rewards.length === 0) {
    return { text, rewards: [] };
  }

  const prefix = trimmed.slice(0, start).trimEnd();
  return { text: prefix, rewards };
}

export function parseRollRange(badge: string): RollRange | null {
  const clean = badge.replace(/[–—]/g, '-').trim().toLowerCase();

  const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(clean);
  if (rangeMatch) {
    const min = Number(rangeMatch[1]);
    const max = Number(rangeMatch[2]);
    return { min: Math.min(min, max), max: Math.max(min, max) };
  }

  const orMatch = /^(\d+)\s+or\s+(\d+)$/.exec(clean);
  if (orMatch) {
    const a = Number(orMatch[1]);
    const b = Number(orMatch[2]);
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }

  const plusMatch = /^(\d+)\s*(?:\+|\s+or\s+(?:more|higher))$/.exec(clean);
  if (plusMatch) {
    return { min: Number(plusMatch[1]), max: Infinity };
  }

  const lessMatch = /^(\d+)\s+or\s+(?:less|lower)$/.exec(clean);
  if (lessMatch) {
    return { min: -Infinity, max: Number(lessMatch[1]) };
  }

  const exactMatch = /^(\d+)$/.exec(clean);
  if (exactMatch) {
    const value = Number(exactMatch[1]);
    return { min: value, max: value };
  }

  return null;
}

function normalizeRollBadge(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*[-–—]\s*/g, '–');
}

export function parseParagraphBlock(raw: string): ParsedBlock {
  const trimmed = raw.trim();

  const choiceMatch = CHOICE_OPTION_RE.exec(trimmed);
  if (choiceMatch) {
    const number = choiceMatch[1];
    const { text, rewards } = extractInlineRewards(choiceMatch[2].trim());
    return {
      kind: 'choice-option',
      number,
      label: `Choice ${number}`,
      text,
      rewards,
    };
  }

  const destinyMatch = DESTINY_OPTION_RE.exec(trimmed);
  if (destinyMatch) {
    const rawHeader = destinyMatch[1].toLowerCase();
    const { text, rewards } = extractInlineRewards(destinyMatch[2].trim());
    if (rawHeader.startsWith('minus')) {
      return { kind: 'destiny-option', symbol: '−', label: 'Minus', text, rewards };
    }
    if (rawHeader.startsWith('blank')) {
      return { kind: 'destiny-option', symbol: '0', label: 'Blank', text, rewards };
    }
    return { kind: 'destiny-option', symbol: '+', label: 'Plus', text, rewards };
  }

  const rollOptionMatch = ROLL_OPTION_RE.exec(trimmed);
  if (rollOptionMatch) {
    const badge = normalizeRollBadge(rollOptionMatch[1]);
    const { text, rewards } = extractInlineRewards(rollOptionMatch[2].trim());
    return {
      kind: 'roll-option',
      badge,
      range: parseRollRange(badge),
      text,
      rewards,
    };
  }

  const rollPromptMatch = ROLL_PROMPT_RE.exec(trimmed);
  if (rollPromptMatch) {
    const token = (rollPromptMatch[1] ?? rollPromptMatch[2] ?? '1').toLowerCase();
    const dieCount: 1 | 2 = token === 'two' || token === '2' ? 2 : 1;
    const hasModifierHint = /\badd(?:ing)?\b/i.test(trimmed);
    return { kind: 'roll-prompt', text: trimmed, dieCount, hasModifierHint };
  }

  const condMatch = CONDITIONAL_RE.exec(trimmed);
  if (condMatch) {
    const { text, rewards } = extractInlineRewards(condMatch[2].trim());
    return {
      kind: 'conditional',
      label: condMatch[1].trim(),
      text,
      rewards,
    };
  }

  const { text, rewards } = extractInlineRewards(trimmed);
  return { kind: 'prose', text, rewards };
}

export function groupParagraphBlocks(paragraphs: string[]): GroupedParagraphItem[] {
  const parsed = paragraphs.map(parseParagraphBlock);
  const items: GroupedParagraphItem[] = [];

  let i = 0;
  while (i < parsed.length) {
    const current = parsed[i];

    if (current.kind === 'roll-prompt') {
      const options: Array<Extract<ParsedBlock, { kind: 'roll-option' }>> = [];
      let j = i + 1;
      while (j < parsed.length && parsed[j].kind === 'roll-option') {
        options.push(parsed[j] as Extract<ParsedBlock, { kind: 'roll-option' }>);
        j += 1;
      }
      if (options.length > 0) {
        items.push({ kind: 'roll-group', prompt: current, options });
        i = j;
        continue;
      }
      items.push({ kind: 'prose', text: current.text, rewards: [] });
      i += 1;
      continue;
    }

    if (current.kind === 'roll-option') {
      const options: Array<Extract<ParsedBlock, { kind: 'roll-option' }>> = [current];
      let j = i + 1;
      while (j < parsed.length && parsed[j].kind === 'roll-option') {
        options.push(parsed[j] as Extract<ParsedBlock, { kind: 'roll-option' }>);
        j += 1;
      }
      items.push({ kind: 'roll-group', prompt: null, options });
      i = j;
      continue;
    }

    if (
      current.kind === 'prose' &&
      current.rewards.length === 0 &&
      current.text.trimEnd().endsWith(':') &&
      parsed[i + 1]?.kind === 'choice-option'
    ) {
      const options: Array<Extract<ParsedBlock, { kind: 'choice-option' }>> = [];
      let j = i + 1;
      while (j < parsed.length && parsed[j].kind === 'choice-option') {
        options.push(parsed[j] as Extract<ParsedBlock, { kind: 'choice-option' }>);
        j += 1;
      }
      items.push({ kind: 'choice-group', prompt: current.text, options });
      i = j;
      continue;
    }

    if (current.kind === 'choice-option') {
      const options: Array<Extract<ParsedBlock, { kind: 'choice-option' }>> = [current];
      let j = i + 1;
      while (j < parsed.length && parsed[j].kind === 'choice-option') {
        options.push(parsed[j] as Extract<ParsedBlock, { kind: 'choice-option' }>);
        j += 1;
      }
      items.push({ kind: 'choice-group', prompt: null, options });
      i = j;
      continue;
    }

    if (current.kind === 'destiny-option') {
      const options: Array<Extract<ParsedBlock, { kind: 'destiny-option' }>> = [current];
      let j = i + 1;
      while (j < parsed.length && parsed[j].kind === 'destiny-option') {
        options.push(parsed[j] as Extract<ParsedBlock, { kind: 'destiny-option' }>);
        j += 1;
      }
      if (options.length >= 2) {
        items.push({ kind: 'destiny-group', options });
        i = j;
        continue;
      }
      items.push({
        kind: 'conditional',
        label: `${current.label} (${current.symbol})`,
        text: current.text,
        rewards: current.rewards,
      });
      i += 1;
      continue;
    }

    items.push(current);
    i += 1;
  }

  return items;
}

export function stripTrailingChoiceDestination(
  text: string,
  targetId: string,
): string {
  const trimmed = text.trim();
  const safeTarget = targetId.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!safeTarget) {
    return trimmed;
  }

  const phraseRe = new RegExp(
    `[,;:\\s—–-]*\\b(?:go\\s+to|turn(?:\\s+immediately)?\\s+to|see(?:\\s+also)?|read)\\s+(?:paragraph|para\\.?)\\s+#?${safeTarget}\\s*\\.?$`,
    'i',
  );
  const parenRe = new RegExp(`\\s*\\(\\s*#?${safeTarget}\\s*\\)\\s*\\.?$`, 'i');

  const cleaned = trimmed.replace(phraseRe, '').replace(parenRe, '').trim();
  return cleaned || trimmed;
}

export function extractLeadingHeading(
  paragraphs: string[],
  existingTitle?: string,
): { title?: string; bodyParagraphs: string[] } {
  if (existingTitle?.trim() || paragraphs.length < 2) {
    return { title: existingTitle, bodyParagraphs: paragraphs };
  }

  const first = paragraphs[0].trim();
  if (ALL_CAPS_HEADING_RE.test(first) && /[A-Z].*[A-Z]/.test(first)) {
    return {
      title: first,
      bodyParagraphs: paragraphs.slice(1),
    };
  }

  return { title: existingTitle, bodyParagraphs: paragraphs };
}

export function extractMatchedChoiceOutcomes(
  paragraphs: string[],
  outcomes: Array<{ id: string; label: string }>,
): {
  narrativeParagraphs: string[];
  choicePrompt: string | null;
  choiceMetaByOutcomeId: Record<string, MatchedChoiceMeta>;
} | null {
  if (outcomes.length === 0 || paragraphs.length === 0) {
    return null;
  }

  let choiceStartIdx = paragraphs.length;
  const trailingChoices: Array<Extract<ParsedBlock, { kind: 'choice-option' }>> = [];
  while (choiceStartIdx > 0) {
    const parsed = parseParagraphBlock(paragraphs[choiceStartIdx - 1]);
    if (parsed.kind !== 'choice-option') {
      break;
    }
    trailingChoices.unshift(parsed);
    choiceStartIdx -= 1;
  }

  if (trailingChoices.length === 0) {
    return null;
  }

  let choicePrompt: string | null = null;
  let cutIdx = choiceStartIdx;
  if (choiceStartIdx > 0) {
    const prevParsed = parseParagraphBlock(paragraphs[choiceStartIdx - 1]);
    if (
      prevParsed.kind === 'prose' &&
      prevParsed.rewards.length === 0 &&
      prevParsed.text.trimEnd().endsWith(':')
    ) {
      choicePrompt = prevParsed.text;
      cutIdx = choiceStartIdx - 1;
    }
  }

  const choicesByKey = new Map<string, MatchedChoiceMeta>();
  for (const choice of trailingChoices) {
    choicesByKey.set(choice.label.trim().toLowerCase(), {
      number: choice.number,
      description: choice.text,
      rewards: choice.rewards,
    });
  }

  if (choicesByKey.size !== outcomes.length) {
    return null;
  }

  const choiceMetaByOutcomeId: Record<string, MatchedChoiceMeta> = {};
  for (const outcome of outcomes) {
    const meta = choicesByKey.get(outcome.label.trim().toLowerCase());
    if (!meta) {
      return null;
    }
    choiceMetaByOutcomeId[outcome.id] = meta;
  }

  if (Object.keys(choiceMetaByOutcomeId).length !== outcomes.length) {
    return null;
  }

  return {
    narrativeParagraphs: paragraphs.slice(0, cutIdx),
    choicePrompt,
    choiceMetaByOutcomeId,
  };
}
