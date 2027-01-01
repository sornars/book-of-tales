export const SPEECH_RATE_PRESETS = [0.85, 1, 1.25, 1.5, 1.75, 2] as const;

const MIN_SPEECH_RATE = 0.75;
const MAX_SPEECH_RATE = 2;

const NAV_BRACKET_RE = /^(?:go\s+to|turn\s+to|see)\b/i;
const REWARD_TOKEN_RE = /\b(?:D\d+|S\d+|W[+-]?\d+)\b/i;

/**
 * Clamps a speech playback rate to `[0.75, 2]`, falling back to `1` for invalid values.
 */
export function clampSpeechRate(rate: number): number {
  if (!Number.isFinite(rate)) {
    return 1;
  }
  return Math.min(MAX_SPEECH_RATE, Math.max(MIN_SPEECH_RATE, rate));
}

function isMechanicalBracketContent(inner: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed || NAV_BRACKET_RE.test(trimmed)) {
    return false;
  }
  if (/^[+-]\d/.test(trimmed)) {
    return true;
  }
  if (REWARD_TOKEN_RE.test(trimmed)) {
    return true;
  }
  if (trimmed.includes('/')) {
    return true;
  }
  return false;
}

/**
 * Prepares Book of Tales prose for natural spoken narration, keeping navigation references
 * while removing mechanical bracketed reward shorthand and bullet prefixes.
 */
export function cleanTextForSpeech(text: string): string {
  let out = text.replace(/^\s*[*•·\-]\s+/, '');

  // Handle nested bracket notation like [D1/W+1 [Max: Rich]] by stripping inner brackets cleanly.
  out = out.replace(/\[([^[\]]*(?:\[[^\]]*\][^[\]]*)*)\]/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (NAV_BRACKET_RE.test(trimmed)) {
      return trimmed;
    }
    if (isMechanicalBracketContent(trimmed)) {
      return '';
    }
    return full;
  });

  out = out
    .replace(/\s*—\s*/g, ', ')
    .replace(/(\d)\s*–\s*(\d)/g, '$1 to $2')
    .replace(/\s*–\s*/g, ', ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return out;
}

function splitOversizedSegment(segment: string, maxChars: number): string[] {
  if (segment.length <= maxChars) {
    return [segment];
  }

  const clauseParts = segment
    .split(/(?<=[,;:])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  const pushWordSplit = (text: string) => {
    const words = text.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length > maxChars && line) {
        chunks.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) {
      chunks.push(line);
    }
  };

  for (const part of clauseParts) {
    if (part.length > maxChars) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      pushWordSplit(part);
      continue;
    }
    const candidate = buffer ? `${buffer} ${part}` : part;
    if (candidate.length > maxChars && buffer) {
      chunks.push(buffer);
      buffer = part;
    } else {
      buffer = candidate;
    }
  }

  if (buffer) {
    chunks.push(buffer);
  }
  return chunks;
}

/**
 * Splits narration text into sentence-bounded chunks at or below `maxChars` so device
 * Web Speech engines do not silently truncate or stall on long passages.
 */
export function splitIntoSpeechChunks(text: string, maxChars = 220): string[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    return [];
  }
  if (cleaned.length <= maxChars) {
    return [cleaned];
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      chunks.push(...splitOversizedSegment(sentence, maxChars));
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxChars && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

export interface EntrySpeechInput {
  title?: string;
  condition?: string;
  paragraphs: string[];
  choices?: Array<{ text: string }>;
  skillPrompt?: string;
}

/**
 * Builds spoiler-safe spoken chunks for an entry header/narrative/choices/prompt only,
 * intentionally excluding collapsed outcomes.
 */
export function buildEntrySpeechChunks(
  input: EntrySpeechInput,
  maxChars = 360,
): string[] {
  const sections: string[] = [];
  if (input.title?.trim()) {
    sections.push(input.title.trim());
  }
  if (input.condition?.trim()) {
    sections.push(input.condition.trim());
  }
  for (const p of input.paragraphs) {
    if (p.trim()) {
      sections.push(p.trim());
    }
  }
  for (const choice of input.choices ?? []) {
    if (choice.text.trim()) {
      sections.push(choice.text.trim());
    }
  }
  if (input.skillPrompt?.trim()) {
    sections.push(input.skillPrompt.trim());
  }

  return sections.flatMap((section) => splitIntoSpeechChunks(section, maxChars));
}

/**
 * Builds spoken chunks for a single revealed outcome card.
 */
export function buildOutcomeSpeechChunks(
  outcome: {
    label: string;
    skill?: string;
    body: string[];
  },
  maxChars = 360,
): string[] {
  const sections: string[] = [];
  const heading = (outcome.skill ?? outcome.label).trim();
  if (heading) {
    sections.push(`${heading}.`);
  }
  for (const paragraph of outcome.body) {
    if (paragraph.trim()) {
      sections.push(paragraph.trim());
    }
  }
  return sections.flatMap((section) => splitIntoSpeechChunks(section, maxChars));
}

/**
 * Selects the user's chosen voice URI when present, falling back to a local English voice.
 */
export function pickPreferredVoice<
  T extends Pick<SpeechSynthesisVoice, 'voiceURI' | 'lang' | 'localService' | 'default'>,
>(voices: T[], preferredUri: string): T | null {
  if (voices.length === 0) {
    return null;
  }

  const trimmedUri = preferredUri.trim();
  if (trimmedUri) {
    const exact = voices.find((voice) => voice.voiceURI === trimmedUri);
    if (exact) {
      return exact;
    }
  }

  const localEnglish = voices.find(
    (voice) => voice.lang.toLowerCase().startsWith('en') && voice.localService,
  );
  if (localEnglish) {
    return localEnglish;
  }

  const anyEnglish = voices.find((voice) => voice.lang.toLowerCase().startsWith('en'));
  if (anyEnglish) {
    return anyEnglish;
  }

  const defaultVoice = voices.find((voice) => voice.default);
  return defaultVoice ?? voices[0];
}

/**
 * Builds an exact, collision-free session cache key for a synthesized speech chunk.
 */
export function makeSpeechBlobCacheKey(clipId: string, chunkText: string): string {
  return `${clipId}\0${chunkText}`;
}
