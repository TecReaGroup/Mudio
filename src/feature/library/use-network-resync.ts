import { useEffect } from 'react';
import { mudio } from '../../shared/api/mudio';
import { describeError, log } from '../../shared/lib/logger';

// Chromium fires these on network changes, e.g. switching Wi-Fi; Electron's main process has no such event.
const NETWORK_EVENT_NAMES = ['online', 'offline'] as const;

/** Re-syncs the library with disk on every network change: a share may have gone away or come back with it. */
export function useNetworkResync(): void {
  useEffect(() => {
    const resync = (event: Event) => {
      log('info', 'Library', `Network went ${event.type}, syncing library with disk`);
      mudio.library.sync()
        .catch(error => log('error', 'Library', `Sync after network change failed: ${describeError(error)}`));
    };
    for (const eventName of NETWORK_EVENT_NAMES) window.addEventListener(eventName, resync);
    return () => {
      for (const eventName of NETWORK_EVENT_NAMES) window.removeEventListener(eventName, resync);
    };
  }, []);
}
