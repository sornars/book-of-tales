import { useCallback, useEffect, useRef, useState } from 'react';

declare const __APP_BUILD_ID__: string | undefined;

const CURRENT_BUILD_ID =
  typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__.trim() : '';
const IS_PROD_BUILD = Boolean(
  (import.meta as ImportMeta & { env?: { PROD?: boolean } }).env?.PROD,
);

export type PwaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'update-available'
  | 'up-to-date'
  | 'unsupported'
  | 'error';

export interface PwaUpdaterState {
  supported: boolean;
  buildId: string;
  updateAvailable: boolean;
  dismissed: boolean;
  status: PwaUpdateStatus;
  checkForUpdate: () => Promise<void>;
  applyUpdate: () => void;
  forceRefresh: () => Promise<void>;
  dismissBanner: () => void;
}

const DEFAULT_THROTTLE_MS = 60_000;
const BACKGROUND_CHECK_INTERVAL_MS = 30 * 60_000;
const INSTALL_WAIT_TIMEOUT_MS = 5_000;
const RELOAD_FALLBACK_MS = 1_500;

/**
 * Returns true when enough time has elapsed since the previous background update check.
 */
export function shouldRunBackgroundUpdateCheck(
  lastCheckedAt: number,
  now: number,
  throttleMs = DEFAULT_THROTTLE_MS,
): boolean {
  if (lastCheckedAt <= 0) {
    return true;
  }
  return now - lastCheckedAt >= throttleMs;
}

/**
 * Returns true when a Service Worker update is waiting to activate over an existing controller.
 */
export function hasWaitingUpdate(
  registration: Pick<ServiceWorkerRegistration, 'waiting'> | null | undefined,
  hasController: boolean,
): boolean {
  return Boolean(hasController && registration?.waiting);
}

/**
 * Returns true when both build IDs are non-empty and differ from each other.
 */
export function isBuildVersionNewer(
  remoteBuildId: string | null | undefined,
  currentBuildId: string | null | undefined,
): boolean {
  const remote = typeof remoteBuildId === 'string' ? remoteBuildId.trim() : '';
  const current = typeof currentBuildId === 'string' ? currentBuildId.trim() : '';
  return Boolean(remote && current && remote !== current);
}

/**
 * Fetches the non-precached version.json from the origin to detect newer deployed builds.
 */
export async function fetchRemoteBuildId(
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const res = await fetchFn(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return null;
    }
    const parsed: unknown = await res.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rawId = (parsed as Record<string, unknown>).buildId;
    if (typeof rawId !== 'string') {
      return null;
    }
    const trimmed = rawId.trim();
    return trimmed || null;
  } catch {
    return null;
  }
}

/**
 * Unregisters active Service Workers and clears Cache Storage without touching IndexedDB or localStorage.
 */
export async function resetServiceWorkerAndCaches(): Promise<void> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      typeof navigator.serviceWorker.getRegistrations === 'function'
    ) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map((reg) => reg.unregister().catch(() => false)),
      );
    }
  } catch {
    // Ignore Service Worker unregistration failures
  }

  try {
    if (
      typeof window !== 'undefined' &&
      'caches' in window &&
      window.caches &&
      typeof window.caches.keys === 'function'
    ) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key).catch(() => false)));
    }
  } catch {
    // Ignore Cache Storage deletion failures
  }
}

function waitForWorkerSettled(worker: ServiceWorker): Promise<void> {
  if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      worker.removeEventListener('statechange', onStateChange);
      window.clearTimeout(timer);
      resolve();
    };
    const onStateChange = () => {
      if (
        worker.state === 'installed' ||
        worker.state === 'activated' ||
        worker.state === 'redundant'
      ) {
        finish();
      }
    };
    const timer = window.setTimeout(finish, INSTALL_WAIT_TIMEOUT_MS);
    worker.addEventListener('statechange', onStateChange);
  });
}

/**
 * Tracks Service Worker updates for installed PWAs, checking on foreground resume and Settings requests.
 */
