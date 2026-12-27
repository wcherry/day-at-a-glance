import { Router, Request, Response } from "express";
import { asyncHandler } from "../middleware/errors";

const NEUTRINO_BASE = "https://www.getneutrino.app/api/v1";

const router = Router();

function extractTokens(data: Record<string, unknown>) {
  return {
    token: (data.accessToken ?? data.access_token ?? '') as string,
    refresh_token: (data.refreshToken ?? data.refresh_token ?? '') as string,
    user: data.user ?? null,
  };
}

async function safeErrorJson(fetchRes: globalThis.Response): Promise<unknown> {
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

export default router;
