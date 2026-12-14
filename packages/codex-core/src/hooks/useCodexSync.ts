import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { saveImportedCodex, type CodexStorageOptions } from '../lib/codexStorage';
import {
  CodexSyncError,
  fetchRemoteCodexDataset,
  fetchRemoteCodexMeta,
  isRemoteCodexNewer,
  shouldRunCodexMetaCheck,
  type CodexSyncStatus,
  type RemoteCodexMeta,
} from '../lib/codexSync';
import type { TalesDataset } from '../types/tale';

export interface UseCodexSyncOptions extends CodexStorageOptions {
  storagePrefix: string;
  onSynced: (dataset: TalesDataset) => void;
}

export interface CodexSyncState {
  syncKey: string;
  localSha256: string;
  remoteMeta: RemoteCodexMeta | null;
  updateAvailable: boolean;
  dismissed: boolean;
  status: CodexSyncStatus;
  errorMessage: string | null;
  checkForCodexUpdate: () => Promise<void>;
  syncNow: (overrideKey?: string) => Promise<boolean>;
  disconnectSync: () => void;
  clearLocalSha256: () => void;
  dismissBanner: () => void;
}

const META_CHECK_THROTTLE_MS = 120_000;

/**
 * Checks the site's private /api/codex/meta endpoint when connected and exposes manual/banner sync.
 */
export function useCodexSync({
  storagePrefix,
  dbName,
  defaultTitle,
  expectedGameId,
  allowMissingGameId,
  onSynced,
}: UseCodexSyncOptions): CodexSyncState {
  const [syncKey, setSyncKey] = useLocalStorage<string>(
    `${storagePrefix}codex-sync-key`,
    '',
  );
  const [localSha256, setLocalSha256] = useLocalStorage<string>(
    `${storagePrefix}codex-sync-sha256`,
    '',
  );

  const [remoteMeta, setRemoteMeta] = useState<RemoteCodexMeta | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [status, setStatus] = useState<CodexSyncStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lastCheckedRef = useRef<number>(0);
  const statusRef = useRef<CodexSyncStatus>(status);
  statusRef.current = status;

  const checkMeta = useCallback(
    async (keyToUse: string, isBackground: boolean) => {
      const trimmed = keyToUse.trim();
      if (!trimmed) {
        setRemoteMeta(null);
        setUpdateAvailable(false);
        setStatus('idle');
        setErrorMessage(null);
        return;
      }

      if (!isBackground) {
        setStatus('checking');
        setErrorMessage(null);
      }
      lastCheckedRef.current = Date.now();

      const res = await fetchRemoteCodexMeta(trimmed);
      if (!res.ok) {
        if (!isBackground || res.kind === 'unauthorized') {
          setStatus(res.kind);
          setErrorMessage(res.error);
        }
        return;
      }

      setRemoteMeta(res.meta);
      setErrorMessage(null);
      if (isRemoteCodexNewer(res.meta, localSha256)) {
        setUpdateAvailable((prev) => {
          if (!prev) {
            setDismissed(false);
          }
          return true;
        });
        setStatus('update-available');
      } else {
        setUpdateAvailable(false);
        setStatus('up-to-date');
      }
    },
    [localSha256],
  );

  useEffect(() => {
    const trimmed = syncKey.trim();
    if (!trimmed) {
      setRemoteMeta(null);
      setUpdateAvailable(false);
      setDismissed(false);
      setStatus('idle');
      setErrorMessage(null);
      return;
    }

    let cancelled = false;

    const maybeBackgroundCheck = () => {
      if (cancelled) return;
      if (statusRef.current === 'syncing' || statusRef.current === 'checking') {
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      const now = Date.now();
      if (!shouldRunCodexMetaCheck(lastCheckedRef.current, now, META_CHECK_THROTTLE_MS)) {
        return;
      }
      void checkMeta(trimmed, true);
    };

    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      void checkMeta(trimmed, true);
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        maybeBackgroundCheck();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', maybeBackgroundCheck);
    window.addEventListener('online', maybeBackgroundCheck);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', maybeBackgroundCheck);
      window.removeEventListener('online', maybeBackgroundCheck);
    };
  }, [checkMeta, syncKey]);

  const checkForCodexUpdate = useCallback(async () => {
    await checkMeta(syncKey, false);
  }, [checkMeta, syncKey]);

  const syncNow = useCallback(
    async (overrideKey?: string): Promise<boolean> => {
      const effectiveKey = (overrideKey ?? syncKey).trim();
      if (!effectiveKey) {
        setStatus('unauthorized');
        setErrorMessage('Enter your domain sync passphrase.');
        return false;
      }

      setStatus('syncing');
      setErrorMessage(null);

      try {
        const storageOptions: CodexStorageOptions = {
          dbName,
          defaultTitle,
          expectedGameId,
          allowMissingGameId,
        };
        const { dataset, meta } = await fetchRemoteCodexDataset(
          effectiveKey,
          storageOptions,
        );
        await saveImportedCodex(dataset, storageOptions);

        if (overrideKey !== undefined) {
          setSyncKey(effectiveKey);
        }
        setLocalSha256(meta.sha256);
        setRemoteMeta(meta);
        setUpdateAvailable(false);
        setDismissed(false);
        setStatus('up-to-date');
        lastCheckedRef.current = Date.now();
        onSynced(dataset);
        return true;
      } catch (err) {
        if (err instanceof CodexSyncError) {
          setStatus(err.kind);
          setErrorMessage(err.message);
        } else {
          setStatus('error');
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to sync codex from domain.',
          );
        }
        return false;
      }
    },
    [
      allowMissingGameId,
      dbName,
      defaultTitle,
      expectedGameId,
      onSynced,
      setLocalSha256,
      setSyncKey,
      syncKey,
    ],
  );

  const disconnectSync = useCallback(() => {
    setSyncKey('');
    setLocalSha256('');
    setRemoteMeta(null);
    setUpdateAvailable(false);
    setDismissed(false);
    setStatus('idle');
    setErrorMessage(null);
  }, [setLocalSha256, setSyncKey]);

  const clearLocalSha256 = useCallback(() => {
    setLocalSha256('');
  }, [setLocalSha256]);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    syncKey,
    localSha256,
    remoteMeta,
    updateAvailable,
    dismissed,
    status,
    errorMessage,
    checkForCodexUpdate,
    syncNow,
    disconnectSync,
    clearLocalSha256,
    dismissBanner,
  };
}
