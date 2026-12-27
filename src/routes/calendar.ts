import { Router, Request, Response } from "express";
import { CalendarEvent, dayRange, expandEvents } from "../lib/recurrence";
import { DAY_MS, fromWall, safeTz, toWall } from "../lib/time";

const NEUTRINO_BASE = "https://www.getneutrino.app/api/v1";

const DAYS = 7;

const COLORS = ["blue", "violet", "amber", "rose", "teal", "green"];

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function colorFor(title: string): string {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) & 0xffffffff;
  return COLORS[Math.abs(hash) % COLORS.length];
}

// Decimal hours (14.5 = 2:30pm) into a day, to the minute, clipped to that day.
function hourOfDay(wallTime: number, day: number): number {
  const minutes = Math.floor((wallTime - day) / 60_000);
  return Math.min(24 * 60, Math.max(0, minutes)) / 60;
}

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const auth = req.headers["authorization"];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) headers["Authorization"] = auth as string;

  // Days are wall-time midnights, so a week with a clock change still has seven of them.
  const today = Math.floor(toWall(Date.now(), tz) / DAY_MS) * DAY_MS;
  const from = fromWall(today, tz);
  const to = fromWall(today + DAYS * DAY_MS, tz) - 1;

  const query = new URLSearchParams({
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    exceptions: "true",
  });
  const url = `${NEUTRINO_BASE}/calendar/events?${query}`;

  try {
    const upstream = await fetch(url, { headers });
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: "Calendar fetch failed" });
      return;
    }

    const data = await upstream.json() as { events: CalendarEvent[] };

    const occurrences = expandEvents(data.events, from, to, tz)
      .map(occurrence => ({ ...occurrence, ...dayRange(occurrence, tz) }))
      .sort((a, b) => Number(b.event.allDay) - Number(a.event.allDay) || a.start - b.start);

    const result = Array.from({ length: DAYS }, (_, i) => {
      const day = today + i * DAY_MS;
      const date = new Date(day);
      const dow = date.getUTCDay();

      return {
        label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : DAY_SHORT[dow],
        dayName: DAY_NAMES[dow],
        date: date.getUTCDate(),
        month: MONTH_NAMES[date.getUTCMonth()],
        events: occurrences
          .filter(({ first, last }) => day >= first && day <= last)
          .map(({ event, start, end }) => ({
            start: event.allDay ? 0 : hourOfDay(toWall(start, tz), day),
            end: event.allDay ? 24 : hourOfDay(toWall(end, tz), day),
            allDay: event.allDay,
            title: event.title,
            loc: event.location ?? "",
            color: colorFor(event.title),
          })),
      };
    });

    res.json(result);
  } catch {
    res.status(502).json({ error: "Calendar service unavailable" });
  }
});

export default router;
