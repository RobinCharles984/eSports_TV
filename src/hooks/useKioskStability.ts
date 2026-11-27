import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock extends Navigator {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export function useKioskStability() {
  useEffect(() => {
    let sentinel: WakeLockSentinelLike | null = null;
    const nav = navigator as NavigatorWithWakeLock;

    async function requestWakeLock() {
      if (!nav.wakeLock || document.visibilityState !== 'visible') return;
      try {
        sentinel = await nav.wakeLock.request('screen');
      } catch {
        // Ignora se o navegador ou política do SO não permitir Wake Lock
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    }

    void requestWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Recarga preventiva diária às 04:00 para zerar cache de memória do navegador
    const now = new Date();
    const nextReload = new Date(now);
    nextReload.setHours(4, 0, 0, 0);
    if (nextReload.getTime() <= now.getTime()) {
      nextReload.setDate(nextReload.getDate() + 1);
    }

    const reloadTimer = window.setTimeout(() => {
      window.location.reload();
    }, nextReload.getTime() - now.getTime());

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearTimeout(reloadTimer);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, []);
}