export function usePwaUpdater(): PwaUpdaterState {
  const supported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator;

  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [status, setStatus] = useState<PwaUpdateStatus>(
    supported ? 'idle' : 'unsupported',
  );

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const attachedRegsRef = useRef<WeakSet<ServiceWorkerRegistration>>(new WeakSet());
  const cleanupFnsRef = useRef<Array<() => void>>([]);
  const lastCheckedRef = useRef<number>(0);
  const userAppliedRef = useRef<boolean>(false);
  const reloadedRef = useRef<boolean>(false);
  const fallbackTimerRef = useRef<number | null>(null);
  const updateAvailableRef = useRef<boolean>(updateAvailable);
  updateAvailableRef.current = updateAvailable;

  const markUpdateAvailable = useCallback(() => {
    setUpdateAvailable((prev) => {
      if (!prev) {
        setDismissed(false);
      }
      return true;
    });
    setStatus('update-available');
  }, []);

  const attachRegistration = useCallback(
    (reg: ServiceWorkerRegistration) => {
      registrationRef.current = reg;

      if (hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
        markUpdateAvailable();
      }

      if (attachedRegsRef.current.has(reg)) {
        return;
      }
      attachedRegsRef.current.add(reg);

      const watchInstalling = (worker: ServiceWorker | null) => {
        if (!worker) return;
        const onStateChange = () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            markUpdateAvailable();
          }
        };
        worker.addEventListener('statechange', onStateChange);
        cleanupFnsRef.current.push(() =>
          worker.removeEventListener('statechange', onStateChange),
        );
      };

      const onUpdateFound = () => {
        watchInstalling(reg.installing);
      };

      reg.addEventListener('updatefound', onUpdateFound);
      cleanupFnsRef.current.push(() =>
        reg.removeEventListener('updatefound', onUpdateFound),
      );

      if (reg.installing) {
        watchInstalling(reg.installing);
      }
    },
    [markUpdateAvailable],
  );

  useEffect(() => {
    if (!supported) {
      return;
    }

    let cancelled = false;

    const discoverRegistration = async () => {
      try {
        const reg = IS_PROD_BUILD
          ? await navigator.serviceWorker.register('./sw.js', {
              scope: './',
              updateViaCache: 'none',
            })
          : await navigator.serviceWorker.getRegistration();
        if (!cancelled && reg) {
          attachRegistration(reg);
        }
      } catch {
        // Ignore discovery/registration errors when service worker is unavailable
      }
    };

    const checkRemoteVersion = async () => {
      if (cancelled || !CURRENT_BUILD_ID) {
        return false;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return false;
      }
      const remoteId = await fetchRemoteBuildId();
      if (!cancelled && isBuildVersionNewer(remoteId, CURRENT_BUILD_ID)) {
        markUpdateAvailable();
        return true;
      }
      return false;
    };

    const runBackgroundCheck = async () => {
      if (cancelled || updateAvailableRef.current) {
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      const reg =
        registrationRef.current ??
        (await navigator.serviceWorker.getRegistration().catch(() => undefined));
      if (cancelled) {
        return;
      }
      if (reg) {
        attachRegistration(reg);
        if (hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
          markUpdateAvailable();
          return;
        }
      }

      if (!reg && !CURRENT_BUILD_ID) {
        return;
      }

      const now = Date.now();
      if (!shouldRunBackgroundUpdateCheck(lastCheckedRef.current, now)) {
        return;
      }
      lastCheckedRef.current = now;

      const [, remoteUpdated] = await Promise.all([
        reg ? reg.update().catch(() => undefined) : Promise.resolve(),
        checkRemoteVersion(),
      ]);

      if (
        !cancelled &&
        !remoteUpdated &&
        reg &&
        hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))
      ) {
        markUpdateAvailable();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runBackgroundCheck();
      }
    };

    const onFocusOrOnline = () => {
      void runBackgroundCheck();
    };

    const onLoad = () => {
      void discoverRegistration();
    };

    const onControllerChange = () => {
      if (userAppliedRef.current && !reloadedRef.current) {
        reloadedRef.current = true;
        window.location.reload();
      }
    };

    if (document.readyState === 'complete') {
      void discoverRegistration();
    } else {
      window.addEventListener('load', onLoad);
    }
    void checkRemoteVersion();
    void navigator.serviceWorker.ready
      .then((reg) => {
        if (!cancelled) {
          attachRegistration(reg);
        }
      })
      .catch(() => undefined);

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    const intervalId = window.setInterval(() => {
      void runBackgroundCheck();
    }, BACKGROUND_CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      window.removeEventListener('load', onLoad);
      window.clearInterval(intervalId);
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      for (const cleanup of cleanupFnsRef.current) {
        cleanup();
      }
      cleanupFnsRef.current = [];
    };
  }, [attachRegistration, markUpdateAvailable, supported]);

  const checkForUpdate = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      return;
    }

    setStatus('checking');
    lastCheckedRef.current = Date.now();

    try {
      const reg =
        registrationRef.current ??
        (await navigator.serviceWorker.getRegistration().catch(() => undefined));

      if (reg) {
        attachRegistration(reg);
        if (hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
          markUpdateAvailable();
          return;
        }
      }

      const [, remoteId] = await Promise.all([
        reg
          ? reg.update().then(async () => {
              if (reg.installing) {
                await waitForWorkerSettled(reg.installing);
              }
            })
          : Promise.resolve(),
        CURRENT_BUILD_ID ? fetchRemoteBuildId() : Promise.resolve(null),
      ]);

      const remoteNewer = isBuildVersionNewer(remoteId, CURRENT_BUILD_ID);

      if (
        hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller)) ||
        remoteNewer
      ) {
        markUpdateAvailable();
      } else if (!reg && !CURRENT_BUILD_ID) {
        setStatus('unsupported');
      } else {
        setStatus('up-to-date');
      }
    } catch {
      setStatus('error');
    }
  }, [attachRegistration, markUpdateAvailable, supported]);

  const applyUpdate = useCallback(() => {
    userAppliedRef.current = true;
    const waiting = registrationRef.current?.waiting;

    if (waiting && supported) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      fallbackTimerRef.current = window.setTimeout(() => {
        if (!reloadedRef.current) {
          reloadedRef.current = true;
          void resetServiceWorkerAndCaches().finally(() => {
            window.location.reload();
          });
        }
      }, RELOAD_FALLBACK_MS);
      return;
    }

    if (typeof window !== 'undefined' && !reloadedRef.current) {
      reloadedRef.current = true;
      void resetServiceWorkerAndCaches().finally(() => {
        window.location.reload();
      });
    }
  }, [supported]);

  const forceRefresh = useCallback(async () => {
    setStatus('checking');
    await resetServiceWorkerAndCaches();
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    supported,
    buildId: CURRENT_BUILD_ID,
    updateAvailable,
    dismissed,
    status,
    checkForUpdate,
    applyUpdate,
    forceRefresh,
    dismissBanner,
  };
}
