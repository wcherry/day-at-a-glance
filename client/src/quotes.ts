import type { MyQuote, Quote, QuoteSettings, QuoteSource } from './types';

export const SOURCE_NAMES: Record<QuoteSource, string> = {
  famous: 'Famous quotes', zenquotes: 'ZenQuotes', readwise: 'Readwise', mine: 'My quotes',
};
/** Their free use asks for a link back wherever a quote is shown. */
export const ZENQUOTES_URL = 'https://zenquotes.io/';

export const FLIP_TIMES: ReadonlyArray<readonly [number, string]> = [[30, '30s'], [60, '1m'], [300, '5m']];

// As src/data/quoteSettings.ts has them.
export const MAX_QUOTE_LENGTH = 280;
export const MAX_AUTHOR_LENGTH = 80;
const MAX_MY_QUOTES = 50;
const MAX_MY_QUOTES_BYTES = 10_000;

export const toggleSource = (quotes: QuoteSettings, source: QuoteSource): QuoteSettings => ({
  ...quotes,
  sources: quotes.sources.includes(source) ? quotes.sources.filter(s => s !== source) : [...quotes.sources, source],
});

/** Whether the server will take these. */
export const roomFor = (all: MyQuote[]): boolean =>
  all.length <= MAX_MY_QUOTES && new TextEncoder().encode(JSON.stringify(all)).length <= MAX_MY_QUOTES_BYTES;

/** In quotation marks, unless it brings its own. */
export const quoted = (text: string): string => (/^["“«]/.test(text) ? text : `“${text}”`);

/** What the panel shows: the weather while `quote` is null. */
export interface Side { quote: Quote | null; next: number }

/** The other side. Quotes come in turn, and with none to show the weather stays. */
export const turned = ({ quote, next }: Side, batch: Quote[]): Side =>
  (quote || !batch.length ? { quote: null, next } : { quote: batch[next % batch.length], next: next + 1 });
