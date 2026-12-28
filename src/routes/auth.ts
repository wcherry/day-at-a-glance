import { Router, Request, Response } from "express";
import { asyncHandler } from "../middleware/errors";

export const NEUTRINO_BASE = "https://www.getneutrino.app/api/v1";

const router = Router();

export function extractTokens(data: Record<string, unknown>) {
  return {
    token: (data.accessToken ?? data.access_token ?? '') as string,
    refresh_token: (data.refreshToken ?? data.refresh_token ?? '') as string,
    user: data.user ?? null,
  };
}

export async function safeErrorJson(fetchRes: globalThis.Response): Promise<unknown> {
  const text = await fetchRes.text();
  try { return JSON.parse(text); } catch { return { error: text }; }
}

router.post("/login", asyncHandler(async (req: Request, res: Response) => {
  const upstream = await fetch(`${NEUTRINO_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req.body),
  });
  if (!upstream.ok) { res.status(upstream.status).json(await safeErrorJson(upstream)); return; }
  const data = await upstream.json() as Record<string, unknown>;
  // The client asks for the code and sends it along with the password, as totpCode.
  if (data.requiresTwoFactor) { res.json({ requiresTwoFactor: true }); return; }
  res.json(extractTokens(data));
}));

router.post("/refresh", asyncHandler(async (req: Request, res: Response) => {
  // Normalize snake_case → camelCase for the Neutrino API
  const body = { ...req.body } as Record<string, unknown>;
  if (body.refresh_token && !body.refreshToken) {
    body.refreshToken = body.refresh_token;
    delete body.refresh_token;
  }
  const upstream = await fetch(`${NEUTRINO_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!upstream.ok) { res.status(upstream.status).json(await safeErrorJson(upstream)); return; }
  const data = await upstream.json() as Record<string, unknown>;
  res.json(extractTokens(data));
}));

// Ends a session at Neutrino, so a device that is signed out leaves nothing usable behind.
export async function revokeSession(refreshToken: string): Promise<void> {
  const upstream = await fetch(`${NEUTRINO_BASE}/oauth/revoke`, {
    method: "POST",
    body: new URLSearchParams({ token: refreshToken }),
  });
  if (!upstream.ok) throw new Error(`Revoke failed: ${upstream.status}`);
}

router.post("/logout", asyncHandler(async (req: Request, res: Response) => {
  const token = req.body?.refresh_token;
  if (typeof token !== "string" || !token) { res.status(400).json({ error: "refresh_token is required" }); return; }
  await revokeSession(token);
  res.status(204).send();
}));

export default router;
