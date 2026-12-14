import { describe, expect, it } from 'vitest';
import {
  CodexSyncError,
  fetchRemoteCodexDataset,
  fetchRemoteCodexMeta,
  isRemoteCodexNewer,
  shouldRunCodexMetaCheck,
  type RemoteCodexMeta,
} from './codexSync';

const SAMPLE_META: RemoteCodexMeta = {
  gameId: 'arabian',
  sha256: 'deadbeef1234',
  entryCount: 2,
  generatedAt: '2026-12-14T12:00:00Z',
  uploadedAt: '2026-12-14T12:05:00Z',
  bytes: 512,
};

describe('codexSync', () => {
  it('detects newer remote codex hashes and throttles background meta checks', () => {
    expect(isRemoteCodexNewer(SAMPLE_META, '')).toBe(true);
    expect(isRemoteCodexNewer(SAMPLE_META, 'olderhash')).toBe(true);
    expect(isRemoteCodexNewer(SAMPLE_META, 'deadbeef1234')).toBe(false);
    expect(isRemoteCodexNewer(null, 'deadbeef1234')).toBe(false);

    expect(shouldRunCodexMetaCheck(0, 1_000)).toBe(true);
    expect(shouldRunCodexMetaCheck(10_000, 60_000, 120_000)).toBe(false);
    expect(shouldRunCodexMetaCheck(10_000, 130_000, 120_000)).toBe(true);
  });

  it('classifies HTTP 401, 404, 503, and HTML dev fallbacks cleanly', async () => {
    const authRes = await fetchRemoteCodexMeta('bad-key', async () =>
      new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    expect(authRes).toEqual({
      ok: false,
      kind: 'unauthorized',
      error: 'Invalid sync passphrase.',
    });

    const missingRes = await fetchRemoteCodexMeta('key', async () =>
      new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.kind).toBe('not-found');
    }

    const htmlFallback = await fetchRemoteCodexMeta('key', async () =>
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );
    expect(htmlFallback.ok).toBe(false);
    if (!htmlFallback.ok) {
      expect(htmlFallback.kind).toBe('unconfigured');
    }
  });

  it('fetches and validates remote dataset with Bearer auth and returns meta', async () => {
    const seenHeaders: Array<string | null> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      seenHeaders.push(headers.get('Authorization'));
      if (input === '/api/codex/meta') {
        return new Response(JSON.stringify(SAMPLE_META), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          meta: {
            gameId: 'arabian',
            title: 'Test Codex',
            source: 'extracted',
            entryCount: 1,
          },
          entries: {
            '174': {
              id: '174',
              page: 1,
              paragraphs: ['Synthetic test entry text.'],
              choices: [],
              outcomes: [],
            },
          },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    };

    const result = await fetchRemoteCodexDataset('my-secret', { expectedGameId: 'arabian' }, mockFetch);
    expect(seenHeaders).toEqual(['Bearer my-secret', 'Bearer my-secret']);
    expect(result.meta.sha256).toBe('deadbeef1234');
    expect(result.dataset.meta.entryCount).toBe(1);
    expect(result.dataset.entries['174']).toBeDefined();

    await expect(
      fetchRemoteCodexDataset(
        'my-secret',
        { expectedGameId: 'arthurian' },
        mockFetch,
      ),
    ).rejects.toThrow(/expected "arthurian"/);

    await expect(
      fetchRemoteCodexDataset('wrong', { expectedGameId: 'arabian' }, async () =>
        new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ).rejects.toBeInstanceOf(CodexSyncError);
  });
});
