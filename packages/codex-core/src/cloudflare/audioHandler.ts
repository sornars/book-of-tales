import {
  constantTimeBearerMatch,
  extractBearerToken,
  type CodexFunctionEnv,
} from './codexHandler';

export interface AudioFunctionEnv extends CodexFunctionEnv {
  GEMINI_API_KEY?: string;
  GEMINI_TTS_MODEL?: string;
  GEMINI_TTS_VOICE?: string;
}

export interface AudioFunctionContext {
  request: Request;
  env: AudioFunctionEnv;
}

export interface AudioHandlerConfig {
  gameSlug: string;
  voiceName: string;
  stylePrompt: string;
  defaultModel?: string;
}

const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const MAX_TTS_INPUT_CHARS = 8000;

const JSON_NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(
  status: number,
  payload: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...JSON_NO_STORE_HEADERS,
      ...extraHeaders,
    },
  });
}

/**
 * Normalizes a clip identifier into a safe R2 object key segment.
 */
export function sanitizeClipId(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || 'clip';
}

/**
 * Parses `rate=<Hz>` from a Gemini audio MIME type, clamping to `[8000, 96000]`.
 */
export function parseSampleRateFromMime(mimeType: string | undefined): number {
  if (!mimeType) return 24000;
  const match = /rate=(\d+)/i.exec(mimeType);
  if (!match) return 24000;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed)) return 24000;
  return Math.min(96000, Math.max(8000, parsed));
}

/**
 * Decodes a base64 string into a raw byte array.
 */
export function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Prepends a 44-byte RIFF/WAVE header onto little-endian PCM bytes.
 */
export function pcmToWav(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16,
): Uint8Array {
  const blockAlign = (channels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const buffer = new ArrayBuffer(44 + pcmBytes.byteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.byteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, pcmBytes.byteLength, true);

  const out = new Uint8Array(buffer);
  out.set(pcmBytes, 44);
  return out;
}

/**
 * Validates raw 16-bit mono PCM bytes against Gemini's long-pause hallucination mode
 * (extended dead air after initial speech or runaway audio duration vs. text length).
 */
export function detectRunawaySilence(
  pcmBytes: Uint8Array,
  sampleRate: number,
  textLength: number,
): 'excessive-duration' | 'runaway-silence' | null {
  if (sampleRate <= 0 || pcmBytes.byteLength < 2) {
    return null;
  }

  const durationSec = pcmBytes.byteLength / (sampleRate * 2);
  const maxReasonableSec = Math.max(45, textLength * 0.16);
  if (durationSec > maxReasonableSec) {
    return 'excessive-duration';
  }

  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength);
  const windowBytes = sampleRate * 2;
  let sawSpeech = false;
  let silentStreak = 0;

  for (
    let offset = 0;
    offset + windowBytes <= pcmBytes.byteLength;
    offset += windowBytes
  ) {
    let sumSq = 0;
    for (let pos = offset; pos < offset + windowBytes; pos += 2) {
      const sample = view.getInt16(pos, true);
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / sampleRate);

    if (rms >= 250) {
      sawSpeech = true;
      silentStreak = 0;
    } else if (sawSpeech && rms < 120) {
      silentStreak += 1;
      if (silentStreak >= 5) {
        return 'runaway-silence';
      }
    } else {
      silentStreak = 0;
    }
  }

  return null;
}

async function sha256HexPrefix(input: string, length = 16): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, length);
}

function isRiffWave(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  );
}

function extractGeminiAudioPart(
  payload: unknown,
): { data: string; mimeType?: string } | null {
  if (!payload || typeof payload !== 'object') return null;
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates)) return null;

  for (const cand of candidates) {
    if (!cand || typeof cand !== 'object') continue;
    const content = (cand as { content?: unknown }).content;
    if (!content || typeof content !== 'object') continue;
    const parts = (content as { parts?: unknown }).parts;
    if (!Array.isArray(parts)) continue;

    for (const part of parts) {
      if (!part || typeof part !== 'object') continue;
      const rec = part as Record<string, unknown>;
      const inline = rec.inlineData ?? rec.inline_data;
      if (!inline || typeof inline !== 'object') continue;
      const inlineRec = inline as Record<string, unknown>;
      if (typeof inlineRec.data === 'string' && inlineRec.data.length > 0) {
        return {
          data: inlineRec.data,
          mimeType:
            typeof inlineRec.mimeType === 'string'
              ? inlineRec.mimeType
              : typeof inlineRec.mime_type === 'string'
                ? inlineRec.mime_type
                : undefined,
        };
      }
    }
  }
  return null;
}

/**
 * Lazily generates Gemini TTS WAV narration on cache miss, persists it in private R2,
 * and serves cached WAV bytes behind Bearer auth matching `CODEX_SYNC_KEY`.
 */
