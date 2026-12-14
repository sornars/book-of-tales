import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchRemoteBuildId,
  hasWaitingUpdate,
  isBuildVersionNewer,
  resetServiceWorkerAndCaches,
  shouldRunBackgroundUpdateCheck,
} from './usePwaUpdater';

describe('usePwaUpdater helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throttles background update checks by throttle window', () => {
    expect(shouldRunBackgroundUpdateCheck(0, 1_000)).toBe(true);
    expect(shouldRunBackgroundUpdateCheck(10_000, 40_000, 60_000)).toBe(false);
    expect(shouldRunBackgroundUpdateCheck(10_000, 70_000, 60_000)).toBe(true);
    expect(shouldRunBackgroundUpdateCheck(10_000, 90_000, 60_000)).toBe(true);
  });

  it('detects waiting updates only when both controller and waiting worker exist', () => {
    const fakeWorker = {} as ServiceWorker;
    expect(hasWaitingUpdate({ waiting: fakeWorker }, true)).toBe(true);
    expect(hasWaitingUpdate({ waiting: fakeWorker }, false)).toBe(false);
    expect(hasWaitingUpdate({ waiting: null }, true)).toBe(false);
    expect(hasWaitingUpdate(null, true)).toBe(false);
    expect(hasWaitingUpdate(undefined, true)).toBe(false);
  });

  it('compares build IDs only when both are non-empty', () => {
    expect(isBuildVersionNewer('abc123', 'abc123')).toBe(false);
    expect(isBuildVersionNewer(' def456 ', 'abc123')).toBe(true);
    expect(isBuildVersionNewer('', 'abc123')).toBe(false);
    expect(isBuildVersionNewer('def456', '')).toBe(false);
    expect(isBuildVersionNewer(null, 'abc123')).toBe(false);
    expect(isBuildVersionNewer('def456', undefined)).toBe(false);
  });

  it('fetches remote buildId from version.json safely', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ buildId: '  08bc554-20261214  ' }),
    } as unknown as Response);
    await expect(fetchRemoteBuildId(okFetch)).resolves.toBe('08bc554-20261214');

    const htmlFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'text/html' }),
      json: async () => ({ buildId: 'ignored' }),
    } as unknown as Response);
    await expect(fetchRemoteBuildId(htmlFetch)).resolves.toBeNull();

    const notFoundFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      headers: new Headers({ 'content-type': 'application/json' }),
    } as unknown as Response);
    await expect(fetchRemoteBuildId(notFoundFetch)).resolves.toBeNull();

    const errorFetch = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(fetchRemoteBuildId(errorFetch)).resolves.toBeNull();
  });

  it('unregisters service workers and clears Cache Storage without touching IndexedDB', async () => {
    const unregisterA = vi.fn().mockResolvedValue(true);
    const unregisterB = vi.fn().mockResolvedValue(true);
    const deleteCache = vi.fn().mockResolvedValue(true);

    vi.stubGlobal('navigator', {
      serviceWorker: {
        getRegistrations: vi
          .fn()
          .mockResolvedValue([
            { unregister: unregisterA },
            { unregister: unregisterB },
          ]),
      },
    });
    vi.stubGlobal('window', {
      caches: {
        keys: vi.fn().mockResolvedValue(['workbox-precache-v2', 'runtime-v1']),
        delete: deleteCache,
      },
    });

    await resetServiceWorkerAndCaches();

    expect(unregisterA).toHaveBeenCalledTimes(1);
    expect(unregisterB).toHaveBeenCalledTimes(1);
    expect(deleteCache).toHaveBeenCalledWith('workbox-precache-v2');
    expect(deleteCache).toHaveBeenCalledWith('runtime-v1');
  });
});
