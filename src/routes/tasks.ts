import { Router, Request, Response } from "express";
import { asyncHandler } from "../middleware/errors";

const NEUTRINO_BASE = "https://www.getneutrino.app/api/v1";

interface NeutrinoTask {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null;
  notes: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

function forwardHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const auth = req.headers["authorization"];
  if (auth) headers["Authorization"] = auth as string;
  return headers;
}

function safeTz(tz: unknown): string {
  if (typeof tz !== "string" || !tz) return "UTC";
  try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return tz; } catch { return "UTC"; }
}

// Returns today's YYYY-MM-DD in the given timezone.
function todayYmd(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}

function derivePriority(dueDate: string | null, tz: string): "overdue" | "important" | "normal" {
  if (!dueDate) return "normal";
  const due = dueDate.substring(0, 10);
  const today = todayYmd(tz);
  if (due < today) return "overdue";
  if (due === today) return "important";
  return "normal";
}

function formatDue(dueDate: string | null, tz: string): string {
  if (!dueDate) return "";
  const due = dueDate.substring(0, 10);
  const today = todayYmd(tz);
  if (due === today) return "Today";
  const now = new Date();
  const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(now.getTime() + 86_400_000));
  if (due === tomorrow) return "Tomorrow";
  const yesterday = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(now.getTime() - 86_400_000));
  if (due === yesterday) return "Yesterday";
  const [y, m, d] = due.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(y, m - 1, d));
}

function mapTask(t: NeutrinoTask, tz: string) {
  return {
    id: t.id,
    title: t.title,
    done: t.done,
    due: formatDue(t.dueDate, tz),
    priority: derivePriority(t.dueDate, tz),
  };
}

const router = Router();

router.get("/", asyncHandler(async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const url = req.query.listId
    ? `${NEUTRINO_BASE}/tasks?listId=${encodeURIComponent(req.query.listId as string)}`
    : `${NEUTRINO_BASE}/tasks`;
  const headers = forwardHeaders(req);
  const upstream = await fetch(url, { headers });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Tasks fetch failed" }); return; }
  const data: { tasks: NeutrinoTask[] } = await upstream.json() as { tasks: NeutrinoTask[] };
  res.json(data.tasks.map(t => mapTask(t, tz)));
}));

router.post("/", asyncHandler(async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const upstream = await fetch(`${NEUTRINO_BASE}/tasks`, {
    method: "POST",
    headers: forwardHeaders(req),
    body: JSON.stringify(req.body),
  });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Create task failed" }); return; }
  const data: NeutrinoTask = await upstream.json() as NeutrinoTask;
  res.status(201).json(mapTask(data, tz));
}));

router.patch("/:id", asyncHandler(async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const upstream = await fetch(`${NEUTRINO_BASE}/tasks/${encodeURIComponent(req.params.id)}`, {
    method: "PATCH",
    headers: forwardHeaders(req),
    body: JSON.stringify(req.body),
  });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Update task failed" }); return; }
  const data: NeutrinoTask = await upstream.json() as NeutrinoTask;
  res.json(mapTask(data, tz));
}));

router.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const upstream = await fetch(`${NEUTRINO_BASE}/tasks/${encodeURIComponent(req.params.id)}`, {
    method: "DELETE",
    headers: forwardHeaders(req),
  });
  if (!upstream.ok && upstream.status !== 404) {
    res.status(upstream.status).json({ error: "Delete task failed" }); return;
  }
  res.status(204).send();
}));

export default router;
