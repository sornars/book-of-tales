import { describe, expect, it, vi } from 'vitest';
import {
  handleAudioRequest,
  parseSampleRateFromMime,
  pcmToWav,
  sanitizeClipId,
  type AudioFunctionEnv,
  type AudioHandlerConfig,
} from './audioHandler';

const TEST_CONFIG: AudioHandlerConfig = {
  gameSlug: 'futureking',
  voiceName: 'Charon',
  stylePrompt: 'Read aloud:',
};

function makeRequest(
  method: string,
  body?: unknown,
  authHeader?: string,
): Request {
  return new Request('https://example.com/api/audio', {
    method,
    headers: {
      ...(authHeader ? { Authorization: authHeader } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe('audioHandler helpers', () => {
  it('sanitizes clip IDs into safe R2 key segments', () => {
    expect(sanitizeClipId('entry:1006')).toBe('entry-1006');
    expect(sanitizeClipId('outcome:174:choice-1')).toBe('outcome-174-choice-1');
    expect(sanitizeClipId('///...')).toBe('clip');
  });

  it('parses sample rate from MIME type with sane bounds', () => {
    expect(parseSampleRateFromMime('audio/L16;codec=pcm;rate=24000')).toBe(24000);
    expect(parseSampleRateFromMime('audio/L16;rate=48000')).toBe(48000);
    expect(parseSampleRateFromMime('audio/L16;rate=1000')).toBe(8000);
    expect(parseSampleRateFromMime(undefined)).toBe(24000);
  });

  it('wraps PCM bytes in a valid 44-byte RIFF WAVE header', () => {
    const pcm = new Uint8Array([1, 2, 3, 4]);
    const wav = pcmToWav(pcm, 24000);
    expect(wav.byteLength).toBe(48);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE');
    expect(Array.from(wav.slice(44))).toEqual([1, 2, 3, 4]);
  });
});

describe('handleAudioRequest', () => {
  it('enforces POST method, configuration, auth, and input validation', async () => {
    const baseEnv: AudioFunctionEnv = {
      CODEX_SYNC_KEY: 'secret-key',
      CODEX_BUCKET: { get: vi.fn().mockResolvedValue(null) },
    };

    const methodRes = await handleAudioRequest(
      { request: makeRequest('GET'), env: baseEnv },
      TEST_CONFIG,
    );
    expect(methodRes.status).toBe(405);

    const cfgRes = await handleAudioRequest(
      { request: makeRequest('POST', { text: 'hello' }), env: {} },
      TEST_CONFIG,
    );
    expect(cfgRes.status).toBe(503);

    const authRes = await handleAudioRequest(
      { request: makeRequest('POST', { text: 'hello' }, 'Bearer wrong'), env: baseEnv },
      TEST_CONFIG,
    );
    expect(authRes.status).toBe(401);

    const emptyRes = await handleAudioRequest(
      { request: makeRequest('POST', { text: '   ' }, 'Bearer secret-key'), env: baseEnv },
      TEST_CONFIG,
    );
    expect(emptyRes.status).toBe(400);

    const oversizedRes = await handleAudioRequest(
      {
        request: makeRequest('POST', { text: 'a'.repeat(8001) }, 'Bearer secret-key'),
        env: baseEnv,
      },
      TEST_CONFIG,
    );
    expect(oversizedRes.status).toBe(400);
  });

  it('returns cached WAV bytes from R2 without calling Gemini on cache HIT', async () => {
    const cachedWav = pcmToWav(new Uint8Array([9, 8, 7, 6]), 24000);
    const getMock = vi.fn().mockResolvedValue({
      body: cachedWav.buffer.slice(0),
      httpEtag: '"wav-1"',
    });
    const fetchMock = vi.fn();

    const res = await handleAudioRequest(
      {
        request: makeRequest(
          'POST',
          { clipId: 'entry:1006', text: 'You enter a quiet hall.' },
          'Bearer secret-key',
        ),
        env: {
          CODEX_SYNC_KEY: 'secret-key',
          CODEX_BUCKET: { get: getMock },
        },
      },
      TEST_CONFIG,
      fetchMock as unknown as typeof fetch,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('audio/wav');
    expect(res.headers.get('X-Audio-Cache')).toBe('HIT');
    expect(res.headers.get('X-Audio-Voice')).toBe('Charon');
    expect(fetchMock).not.toHaveBeenCalled();
    const outBytes = new Uint8Array(await res.arrayBuffer());
    expect(outBytes).toEqual(cachedWav);
  });

  it('returns 503 on cache miss when GEMINI_API_KEY is missing', async () => {
    const res = await handleAudioRequest(
      {
        request: makeRequest(
          'POST',
          { clipId: 'entry:1006', text: 'You enter a quiet hall.' },
          'Bearer secret-key',
        ),
        env: {
          CODEX_SYNC_KEY: 'secret-key',
          CODEX_BUCKET: { get: vi.fn().mockResolvedValue(null) },
        },
      },
      TEST_CONFIG,
    );
    expect(res.status).toBe(503);
  });

  it('synthesizes via Gemini v1beta on cache miss, wraps PCM to WAV, stores in R2, and returns 200 MISS', async () => {
    const pcmBytes = new Uint8Array([10, 20, 30, 40, 50, 60]);
    const base64Pcm = btoa(String.fromCharCode(...pcmBytes));
    const putMock = vi.fn().mockResolvedValue(undefined);
    const getMock = vi.fn().mockResolvedValue(null);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  inlineData: {
                    mimeType: 'audio/L16;codec=pcm;rate=24000',
                    data: base64Pcm,
                  },
                },
              ],
            },
          },
        ],
      }),
    });

    const res = await handleAudioRequest(
      {
        request: makeRequest(
          'POST',
          { clipId: 'entry:1006', text: 'You enter a quiet hall.' },
          'Bearer secret-key',
        ),
        env: {
          CODEX_SYNC_KEY: 'secret-key',
          GEMINI_API_KEY: 'gemini-secret',
          CODEX_BUCKET: { get: getMock, put: putMock },
        },
      },
      TEST_CONFIG,
      fetchMock as unknown as typeof fetch,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('audio/wav');
    expect(res.headers.get('X-Audio-Cache')).toBe('MISS');
    expect(res.headers.get('X-Audio-Voice')).toBe('Charon');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/v1beta/models/gemini-2.5-flash-preview-tts:generateContent');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('gemini-secret');
    const sentBody = JSON.parse(init.body as string);
    expect(sentBody.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe(
      'Charon',
    );

    expect(putMock).toHaveBeenCalledTimes(1);
    const [storedKey, storedVal, putOpts] = putMock.mock.calls[0] as [
      string,
      Uint8Array,
      { httpMetadata?: { contentType?: string } },
    ];
    expect(storedKey).toMatch(/^futureking\/audio\/entry-1006_[0-9a-f]{16}\.wav$/);
    expect(putOpts.httpMetadata?.contentType).toBe('audio/wav');
    expect(String.fromCharCode(...storedVal.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...storedVal.slice(8, 12))).toBe('WAVE');

    const resBytes = new Uint8Array(await res.arrayBuffer());
    expect(resBytes).toEqual(storedVal);
  });
});
