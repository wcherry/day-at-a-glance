const KEY = 'daagtv.server';

/** The dashboard's server: the one this app was built for, or the one typed in. */
export const savedServer = (): string | null => __SERVER__ || localStorage.getItem(KEY);
export const canChangeServer = !__SERVER__;
export const saveServer = (server: string) => localStorage.setItem(KEY, server);

/** What a typed address may mean, in the order to try. */
export function candidates(typed: string): string[] {
  const address = typed.trim().replace(/\/+$/, '');
  if (!address) return [];
  const origins = /^https?:\/\//i.test(address) ? [address] : [`https://${address}`, `http://${address}`];
  return origins.flatMap((o) => { try { const url = new URL(o); return [url.origin + url.pathname.replace(/\/+$/, '')]; } catch { return []; } });
}

/** `fetch` that gives up: on a TV just woken, a request can otherwise hang for minutes. */
export async function fetchSoon(url: string, init: RequestInit = {}, millis = 10_000): Promise<Response> {
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), millis);
  try { return await fetch(url, { ...init, signal: stop.signal, cache: 'no-store' }); } finally { clearTimeout(late); }
}

/** The first address with a dashboard behind it, or null. */
export async function findServer(typed: string): Promise<string | null> {
  for (const server of candidates(typed)) {
    try {
      const response = await fetchSoon(`${server}/api/health`, {}, 6000);
      if (response.ok && (await response.json() as { ok?: boolean }).ok === true) return server;
    } catch { /* not this one */ }
  }
  return null;
}
