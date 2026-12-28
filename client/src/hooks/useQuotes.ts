import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchQuotes } from '../api';
import { turned, type Side } from '../quotes';
import type { Quote, SyncedSettings } from '../types';

const REFRESH_INTERVAL = 10 * 60_000;
const RETRY_INTERVAL = 60_000;

/** The side to show now, turned every so often and by `flip`. A quote stays as it is until it is turned away. */
export function useQuotes(settings: SyncedSettings | null) {
  const quotes = settings?.quotes, on = !!quotes?.on && quotes.sources.length > 0;
  const every = quotes?.every ?? 0;
  const key = on ? JSON.stringify([quotes.sources, quotes.sources.includes('mine') && settings?.myQuotes]) : '';
  const [batch, setBatch] = useState<Quote[]>([]);
  const [side, setSide] = useState<Side>({ quote: null, next: 0 });
  const latest = useRef(batch);
  latest.current = batch;

  useEffect(() => {
    if (!key) { setBatch([]); setSide(s => ({ ...s, quote: null })); return; }
    let live = true, timer: ReturnType<typeof setTimeout>;
    const load = () => {
      fetchQuotes().then(
        loaded => { if (live) setBatch(loaded); return loaded.length > 0; },
        e => { console.error('Failed to load quotes', e); return false; },
      ).then(ok => { if (live) timer = setTimeout(load, ok ? REFRESH_INTERVAL : RETRY_INTERVAL); });
    };
    load();
    return () => { live = false; clearTimeout(timer); };
  }, [key]);

  const flip = useCallback(() => setSide(s => turned(s, latest.current)), []);
  const ready = on && batch.length > 0;

  // Starts over with each turn, so one made by hand is given its full time.
  useEffect(() => {
    if (!ready || !every) return;
    const timer = setTimeout(flip, every * 1000);
    return () => clearTimeout(timer);
  }, [ready, every, side, flip]);

  return { ready, quote: on ? side.quote : null, turn: side.next, flip };
}
