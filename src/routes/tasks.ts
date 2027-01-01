import { Router, Request, Response } from "express";
import { safeTz } from "../lib/time";
import { asyncHandler } from "../middleware/errors";

const TASKS_URL = "https://www.getneutrino.app/api/v1/calendar/tasks";

interface NeutrinoTask {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null;
  // True when dueDate is an exact instant; otherwise it is midnight UTC standing for a calendar date.
  dueHasTime?: boolean;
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

// Returns today's YYYY-MM-DD in the given timezone.
function todayYmd(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}

// Returns the task's due day as YYYY-MM-DD, or null if it has no due date.
function dueYmd(t: NeutrinoTask, tz: string): string | null {
  if (!t.dueDate) return null;
  if (!t.dueHasTime) return t.dueDate.substring(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(t.dueDate));
}

function derivePriority(due: string | null, tz: string): "overdue" | "important" | "normal" {
  if (!due) return "normal";
  const today = todayYmd(tz);
  if (due < today) return "overdue";
  if (due === today) return "important";
  return "normal";
}

function formatDue(due: string | null, tz: string): string {
  if (!due) return "";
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
  const due = dueYmd(t, tz);
  return {
    id: t.id,
    title: t.title,
    done: t.done,
    due: formatDue(due, tz),
    dueDate: due,
    priority: derivePriority(due, tz),
    position: t.position,
  };
}

const router = Router();

router.get("/", asyncHandler(async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const url = req.query.listId
    ? `${TASKS_URL}?listId=${encodeURIComponent(req.query.listId as string)}`
    : TASKS_URL;
  const headers = forwardHeaders(req);
  const upstream = await fetch(url, { headers });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Tasks fetch failed" }); return; }
  const data = await upstream.json() as NeutrinoTask[];
  res.json(data.map(t => mapTask(t, tz)));
}));

router.post("/", asyncHandler(async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const upstream = await fetch(TASKS_URL, {
    method: "POST",
    headers: forwardHeaders(req),
    body: JSON.stringify(req.body),
  });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Create task failed" }); return; }
  const data: NeutrinoTask = await upstream.json() as NeutrinoTask;
  res.status(201).json(mapTask(data, tz));
}));

// Takes every task's id, in the order wanted.
router.post("/reorder", asyncHandler(async (req: Request, res: Response) => {
  const upstream = await fetch(`${TASKS_URL}/reorder`, {
    method: "POST",
    headers: forwardHeaders(req),
    body: JSON.stringify({ taskIds: req.body.taskIds }),
  });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Reorder tasks failed" }); return; }
  res.status(204).send();
}));

router.patch("/:id", asyncHandler(async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const upstream = await fetch(`${TASKS_URL}/${encodeURIComponent(req.params.id)}`, {
    method: "PATCH",
    headers: forwardHeaders(req),
    body: JSON.stringify(req.body),
  });
  if (!upstream.ok) { res.status(upstream.status).json({ error: "Update task failed" }); return; }
  const data: NeutrinoTask = await upstream.json() as NeutrinoTask;
  res.json(mapTask(data, tz));
}));

router.delete("/:id", asyncHandler(async (req: Request, res: Response) => {
  const upstream = await fetch(`${TASKS_URL}/${encodeURIComponent(req.params.id)}`, {
    method: "DELETE",
    headers: forwardHeaders(req),
  });
  if (!upstream.ok && upstream.status !== 404) {
    res.status(upstream.status).json({ error: "Delete task failed" }); return;
  }
  res.status(204).send();
}));

export default router;
