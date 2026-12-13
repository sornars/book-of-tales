import { useEffect, useState } from 'react';

function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

/**
 * Opt-in Screen Wake Lock to prevent mobile devices from sleeping while reading aloud.
 */
export function useWakeLock(enabled: boolean): {
  supported: boolean;
  active: boolean;
} {
  const supported = isWakeLockSupported();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!supported || !enabled) {
      setActive(false);
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;

    const handleSentinelRelease = () => {
      if (!cancelled) {
        setActive(false);
      }
    };

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        const nextSentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void nextSentinel.release();
          return;
        }
        sentinel = nextSentinel;
        sentinel.addEventListener('release', handleSentinelRelease);
        setActive(true);
      } catch {
        if (!cancelled) {
          setActive(false);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel && !sentinel.released) {
        sentinel.removeEventListener('release', handleSentinelRelease);
        void sentinel.release().catch(() => {});
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return { supported, active };
}
