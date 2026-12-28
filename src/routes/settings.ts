import { Router, Request, Response } from "express";
import { asyncHandler } from "../middleware/errors";
import { DEFAULT_NEWS_TOPICS, isTopicChoice } from "../data/newsTopics";
import { NEUTRINO_BASE, safeErrorJson } from "./auth";

// Settings that follow a user to every browser and TV. They are kept with the user's Neutrino
// preferences, as one object of up to 16 KB under one key. Neutrino checks only its size, so the
// fields are checked here. To add one, add it to FIELDS and to SyncedSettings in client/src/types.ts.

const PREFERENCES_URL = `${NEUTRINO_BASE}/preferences`;
export const SETTINGS_KEY = "dayAtAGlance.settings";

interface Field { valid: (value: unknown) => boolean; fallback: unknown }

const FIELDS: Record<string, Field> = {
  newsTopics: { valid: isTopicChoice, fallback: DEFAULT_NEWS_TOPICS },
};

type Stored = Record<string, unknown>;

const isObject = (value: unknown): value is Stored => typeof value === "object" && value !== null && !Array.isArray(value);

/** Every known field, with its default where nothing usable is stored. */
const served = (stored: Stored) => Object.fromEntries(
  Object.entries(FIELDS).map(([name, { valid, fallback }]) => [name, valid(stored[name]) ? stored[name] : fallback]),
);

async function neutrino(auth: string, init: RequestInit = {}): Promise<globalThis.Response> {
  return fetch(PREFERENCES_URL, { ...init, headers: { "Content-Type": "application/json", Authorization: auth } });
}

/** Passes on a 401, which has the client refresh its token. Anything else is not the client's doing. */
async function refuse(res: Response, upstream: globalThis.Response, error: string) {
  if (upstream.status === 401) { res.status(401).json({ error: "Not signed in" }); return; }
  console.error(`[settings] Neutrino answered ${upstream.status}:`, await safeErrorJson(upstream));
  res.status(502).json({ error });
}

async function storedIn(upstream: globalThis.Response): Promise<Stored> {
  const { values } = await upstream.json() as { values?: Stored };
  const stored = values?.[SETTINGS_KEY];
  return isObject(stored) ? stored : {};
}

const router = Router();

router.get("/", asyncHandler(async (req: Request, res: Response) => {
  const auth = req.headers.authorization;
  if (!auth) { res.status(401).json({ error: "Not signed in" }); return; }
  const upstream = await neutrino(auth);
  if (!upstream.ok) { await refuse(res, upstream, "Settings could not be loaded"); return; }
  res.json(served(await storedIn(upstream)));
}));

// Changes the fields it is given and leaves the rest. null puts one back to its default.
router.patch("/", asyncHandler(async (req: Request, res: Response) => {
  const auth = req.headers.authorization;
  if (!auth) { res.status(401).json({ error: "Not signed in" }); return; }
  const changes: unknown = req.body;
  if (!isObject(changes) || !Object.keys(changes).length) { res.status(400).json({ error: "No settings given" }); return; }
  for (const [name, value] of Object.entries(changes)) {
    if (!Object.keys(FIELDS).includes(name)) { res.status(400).json({ error: `Unknown setting: ${name}` }); return; }
    if (value !== null && !FIELDS[name].valid(value)) { res.status(400).json({ error: `Invalid value for ${name}` }); return; }
  }

  const current = await neutrino(auth);
  if (!current.ok) { await refuse(res, current, "Settings could not be saved"); return; }
  // Fields this version doesn't know are kept, so an older server can't erase a newer one's.
  const next = { ...await storedIn(current), ...changes };
  for (const name of Object.keys(changes)) if (changes[name] === null) delete next[name];

  const saved = await neutrino(auth, { method: "PATCH", body: JSON.stringify({ values: { [SETTINGS_KEY]: next } }) });
  if (!saved.ok) { await refuse(res, saved, "Settings could not be saved"); return; }
  res.json(served(next));
}));

export default router;
