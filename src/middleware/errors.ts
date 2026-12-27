import { Request, Response, NextFunction, RequestHandler } from "express";

// Express 4 ignores rejected promises from async handlers, which would otherwise
// surface as an unhandled rejection and kill the process.
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => { fn(req, res, next).catch(next); };
}

// Express identifies error middleware by its four-argument signature.
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) { next(err); return; }

  // Client errors raised by middleware, e.g. malformed JSON from express.json()
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ error: "Invalid request" });
    return;
  }

  console.error(`[api] ${req.method} ${req.baseUrl}${req.path} failed:`, err);
  res.status(502).json({ error: "Upstream service unavailable" });
}
