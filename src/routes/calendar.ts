import { Router, Request, Response } from "express";

const NEUTRINO_BASE = "https://www.getneutrino.app/api/v1";

const COLORS = ["blue", "violet", "amber", "rose", "teal", "green"];

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface NeutrinoEvent {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location?: string | null;
  attendees: string[];
  source: string;
  timezone?: string | null;
}

function safeTz(tz: unknown): string {
  if (typeof tz !== "string" || !tz) return "UTC";
  try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return tz; } catch { return "UTC"; }
}

function colorFor(title: string): string {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) & 0xffffffff;
  return COLORS[Math.abs(hash) % COLORS.length];
}

// Returns the YYYY-MM-DD string for a Date in the given timezone.
function ymdTz(d: Date, tz: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(d).map(x => [x.type, x.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Returns the decimal hour (e.g. 14.5 = 2:30pm) for an ISO string in the given timezone.
function toDecimalHourTz(iso: string, tz: string): number {
  const d = new Date(iso);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d).map(x => [x.type, x.value])
  );
  return (parseInt(parts.hour) % 24) + parseInt(parts.minute) / 60;
}

// Returns the UTC timestamp of midnight for the current day in the given timezone.
function startOfDayInTz(tz: string): Date {
  const now = new Date();
  const todayStr = ymdTz(now, tz); // "YYYY-MM-DD" in local tz
  const [y, m, d] = todayStr.split("-").map(Number);
  // Compute offset via parsing both UTC and local locale strings as UTC timestamps
  const fmt = (timeZone: string) => now.toLocaleString("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
  const parse = (s: string) => {
    const [datePart, timePart] = s.split(", ");
    const [mm, dd, yyyy] = datePart.split("/");
    const [hh, min, sec] = timePart.split(":");
    return Date.UTC(+yyyy, +mm - 1, +dd, +hh % 24, +min, +sec);
  };
  const offsetMs = (parse(fmt(tz)) - parse(fmt("UTC")));
  const utcMidnight = Date.UTC(y, m - 1, d);
  return new Date(utcMidnight - offsetMs);
}

// Returns local date parts (day-of-week index, day-of-month, month index) in the given timezone.
function localDateParts(d: Date, tz: string): { dow: number; day: number; month: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", day: "numeric", month: "numeric" })
      .formatToParts(d).map(x => [x.type, x.value])
  );
  return {
    dow: DAY_SHORT.indexOf(parts.weekday),
    day: parseInt(parts.day),
    month: parseInt(parts.month) - 1,
  };
}

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const tz = safeTz(req.query.tz);
  const auth = req.headers["authorization"];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) headers["Authorization"] = auth as string;

  const today = startOfDayInTz(tz);
  const endDate = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);

  const todayYmd = ymdTz(today, tz);
  const tomorrowYmd = ymdTz(new Date(today.getTime() + 24 * 60 * 60 * 1000), tz);

  const url = `${NEUTRINO_BASE}/calendar/events?from=${encodeURIComponent(today.toISOString())}&to=${encodeURIComponent(endDate.toISOString())}`;

  try {
    const upstream = await fetch(url, { headers });
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: "Calendar fetch failed" });
      return;
    }

    const data = await upstream.json() as { events: NeutrinoEvent[] };

    const byDay = new Map<string, { date: Date; events: NeutrinoEvent[] }>();

    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(today.getTime() + i * 24 * 60 * 60 * 1000);
      byDay.set(ymdTz(dayStart, tz), { date: dayStart, events: [] });
    }

    for (const event of data.events) {
      if (event.allDay) continue;
      const key = ymdTz(new Date(event.startTime), tz);
      if (byDay.has(key)) byDay.get(key)!.events.push(event);
    }

    const result = Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, { date, events }]) => {
        const { dow, day, month } = localDateParts(date, tz);
        let label: string;
        if (key === todayYmd) label = "Today";
        else if (key === tomorrowYmd) label = "Tomorrow";
        else label = DAY_SHORT[dow];

        return {
          label,
          dayName: DAY_NAMES[dow],
          date: day,
          month: MONTH_NAMES[month],
          events: events
            .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
            .map(e => ({
              start: toDecimalHourTz(e.startTime, tz),
              end: toDecimalHourTz(e.endTime, tz),
              title: e.title,
              loc: e.location ?? "",
              color: colorFor(e.title),
            })),
        };
      });

    res.json(result);
  } catch {
    res.status(502).json({ error: "Calendar service unavailable" });
  }
});

export default router;
