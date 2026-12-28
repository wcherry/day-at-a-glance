import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSettings, saveSettings } from '../api';
import type { SyncedSettings } from '../types';

const LOOK_INTERVAL = 60_000;

export interface Synced {
  /** Null until they have been loaded once. */
  settings: SyncedSettings | null;
  /** Loaded, or the first try failed: no longer worth waiting for. */
  ready: boolean;
  error: string;
  change: (part: Partial<SyncedSettings>) => void;
  /** For after the server has changed them itself. */
  reload: () => void;
}

/** The settings a user shares between browsers and TVs. Looked at each minute, for changes made elsewhere. */
export function useSettings(signedIn = true): Synced {
  const [settings, setSettings] = useState<SyncedSettings | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  // An answer asked for before a change was made must not undo it.
  const version = useRef(0), saving = useRef(0), queue = useRef<Promise<void>>(Promise.resolve());

  const load = useCallback(() => {
    if (saving.current) return;
    const mine = version.current;
    fetchSettings().then(
      (loaded) => { if (mine === version.current) { setSettings(loaded); setReady(true); } },
      (e) => { console.error('Failed to load settings', e); if (mine === version.current) setReady(true); },
    );
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    load();
    const look = () => { if (!document.hidden) load(); };
    const timer = setInterval(look, LOOK_INTERVAL);
    document.addEventListener('visibilitychange', look);
    return () => {
      version.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      setSettings(null);
      setReady(false);
      setError('');
    };
  }, [signedIn, load]);

  const change = useCallback((part: Partial<SyncedSettings>) => {
    version.current++;
    saving.current++;
    setError('');
    setSettings((s) => s && { ...s, ...part });
    // One at a time, so the last choice made is the last one saved.
    queue.current = queue.current
      .then(() => saveSettings(part))
      .then(() => {}, (e) => { console.error('Failed to save settings', e); setError('Couldn’t save that. Try again in a moment.'); })
      // What was saved, or on a failure what still is.
      .finally(() => { if (!--saving.current) load(); });
  }, [load]);

  return { settings, ready, error, change, reload: load };
}
