import { Router, Request, Response } from "express";
import { asyncHandler } from "../middleware/errors";
import { FAMOUS_QUOTES } from "../data/famousQuotes";
import type { MyQuote, Quote, QuoteSettings, QuoteSource } from "../data/quoteSettings";
import { readwiseAccepts, readwiseQuotes, readwiseState, zenQuotes } from "../lib/quoteSources";
import { canSeal, seal, unseal } from "../lib/seal";
import { readStored, served, writeStored, type Stored } from "./settings";

const BATCH = 40;

/** Where a user's sealed Readwise token is, among their settings. */
export const READWISE_FIELD = "readwiseToken";
const tokenOf = (stored: Stored) => unseal(stored[READWISE_FIELD], READWISE_FIELD);

const settingsOf = (stored: Stored) => served(stored) as { quotes: QuoteSettings; myQuotes: MyQuote[] };

function shuffled<T>(all: readonly T[]): T[] {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Takes from each source in turn, so that a large one doesn't drown the others out. */
function mixed(pools: Quote[][]): Quote[] {
  const left = shuffled(pools.map(shuffled)), out: Quote[] = [];
  while (out.length < BATCH && left.some(p => p.length)) {
    for (const pool of left) { const q = pool.pop(); if (q && out.length < BATCH) out.push(q); }
  }
  return out;
}

const router = Router();

// A batch to show one after the other, from the sources the user has chosen.
router.get("/", asyncHandler(async (req: Request, res: Response) => {
  const stored = await readStored(req, res, "Quotes could not be loaded");
  if (!stored) return;
  const { quotes, myQuotes } = settingsOf(stored), token = tokenOf(stored);
  const load: Record<QuoteSource, () => Quote[] | Promise<Quote[]>> = {
    famous: () => FAMOUS_QUOTES.map(([text, author, work]) => ({ text, author, work, source: "famous" })),
    mine: () => myQuotes.map(q => ({ ...q, work: "", source: "mine" })),
    zenquotes: zenQuotes,
    readwise: () => (token ? readwiseQuotes(token) : []),
  };
  res.json(quotes.on ? mixed(await Promise.all(quotes.sources.map(s => load[s]()))) : []);
}));

/** What a client may know of the connection. The token itself never leaves. */
function connection(stored: Stored) {
  const connected = stored[READWISE_FIELD] !== undefined, token = tokenOf(stored);
  const state = token ? readwiseState(token) : { count: null, refused: connected };
  return { available: canSeal(), connected, ...state };
}

router.get("/readwise", asyncHandler(async (req: Request, res: Response) => {
  const stored = await readStored(req, res, "Quotes could not be loaded");
  if (stored) res.json(connection(stored));
}));

/** Connects Readwise with a token, or disconnects it with null. The source is turned on or off along with it. */
async function connect(req: Request, res: Response, token: string | null) {
  const error = "That could not be saved. Try again in a moment.";
  const stored = await readStored(req, res, error);
  if (!stored) return;
  const { quotes } = settingsOf(stored), others = quotes.sources.filter(s => s !== "readwise");
  const next: Stored = { ...stored, quotes: { ...quotes, sources: token ? [...others, "readwise"] : others } };
  if (token) next[READWISE_FIELD] = seal(token, READWISE_FIELD);
  else delete next[READWISE_FIELD];
  if (!await writeStored(req, res, error, next)) return;
  if (token) void readwiseQuotes(token);
  res.json(connection(next));
}

router.put("/readwise", asyncHandler(async (req: Request, res: Response) => {
  if (!req.headers.authorization) { res.status(401).json({ error: "Not signed in" }); return; }
  if (!canSeal()) { res.status(503).json({ error: "This server has no CREDENTIALS_KEY, which it needs to keep your token safe." }); return; }
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!/^[\x21-\x7e]{1,200}$/.test(token)) { res.status(400).json({ error: "Paste your Readwise access token." }); return; }
  let accepted: boolean;
  try { accepted = await readwiseAccepts(token); } catch (err) {
    console.error("[quotes] could not check a token:", err instanceof Error ? err.message : err);
    res.status(502).json({ error: "Readwise can’t be reached. Try again in a moment." });
    return;
  }
  // Not a 401, which would say that the user's own session had ended.
  if (!accepted) { res.status(422).json({ error: "Readwise didn’t accept this token." }); return; }
  await connect(req, res, token);
}));

router.delete("/readwise", asyncHandler((req: Request, res: Response) => connect(req, res, null)));

export default router;
