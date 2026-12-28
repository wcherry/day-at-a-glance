import { createHash } from "crypto";
import { MAX_QUOTE_LENGTH, type Quote } from "../data/quoteSettings";

// Quotes from other services, held in memory. A failure leaves what was there, and is tried again in a minute.

const RETRY_MS = 60_000;
const TIMEOUT_MS = 15_000;
const MAX_HELD = 100;

/** The service no longer accepts the credentials. */
class Refused extends Error {}

interface Held { quotes: Quote[]; loadedAt: number; failedAt: number; refused: boolean; pending: Promise<Quote[]> | null }
const held = new Map<string, Held>();

function cached(key: string, freshMs: number, load: () => Promise<Quote[]>): Promise<Quote[]> {
  const h: Held = held.get(key) ?? { quotes: [], loadedAt: 0, failedAt: 0, refused: false, pending: null };
  // Put back last, so the first is the one longest unused.
  held.delete(key);
  held.set(key, h);
  if (held.size > MAX_HELD) held.delete(held.keys().next().value as string);

  if (h.pending) return h.pending;
  if (Date.now() - h.loadedAt < freshMs || Date.now() - h.failedAt < RETRY_MS) return Promise.resolve(h.quotes);
  h.pending = load().then(
    quotes => { Object.assign(h, { quotes, loadedAt: Date.now(), refused: false }); return quotes; },
    err => {
      console.error("[quotes] could not load:", err instanceof Error ? err.message : err);
      h.failedAt = Date.now();
      if (err instanceof Refused) { h.refused = true; h.quotes = []; }
      return h.quotes;
    },
  ).finally(() => { h.pending = null; });
  return h.pending;
}

export const forgetQuotes = () => held.clear();

/** On one line, and without the Markdown that highlights can hold. */
const plain = (text: unknown) => (typeof text === "string" ? text.replace(/\*\*|__/g, "").replace(/\s+/g, " ").trim() : "");
const fits = (text: string) => !!text && text.length <= MAX_QUOTE_LENGTH && !text.includes("![");

// ── ZenQuotes ─────────────────────────────────────────────────
// Free without a key, for five requests per 30 seconds and a link back. They ask that a batch be kept for about an hour.

export const zenQuotes = () => cached("zenquotes", 60 * 60_000, async () => {
  const res = await fetch("https://zenquotes.io/api/quotes", { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`ZenQuotes answered ${res.status}`);
  const all = await res.json() as Array<{ q?: unknown; a?: unknown }>;
  const quotes = all
    // Its own notices, such as of too many requests, come as quotes by itself.
    .filter(({ a }) => plain(a).toLowerCase() !== "zenquotes.io")
    .map(({ q, a }): Quote => ({ text: plain(q), author: plain(a), work: "", source: "zenquotes" }))
    .filter(q => fits(q.text));
  if (!quotes.length) throw new Error("ZenQuotes sent no quotes");
  return quotes;
});

// ── Readwise ──────────────────────────────────────────────────

const READWISE = "https://readwise.io/api/v2";
const MAX_PAGES = 50;
const MAX_HIGHLIGHTS = 5000;

const readwise = (path: string, token: string) =>
  fetch(`${READWISE}${path}`, { headers: { Authorization: `Token ${token}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
const refuses = (res: globalThis.Response) => res.status === 401 || res.status === 403;

/** Whether Readwise accepts the token. Throws if it can't say. */
export async function readwiseAccepts(token: string): Promise<boolean> {
  const res = await readwise("/auth/", token);
  if (res.status === 204) return true;
  if (refuses(res)) return false;
  throw new Error(`Readwise answered ${res.status}`);
}

interface Book {
  title?: unknown; readable_title?: unknown; author?: unknown; is_deleted?: boolean;
  highlights?: Array<{ text?: unknown; is_deleted?: boolean; is_discard?: boolean }>;
}

const keyFor = (token: string) => `readwise:${createHash("sha256").update(token).digest("hex")}`;

export const readwiseQuotes = (token: string) => cached(keyFor(token), 6 * 60 * 60_000, async () => {
  const quotes: Quote[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES && quotes.length < MAX_HIGHLIGHTS; page++) {
    const res = await readwise(`/export/${cursor ? `?${new URLSearchParams({ pageCursor: cursor })}` : ""}`, token);
    if (refuses(res)) throw new Refused("Readwise no longer accepts a token");
    if (!res.ok) throw new Error(`Readwise answered ${res.status}`);
    const body = await res.json() as { results: Book[]; nextPageCursor?: string | number | null };
    for (const book of body.results) {
      if (book.is_deleted) continue;
      for (const h of book.highlights ?? []) {
        const text = plain(h.text);
        if (h.is_deleted || h.is_discard || !fits(text)) continue;
        quotes.push({ text, author: plain(book.author), work: plain(book.readable_title) || plain(book.title), source: "readwise" });
      }
    }
    if (body.nextPageCursor == null) break;
    cursor = String(body.nextPageCursor);
  }
  return quotes;
});

/** What is known of a token without asking Readwise. The count is of highlights short enough to show. */
export function readwiseState(token: string): { count: number | null; refused: boolean } {
  const h = held.get(keyFor(token));
  return { count: h?.loadedAt ? h.quotes.length : null, refused: h?.refused ?? false };
}
