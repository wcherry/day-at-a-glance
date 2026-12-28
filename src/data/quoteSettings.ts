export const QUOTE_SOURCES = ["famous", "zenquotes", "readwise", "mine"] as const;
export type QuoteSource = typeof QUOTE_SOURCES[number];

export interface Quote { text: string; author: string; work: string; source: QuoteSource }
export interface QuoteSettings { on: boolean; /** Seconds between flips. */ every: number; sources: QuoteSource[] }
export interface MyQuote { text: string; author: string }

export const DEFAULT_QUOTE_SETTINGS: QuoteSettings = { on: true, every: 60, sources: ["famous"] };

/** Longer ones can't be read from across a room, and are left out. */
export const MAX_QUOTE_LENGTH = 280;
const MAX_AUTHOR_LENGTH = 80;
const MAX_MY_QUOTES = 50;
// All of a user's settings share 16 KB.
const MAX_MY_QUOTES_BYTES = 10_000;
const FLIP_SECONDS = [30, 60, 300];

const hasOnly = (value: unknown, keys: string[]): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(k => Object.keys(value).includes(k));

export const isQuoteSettings = (value: unknown): value is QuoteSettings =>
  hasOnly(value, ["on", "every", "sources"]) && typeof value.on === "boolean" && FLIP_SECONDS.includes(value.every as number)
  && Array.isArray(value.sources) && value.sources.every((s, i, all) => QUOTE_SOURCES.includes(s) && all.indexOf(s) === i);

export const isMyQuotes = (value: unknown): value is MyQuote[] =>
  Array.isArray(value) && value.length <= MAX_MY_QUOTES
  && value.every(q => hasOnly(q, ["text", "author"]) && typeof q.text === "string" && typeof q.author === "string"
    && !!q.text.trim() && q.text.length <= MAX_QUOTE_LENGTH && q.author.length <= MAX_AUTHOR_LENGTH)
  && Buffer.byteLength(JSON.stringify(value)) <= MAX_MY_QUOTES_BYTES;
