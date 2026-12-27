// "Wall time" here is epoch milliseconds whose UTC fields read as the local clock in
// some timezone. Calendar arithmetic on it is plain UTC arithmetic, so results depend
// on the caller's timezone and never on the server's.

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let formatter = formatters.get(tz);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric",
    });
    formatters.set(tz, formatter);
  }
  return formatter;
}

export function safeTz(tz: unknown): string {
  if (typeof tz !== "string" || !tz) return "UTC";
  try { formatterFor(tz); return tz; } catch { return "UTC"; }
}

export function toWall(instant: number, tz: string): number {
  const p = Object.fromEntries(formatterFor(tz).formatToParts(instant).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

export function fromWall(wall: number, tz: string): number {
  // Offsets either side of any DST change near this time
  const offsetAt = (instant: number) => toWall(instant, tz) - instant;
  const before = offsetAt(wall - DAY_MS);
  const after = offsetAt(wall + DAY_MS);
  // `before` first: of a repeated hour, take the first pass
  for (const offset of [before, after]) {
    if (offsetAt(wall - offset) === offset) return wall - offset;
  }
  // The time was skipped by the clocks going forward; move past the gap
  return wall - before;
}
