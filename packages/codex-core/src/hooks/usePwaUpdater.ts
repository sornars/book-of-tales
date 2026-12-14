import { useCallback, useEffect, useRef, useState } from 'react';

export type PwaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'update-available'
  | 'up-to-date'
  | 'unsupported'
  | 'error';

export interface PwaUpdaterState {
  supported: boolean;
  updateAvailable: boolean;
  dismissed: boolean;
  status: PwaUpdateStatus;
  checkForUpdate: () => Promise<void>;
  applyUpdate: () => void;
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
        const reg = await navigator.serviceWorker.getRegistration();
        if (!cancelled && reg) {
          attachRegistration(reg);
        }
      } catch {
        // Ignore discovery errors when service worker is unavailable
      }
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
      if (cancelled || !reg) {
        return;
      }
      attachRegistration(reg);

      if (hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
        markUpdateAvailable();
        return;
      }

      const now = Date.now();
      if (!shouldRunBackgroundUpdateCheck(lastCheckedRef.current, now)) {
        return;
      }
      lastCheckedRef.current = now;

      try {
        await reg.update();
        if (!cancelled && hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
          markUpdateAvailable();
        }
      } catch {
        // Ignore transient offline/network update failures in background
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

    void discoverRegistration();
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
    window.addEventListener('load', onLoad);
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
      if (!reg) {
        setStatus('unsupported');
        return;
      }

      attachRegistration(reg);
      if (hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
        markUpdateAvailable();
        return;
      }

      await reg.update();

      if (reg.installing) {
        await waitForWorkerSettled(reg.installing);
      }

      if (hasWaitingUpdate(reg, Boolean(navigator.serviceWorker.controller))) {
        markUpdateAvailable();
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
          window.location.reload();
        }
      }, RELOAD_FALLBACK_MS);
      return;
    }

    if (typeof window !== 'undefined' && !reloadedRef.current) {
      reloadedRef.current = true;
      window.location.reload();
    }
  }, [supported]);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    supported,
    updateAvailable,
    dismissed,
    status,
    checkForUpdate,
    applyUpdate,
    dismissBanner,
  };
}
