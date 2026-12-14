import {
  validateTalesDataset,
  type CodexStorageOptions,
} from './codexStorage';
import type { TalesDataset } from '../types/tale';

export interface RemoteCodexMeta {
  gameId: string;
  sha256: string;
  entryCount: number;
  generatedAt: string;
  uploadedAt: string;
  bytes: number;
}

export type CodexSyncStatus =
  | 'idle'
  | 'checking'
  | 'syncing'
  | 'up-to-date'
  | 'update-available'
  | 'unauthorized'
  | 'unconfigured'
  | 'not-found'
  | 'error';

export type RemoteMetaResult =
  | { ok: true; meta: RemoteCodexMeta }
  | {
      ok: false;
      kind: 'unauthorized' | 'unconfigured' | 'not-found' | 'error';
      error: string;
    };

export class CodexSyncError extends Error {
  readonly kind: 'unauthorized' | 'unconfigured' | 'not-found' | 'error';

  constructor(
    kind: 'unauthorized' | 'unconfigured' | 'not-found' | 'error',
    message: string,
  ) {
    super(message);
    this.name = 'CodexSyncError';
    this.kind = kind;
  }
}

export function isRemoteCodexNewer(
  remoteMeta: RemoteCodexMeta | null | undefined,
  localSha256: string | null | undefined,
): boolean {
  if (!remoteMeta?.sha256) {
    return false;
  }
  return remoteMeta.sha256 !== (localSha256 || '');
}

export function shouldRunCodexMetaCheck(
  lastCheckedAt: number,
  now: number,
  throttleMs = 120_000,
): boolean {
  if (lastCheckedAt <= 0) {
    return true;
  }
  return now - lastCheckedAt >= throttleMs;
}

function isValidRemoteMeta(raw: unknown): raw is RemoteCodexMeta {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false;
  }
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.sha256 === 'string' &&
    obj.sha256.trim().length > 0 &&
    typeof obj.entryCount === 'number' &&
    Number.isFinite(obj.entryCount)
  );
}

function classifyHttpFailure(status: number): {
  kind: 'unauthorized' | 'unconfigured' | 'not-found' | 'error';
  error: string;
} {
  if (status === 401) {
    return {
      kind: 'unauthorized',
      error: 'Invalid sync passphrase.',
    };
  }
  if (status === 404) {
    return {
      kind: 'not-found',
      error: 'No codex has been uploaded for this game yet.',
    };
  }
  if (status === 503) {
    return {
      kind: 'unconfigured',
      error: 'Domain sync is not configured on this server yet.',
    };
  }
  return {
    kind: 'error',
    error: `Server returned HTTP ${status}.`,
  };
}

export async function fetchRemoteCodexMeta(
  syncKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<RemoteMetaResult> {
  const trimmedKey = syncKey.trim();
  if (!trimmedKey) {
    return {
      ok: false,
      kind: 'unauthorized',
      error: 'Enter your domain sync passphrase.',
    };
  }

  try {
    const res = await fetchFn('/api/codex/meta', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return { ok: false, ...classifyHttpFailure(res.status) };
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        kind: 'unconfigured',
        error: 'Domain sync API is unavailable on this host.',
      };
    }

    const parsed: unknown = await res.json();
    if (!isValidRemoteMeta(parsed)) {
      return {
        ok: false,
        kind: 'error',
        error: 'Invalid codex metadata response from server.',
      };
    }

    return { ok: true, meta: parsed };
  } catch (err) {
    return {
      ok: false,
      kind: 'error',
      error:
        err instanceof Error
          ? err.message
          : 'Could not reach server to check codex updates.',
    };
  }
}

export async function fetchRemoteCodexDataset(
  syncKey: string,
  storageOptions: CodexStorageOptions,
  fetchFn: typeof fetch = fetch,
): Promise<{ dataset: TalesDataset; meta: RemoteCodexMeta }> {
  const metaRes = await fetchRemoteCodexMeta(syncKey, fetchFn);
  if (!metaRes.ok) {
    throw new CodexSyncError(metaRes.kind, metaRes.error);
  }

  const trimmedKey = syncKey.trim();
  let res: Response;
  try {
    res = await fetchFn('/api/codex', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
      },
      cache: 'no-store',
    });
  } catch (err) {
    throw new CodexSyncError(
      'error',
      err instanceof Error ? err.message : 'Network error downloading codex.',
    );
  }

  if (!res.ok) {
    const failure = classifyHttpFailure(res.status);
    throw new CodexSyncError(failure.kind, failure.error);
  }

  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new CodexSyncError(
      'unconfigured',
      'Domain sync API is unavailable on this host.',
    );
  }

  const rawDataset: unknown = await res.json();
  const dataset = validateTalesDataset(rawDataset, storageOptions);
  return { dataset, meta: metaRes.meta };
}
