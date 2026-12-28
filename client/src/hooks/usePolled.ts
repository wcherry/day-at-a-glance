import { useCallback, useEffect, useRef, useState } from 'react';

const FRESH_MILLIS = 10 * 60_000, LOOK_MILLIS = 60_000, GIVE_UP_MILLIS = 30_000;

/** The time, told on the minute. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => { setNow(new Date()); timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20); };
    tick();
    const seen = () => { if (!document.hidden) { clearTimeout(timer); tick(); } };
    document.addEventListener('visibilitychange', seen);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', seen); };
  }, []);
  return now;
}

export interface Loaded<T> { data: T | null; failed: boolean; /** Why, while it is failing. */ error: unknown; set: (change: (data: T) => T) => void; reload: () => void }

/**
 * Loaded now, every ten minutes, when the TV comes back to the app, and when `key` changes. A failure
 * leaves what was there and is tried again in a minute.
 */
export function usePolled<T>(load: (() => Promise<T>) | null, key: string): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const loader = useRef(load);
  loader.current = load;
  const latest = useRef(0), good = useRef(0);

  const reload = useCallback(() => {
    if (!loader.current) return;
    // Only the newest answer counts, and one that never comes counts as a failure.
    const mine = ++latest.current;
    const late = setTimeout(() => { if (mine === latest.current) { latest.current++; setFailure({ error: new Error('No answer') }); } }, GIVE_UP_MILLIS);
    loader.current().then(
      (value) => { if (mine === latest.current) { good.current = Date.now(); setData(value); setFailure(null); } },
      (e) => { console.error('load', e); if (mine === latest.current) setFailure({ error: e }); },
    ).finally(() => clearTimeout(late));
  }, []);

  useEffect(() => {
    reload();
    const look = () => { if (!document.hidden && Date.now() - good.current >= FRESH_MILLIS) reload(); };
    const timer = setInterval(look, LOOK_MILLIS);
    document.addEventListener('visibilitychange', look);
    return () => { latest.current++; clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, [key, reload]);

  /** Changes what is shown, and lets no answer already on its way undo it. */
  const set = useCallback((change: (data: T) => T) => { latest.current++; setData((d) => (d === null ? d : change(d))); }, []);
  return { data, failed: failure !== null, error: failure?.error, set, reload };
}
