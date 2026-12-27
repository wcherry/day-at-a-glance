import { DAY_MS, HOUR_MS, fromWall, toWall } from "./time";

// Expands Neutrino's repeating events, which its API returns as one row per series plus
// one row per edited or cancelled occurrence. Follows Neutrino's own clients
// (agent_docs/recurrence-exceptions.md there) so the dashboard and its calendar agree.

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  // All-day times are UTC midnights standing for calendar dates, not instants.
  allDay: boolean;
  location?: string | null;
  recurrenceRule?: string | null;
  // Set on an exception: the series it belongs to and the start of the occurrence it replaces
  recurringEventId?: string | null;
  originalStartTime?: string | null;
  cancelled?: boolean;
}

export interface Occurrence {
  event: CalendarEvent;
  start: number;
  end: number;
}

interface Rule {
  freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  count: number;
  until: number;
  byDay: number[] | null;
}

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

// Far beyond any real series (a daily event for 270 years); stops a malformed one looping.
const MAX_STEPS = 100_000;

// An exception's recorded start can be an hour off the expanded one, because each viewer
// expands in their own timezone. Occurrences are at least a day apart, so this is unambiguous.
const EXCEPTION_MATCH_MS = 2 * HOUR_MS;

function parseRule(text: string): Rule | null {
  const parts = new Map(text.split(";").map(part => {
    const [key, value = ""] = part.split("=");
    return [key.toUpperCase(), value] as const;
  }));

  const freq = parts.get("FREQ") as Rule["freq"];
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return null;

  const until = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(parts.get("UNTIL") ?? "");
  const byDay = (parts.get("BYDAY") ?? "").split(",")
    .map(day => WEEKDAYS.indexOf(day.replace(/[+\-\d]/g, "")))
    .filter(day => day >= 0);

  return {
    freq,
    interval: Math.max(1, parseInt(parts.get("INTERVAL") ?? "", 10) || 1),
    count: parseInt(parts.get("COUNT") ?? "", 10) || Infinity,
    until: until
      ? Date.UTC(+until[1], +until[2] - 1, +until[3], +until[4], +until[5], +until[6])
      : Infinity,
    byDay: byDay.length > 0 ? byDay : null,
  };
}

function advance(date: Date, { freq, interval }: Rule) {
  switch (freq) {
    case "DAILY":   date.setUTCDate(date.getUTCDate() + interval); break;
    case "WEEKLY":  date.setUTCDate(date.getUTCDate() + 7 * interval); break;
    case "MONTHLY": date.setUTCMonth(date.getUTCMonth() + interval); break;
    case "YEARLY":  date.setUTCFullYear(date.getUTCFullYear() + interval); break;
  }
}

// Wall-time starts of the occurrences of a rule between two wall times.
function wallStarts(rule: Rule, first: number, until: number, from: number, to: number): number[] {
  const starts: number[] = [];
  const current = new Date(first);
  let count = 0;

  for (let step = 0; step < MAX_STEPS && current.getTime() <= Math.min(to, until); step++) {
    const weekday = current.getUTCDay();
    const dayOffsets = rule.freq === "WEEKLY" && rule.byDay
      ? rule.byDay.map(day => (day - weekday + 7) % 7).sort((a, b) => a - b)
      : [0];

    for (const offset of dayOffsets) {
      const start = current.getTime() + offset * DAY_MS;
      if (start > until) continue;
      // COUNT includes occurrences before the range
      if (++count > rule.count) return starts;
      if (start >= from && start <= to) starts.push(start);
    }
    advance(current, rule);
  }
  return starts;
}

const occurrenceOf = (event: CalendarEvent): Occurrence =>
  ({ event, start: Date.parse(event.startTime), end: Date.parse(event.endTime) });

function expandSeries(
  series: CalendarEvent, rule: Rule, exceptions: CalendarEvent[], from: number, to: number, tz: string,
): Occurrence[] {
  // All-day dates are already in "wall" form; only the range needs converting.
  const wall = (instant: number) => series.allDay ? instant : toWall(instant, tz);
  const instant = (wallTime: number) => series.allDay ? wallTime : fromWall(wallTime, tz);

  const { start: seriesStart, end: seriesEnd } = occurrenceOf(series);
  const duration = Math.max(0, seriesEnd - seriesStart);
  const until = rule.until === Infinity ? Infinity : wall(rule.until);
  // Reach back so an occurrence already under way when the range starts is included
  const rangeStart = toWall(from, tz) - duration;
  const rangeEnd = toWall(to, tz);

  const unused = new Set(exceptions.filter(ex => ex.originalStartTime));
  const result: Occurrence[] = [];

  for (const wallStart of wallStarts(rule, wall(seriesStart), until, rangeStart, rangeEnd)) {
    const start = instant(wallStart);
    const distance = (ex: CalendarEvent) => Math.abs(Date.parse(ex.originalStartTime!) - start);
    const [nearest] = [...unused].sort((a, b) => distance(a) - distance(b));

    if (nearest && distance(nearest) <= EXCEPTION_MATCH_MS) {
      unused.delete(nearest);
      if (!nearest.cancelled) result.push(occurrenceOf(nearest));
    } else {
      result.push({ event: series, start, end: start + duration });
    }
  }

  // What is left was either moved here from outside the range, or replaces an occurrence
  // the series no longer has, which must not be shown.
  for (const ex of unused) {
    const original = wall(Date.parse(ex.originalStartTime!));
    const originalInRange = original >= rangeStart && original <= rangeEnd;
    if (!ex.cancelled && !originalInRange) result.push(occurrenceOf(ex));
  }
  return result;
}

// Every occurrence that may touch the range. One-off events and moved occurrences are
// returned whatever their date, so callers must still place each one by day.
export function expandEvents(events: CalendarEvent[], from: number, to: number, tz: string): Occurrence[] {
  const valid = events.filter(e => !isNaN(Date.parse(e.startTime)) && !isNaN(Date.parse(e.endTime)));

  return valid.filter(e => !e.recurringEventId).flatMap(event => {
    const rule = event.recurrenceRule ? parseRule(event.recurrenceRule) : null;
    if (!rule) return [occurrenceOf(event)];
    return expandSeries(event, rule, valid.filter(e => e.recurringEventId === event.id), from, to, tz);
  });
}

// Wall-time midnights of the first and last day an occurrence covers. An end exactly at
// midnight belongs to the day before.
export function dayRange({ event, start, end }: Occurrence, tz: string): { first: number; last: number } {
  const wall = (instant: number) => event.allDay ? instant : toWall(instant, tz);
  const midnight = (wallTime: number) => Math.floor(wallTime / DAY_MS) * DAY_MS;
  const first = midnight(wall(start));
  return { first, last: Math.max(first, midnight(wall(end) - 1)) };
}