export async function handleAudioRequest(
  context: AudioFunctionContext,
  config: AudioHandlerConfig,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  if (context.request.method !== 'POST') {
    return jsonResponse(405, { error: 'Method Not Allowed' }, { Allow: 'POST' });
  }

  const bucket = context.env.CODEX_BUCKET;
  const expectedKey = context.env.CODEX_SYNC_KEY?.trim() ?? '';
  if (!bucket || !expectedKey) {
    return jsonResponse(503, { error: 'Codex audio storage is not configured.' });
  }

  const provided = extractBearerToken(context.request);
  if (!provided || !(await constantTimeBearerMatch(provided, expectedKey))) {
    return jsonResponse(
      401,
      { error: 'Unauthorized.' },
      { 'WWW-Authenticate': 'Bearer realm="codex"' },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return jsonResponse(400, { error: 'Expected a JSON object.' });
  }

  const bodyRec = rawBody as Record<string, unknown>;
  const text = typeof bodyRec.text === 'string' ? bodyRec.text.trim() : '';
  if (!text) {
    return jsonResponse(400, { error: 'Missing non-empty "text" field.' });
  }
  if (text.length > MAX_TTS_INPUT_CHARS) {
    return jsonResponse(400, {
      error: `Narration text exceeds ${MAX_TTS_INPUT_CHARS} character limit.`,
    });
  }

  const clipId =
    typeof bodyRec.clipId === 'string' && bodyRec.clipId.trim()
      ? bodyRec.clipId.trim()
      : 'clip';

  const model =
    context.env.GEMINI_TTS_MODEL?.trim() ||
    config.defaultModel ||
    DEFAULT_TTS_MODEL;
  const voiceName = context.env.GEMINI_TTS_VOICE?.trim() || config.voiceName;

  const hash = await sha256HexPrefix(
    `${model}\n${voiceName}\n${config.stylePrompt}\n${text}`,
    16,
  );
  const objectKey = `${config.gameSlug}/audio/${sanitizeClipId(clipId)}_${hash}.wav`;

  const cached = await bucket.get(objectKey);
  if (cached && cached.body !== null) {
    return new Response(cached.body as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Audio-Cache': 'HIT',
        'X-Audio-Voice': voiceName,
      },
    });
  }

  const geminiKey = context.env.GEMINI_API_KEY?.trim() ?? '';
  if (!geminiKey) {
    return jsonResponse(503, { error: 'Cloud narration is not configured.' });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent`;

  let wavBytes: Uint8Array | null = null;
  let validationFailure: string | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let geminiRes: Response;
    try {
      geminiRes = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: `${config.stylePrompt}\n\n${text}` }],
            },
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        }),
      });
    } catch {
      return jsonResponse(502, { error: 'Failed to reach Gemini TTS service.' });
    }

    if (!geminiRes.ok) {
      const outStatus = geminiRes.status === 429 ? 429 : 502;
      return jsonResponse(outStatus, {
        error:
          outStatus === 429
            ? 'Narration quota temporarily reached; falling back to device voice.'
            : `Gemini TTS service returned HTTP ${geminiRes.status}.`,
      });
    }

    let geminiPayload: unknown;
    try {
      geminiPayload = await geminiRes.json();
    } catch {
      return jsonResponse(502, { error: 'Invalid response from Gemini TTS service.' });
    }

    const audioPart = extractGeminiAudioPart(geminiPayload);
    if (!audioPart) {
      return jsonResponse(502, { error: 'Gemini TTS response did not include audio data.' });
    }

    const rawBytes = decodeBase64ToBytes(audioPart.data);
    if (isRiffWave(rawBytes)) {
      wavBytes = rawBytes;
      validationFailure = null;
      break;
    }

    const sampleRate = parseSampleRateFromMime(audioPart.mimeType);
    validationFailure = detectRunawaySilence(rawBytes, sampleRate, text.length);
    if (validationFailure) {
      continue;
    }

    wavBytes = pcmToWav(rawBytes, sampleRate);
    break;
  }

  if (!wavBytes || validationFailure) {
    return jsonResponse(502, {
      error: 'Generated narration audio failed quality validation.',
    });
  }

  if (typeof bucket.put === 'function') {
    try {
      await bucket.put(objectKey, wavBytes, {
        httpMetadata: { contentType: 'audio/wav' },
      });
    } catch {
      // Transient R2 write failures should not block returning synthesized audio.
    }
  }

  const bodyBuffer = wavBytes.buffer.slice(
    wavBytes.byteOffset,
    wavBytes.byteOffset + wavBytes.byteLength,
  ) as ArrayBuffer;

  return new Response(bodyBuffer, {
    status: 200,
    headers: {
      'Content-Type': 'audio/wav',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Audio-Cache': 'MISS',
      'X-Audio-Voice': voiceName,
    },
  });
}
