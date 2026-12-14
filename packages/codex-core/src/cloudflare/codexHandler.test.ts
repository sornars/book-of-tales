import { describe, expect, it } from 'vitest';
import {
  handleCodexRequest,
  type CodexR2Bucket,
  type CodexR2ObjectBody,
} from './codexHandler';

function createMockBucket(objects: Record<string, { body: string; etag?: string }>): CodexR2Bucket {
  return {
    async get(key: string): Promise<CodexR2ObjectBody | null> {
      const entry = objects[key];
      if (!entry) return null;
      const encoded = new TextEncoder().encode(entry.body);
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoded);
          controller.close();
        },
      });
      return {
        body: stream,
        httpEtag: entry.etag,
        size: encoded.byteLength,
      };
    },
  };
}

describe('handleCodexRequest', () => {
  const syncKey = 'test-secret-passphrase';
  const mockBucket = createMockBucket({
    'scheherazade/meta.json': {
      body: JSON.stringify({ gameId: 'arabian', sha256: 'abc123', entryCount: 1 }),
      etag: '"meta-etag"',
    },
    'scheherazade/tales.json': {
      body: JSON.stringify({
        meta: { gameId: 'arabian', title: 'Test Codex', source: 'extracted', entryCount: 1 },
        entries: {
          '174': { id: '174', page: 1, paragraphs: ['Sample paragraph.'], choices: [], outcomes: [] },
        },
      }),
      etag: '"tales-etag"',
    },
  });

  it('rejects non-GET requests with 405', async () => {
    const res = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex', { method: 'POST' }),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: syncKey },
      },
      'scheherazade',
      'tales',
    );
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('GET');
  });

  it('returns 503 when R2 binding or sync key is missing', async () => {
    const noKey = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex/meta'),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: '   ' },
      },
      'scheherazade',
      'meta',
    );
    expect(noKey.status).toBe(503);

    const noBucket = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex/meta'),
        env: { CODEX_SYNC_KEY: syncKey },
      },
      'scheherazade',
      'meta',
    );
    expect(noBucket.status).toBe(503);
  });

  it('returns 401 when bearer authorization is missing or incorrect', async () => {
    const missing = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex/meta'),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: syncKey },
      },
      'scheherazade',
      'meta',
    );
    expect(missing.status).toBe(401);
    expect(missing.headers.get('WWW-Authenticate')).toContain('Bearer');

    const wrong = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex/meta', {
          headers: { Authorization: 'Bearer wrong-key' },
        }),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: syncKey },
      },
      'scheherazade',
      'meta',
    );
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('returns 404 when the requested R2 object does not exist', async () => {
    const res = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex', {
          headers: { Authorization: `bearer ${syncKey}` },
        }),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: syncKey },
      },
      'futureking',
      'tales',
    );
    expect(res.status).toBe(404);
  });

  it('streams meta and tales with private no-store headers on valid auth', async () => {
    const metaRes = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex/meta', {
          headers: { Authorization: `Bearer ${syncKey}` },
        }),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: syncKey },
      },
      'scheherazade',
      'meta',
    );
    expect(metaRes.status).toBe(200);
    expect(metaRes.headers.get('Cache-Control')).toBe('private, no-store');
    expect(metaRes.headers.get('Content-Type')).toContain('application/json');
    expect(metaRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(metaRes.headers.get('ETag')).toBe('"meta-etag"');
    expect(await metaRes.json()).toEqual({ gameId: 'arabian', sha256: 'abc123', entryCount: 1 });

    const talesRes = await handleCodexRequest(
      {
        request: new Request('https://example.com/api/codex', {
          headers: { Authorization: `Bearer ${syncKey}` },
        }),
        env: { CODEX_BUCKET: mockBucket, CODEX_SYNC_KEY: syncKey },
      },
      'scheherazade',
      'tales',
    );
    expect(talesRes.status).toBe(200);
    expect(talesRes.headers.get('Cache-Control')).toBe('private, no-store');
    expect(talesRes.headers.get('ETag')).toBe('"tales-etag"');
    const payload = (await talesRes.json()) as { meta: { entryCount: number } };
    expect(payload.meta.entryCount).toBe(1);
  });
});
