import { useEffect, useRef, useState } from 'react';
import { fetchNewsDetails } from '../api';
import type { NewsItem } from '../types';

/**
 * The stories with their pictures, as they are found. The news service gives a picture only with a
 * story's details, so those the server has not seen are asked for here: one at a time, in the order
 * shown, which leaves the connection free for everything else.
 */
export function useThumbnails(items: NewsItem[] | null): NewsItem[] | null {
  const [found, setFound] = useState<Record<string, string | null>>({});
  const known = useRef(found);

  useEffect(() => {
    if (!items) return;
    // Only for stories still listed: a dashboard is left on for weeks.
    known.current = Object.fromEntries(items.filter(i => i.uuid in known.current).map(i => [i.uuid, known.current[i.uuid]]));
    let live = true;
    void (async () => {
      for (const { uuid, thumbnail } of items) {
        if (!live) return;
        if (!uuid || thumbnail !== undefined || uuid in known.current) continue;
        try {
          const details = await fetchNewsDetails(uuid);
          known.current = { ...known.current, [uuid]: details.thumbnail };
          setFound(known.current);
        } catch { /* It does without, until the stories are next loaded. */ }
      }
    })();
    return () => { live = false; };
  }, [items]);

  return items && items.map(i => (i.thumbnail === undefined && i.uuid in found ? { ...i, thumbnail: found[i.uuid] } : i));
}
