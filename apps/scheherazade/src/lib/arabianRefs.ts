import { defaultNormalizeEntryId, type TextSegment } from '@book-of-tales/core';
import { splitTextWithTreasureHighlights } from './arabianTreasures';

export const MIN_ARABIAN_PARAGRAPH = 1;
export const MAX_ARABIAN_PARAGRAPH = 2600;
export const SOLO_ENTRY_ID_REGEX = /^SQ\d{3,4}$/i;

export function isSoloEntryId(id: string): boolean {
  return SOLO_ENTRY_ID_REGEX.test(id.trim());
}

export function isValidArabianParagraphNumber(num: number): boolean {
  return (
    Number.isInteger(num) &&
    num >= MIN_ARABIAN_PARAGRAPH &&
    num <= MAX_ARABIAN_PARAGRAPH
  );
}

export function normalizeArabianEntryId(input: string): string {
  const cleaned = defaultNormalizeEntryId(input);
  const compactSolo = /^SQ\s*(\d{3,4})$/i.exec(cleaned);
  if (compactSolo) {
    return `SQ${compactSolo[1]}`;
  }
  if (/^\d+$/.test(cleaned)) {
    const num = Number(cleaned);
    if (num >= MIN_ARABIAN_PARAGRAPH) {
      return String(num);
    }
  }
  return cleaned;
}

const ARABIAN_REF_REGEX =
  /\b(SQ\d{3,4})\b|\b((?:see(?:\s+also)?|go\s+to|turn(?:\s+immediately)?\s+to|read\s+paragraph|paragraph|para\.?)\s+#?)(\d{1,4})\b|\(\s*(#?)(\d{1,4})\s*\)/gi;

/**
 * Tokenize Arabian Nights prose into plain text and clickable paragraph references (1–2600 and SQ###).
 * Explicitly avoids matching reward tokens (D1, S2, W+1, Q+2), dice ranges (1-2, 1d6), or out-of-range numbers.
 */
export function tokenizeArabianRefs(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = segments[segments.length - 1];
    if (prev && prev.type === 'text') {
      prev.value += chunk;
    } else {
      segments.push({ type: 'text', value: chunk });
    }
  };

  ARABIAN_REF_REGEX.lastIndex = 0;
  while ((match = ARABIAN_REF_REGEX.exec(text)) !== null) {
    const soloId = match[1];
    const keywordPrefix = match[2];
    const keywordNum = match[3];
    const parenHash = match[4];
    const parenNum = match[5];

    if (soloId !== undefined) {
      if (match.index > lastIndex) {
        pushText(text.slice(lastIndex, match.index));
      }
      segments.push({
        type: 'ref',
        value: soloId,
        id: soloId.toUpperCase(),
      });
      lastIndex = match.index + match[0].length;
      continue;
    }

    const numStr = keywordNum ?? parenNum;
    const numVal = Number(numStr);

    if (!numStr || !isValidArabianParagraphNumber(numVal)) {
      pushText(text.slice(lastIndex, match.index + match[0].length));
      lastIndex = match.index + match[0].length;
      continue;
    }

    if (match.index > lastIndex) {
      pushText(text.slice(lastIndex, match.index));
    }

    const normalizedId = String(numVal);

    if (keywordPrefix !== undefined && keywordNum !== undefined) {
      pushText(keywordPrefix);
      segments.push({
        type: 'ref',
        value: keywordNum,
        id: normalizedId,
      });
    } else if (parenNum !== undefined) {
      pushText(`(${parenHash ?? ''}`);
      segments.push({
        type: 'ref',
        value: parenNum,
        id: normalizedId,
      });
      pushText(')');
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    pushText(text.slice(lastIndex));
  }

  if (segments.length === 0) {
    segments.push({ type: 'text', value: text });
  }

  return segments.flatMap((segment) =>
    segment.type === 'text' ? splitTextWithTreasureHighlights(segment.value) : [segment],
  );
}
