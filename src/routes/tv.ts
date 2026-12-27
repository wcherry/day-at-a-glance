import { Router, Request, Response } from "express";
import { randomBytes, randomInt, timingSafeEqual } from "crypto";
import { asyncHandler } from "../middleware/errors";
import { NEUTRINO_BASE, extractTokens, revokeSession, safeErrorJson } from "./auth";

// Signing a TV in from a phone. The TV asks for a code and shows it as a QR code; the phone opens
// it and signs in; the TV collects the session with a secret the phone never sees. The session is
// the TV's own, so it can be ended without touching the phone's.
//
// Held in memory: a restart only means scanning a new code.

export const PAIRING_MS = 5 * 60_000;
const MAX_PAIRINGS = 100;
// No 0/O or 1/I/L, since people compare the code by eye.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

interface Pairing {
  secret: string;
  deviceName: string;
  expiresAt: number;
  signingIn: boolean;
  session: { token: string; refresh_token: string; email: string } | null;
}

const pairings = new Map<string, Pairing>();

function drop(code: string) {
  const session = pairings.get(code)?.session;
  pairings.delete(code);
  // Signed in, but the TV never came for it.
  if (session) revokeSession(session.refresh_token).catch(err => console.error("[tv] revoke failed:", err));
}

function sweep() {
  for (const [code, p] of pairings) if (p.expiresAt <= Date.now()) drop(code);
}
setInterval(sweep, 60_000).unref();

function find(req: Request, res: Response): Pairing | null {
  sweep();
  const pairing = pairings.get(req.params.code);
  if (!pairing) res.status(404).json({ message: "This code has expired. Scan the one on your TV now." });
  return pairing ?? null;
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Sent on as a header, which carries ASCII only.
const headerSafe = (name: unknown) =>
  (typeof name === "string" ? name.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").trim().slice(0, 60) : "") || "TV";

const router = Router();

router.post("/pairings", (req, res) => {
  sweep();
  if (pairings.size >= MAX_PAIRINGS) { res.status(503).json({ message: "Too many TVs are being set up. Try again shortly." }); return; }
  let code: string;
  do { code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(""); } while (pairings.has(code));
  const secret = randomBytes(32).toString("hex");
  pairings.set(code, {
    secret, deviceName: headerSafe(req.body?.deviceName),
    expiresAt: Date.now() + PAIRING_MS, signingIn: false, session: null,
  });
  res.status(201).json({ code, secret, expiresIn: PAIRING_MS / 1000 });
});

// What the phone shows before asking for a password.
router.get("/pairings/:code", (req, res) => {
  const pairing = find(req, res);
  if (pairing) res.json({ deviceName: pairing.deviceName });
});

router.post("/pairings/:code/login", asyncHandler(async (req, res) => {
  const pairing = find(req, res);
  if (!pairing) return;
  if (pairing.signingIn || pairing.session) { res.status(409).json({ message: "This TV is already being signed in." }); return; }

  const { email, password, totpCode } = req.body as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ message: "Enter your email and password." }); return;
  }
  pairing.signingIn = true;
  try {
    const upstream = await fetch(`${NEUTRINO_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Device-Name": `${pairing.deviceName} (Day at a Glance)` },
      body: JSON.stringify({ email, password, ...(typeof totpCode === "string" && totpCode ? { totpCode } : {}) }),
    });
    if (!upstream.ok) {
      const body = await safeErrorJson(upstream) as { error?: { message?: string } } | null;
      res.status(upstream.status).json({ message: body?.error?.message ?? "Sign-in failed" });
      return;
    }
    const data = await upstream.json() as Record<string, unknown>;
    if (data.requiresTwoFactor) { res.json({ requiresTwoFactor: true }); return; }
    const { token, refresh_token } = extractTokens(data);
    if (!token || !refresh_token) throw new Error("Neutrino returned no session");
    // The code ran out while Neutrino was answering, so no TV can collect this.
    if (pairings.get(req.params.code) !== pairing) {
      await revokeSession(refresh_token).catch(err => console.error("[tv] revoke failed:", err));
      res.status(404).json({ message: "This code has expired. Scan the one on your TV now." });
      return;
    }
    pairing.session = { token, refresh_token, email };
    res.json({ ok: true });
  } finally {
    pairing.signingIn = false;
  }
}));

// Polled by the TV. Hands the session over once.
router.post("/pairings/:code/claim", (req, res) => {
  const pairing = find(req, res);
  if (!pairing) return;
  if (typeof req.body?.secret !== "string" || !same(req.body.secret, pairing.secret)) { res.status(403).json({ message: "Not this TV's code" }); return; }
  if (!pairing.session) { res.status(202).json({ pending: true }); return; }
  pairings.delete(req.params.code);
  res.json(pairing.session);
});

export default router;
