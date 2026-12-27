import { CalendarEvent, dayRange, expandEvents } from "../lib/recurrence";
import { fromWall, toWall } from "../lib/time";
// Copied from neutrino_calendar_ios_mobile, where it is generated from the Neutrino web client.
import vectors from "./fixtures/neutrino-recurrence-vectors.json";

const tz = vectors.timeZone;
const starts = (events: CalendarEvent[], from: string, to: string, zone = tz) =>
  expandEvents(events, Date.parse(from), Date.parse(to), zone).map(o => new Date(o.start).toISOString());

describe("Neutrino's shared recurrence vectors", () => {
  // Neutrino gives up after 1000 steps, hiding long-running daily events. We don't.
  const STEP_LIMIT = "a master over 1000 steps back yields nothing";

  it.each(vectors.expansions.filter(v => v.name !== STEP_LIMIT).map(v => [v.name, v] as const))("%s", (_name, v) => {
    const actual = expandEvents([v.event], Date.parse(v.from), Date.parse(v.to), tz)
      .map(({ start, end }) => ({ start, end }));
    expect(actual).toEqual(v.occurrences.map(o => ({ start: Date.parse(o.startTime), end: Date.parse(o.endTime) })));
  });

  it("still shows a daily event more than 1000 days old", () => {
    const v = vectors.expansions.find(x => x.name === STEP_LIMIT)!;
    expect(starts([v.event], v.from, v.to)).toHaveLength(30);
  });

  it.each(vectors.dayRanges.map(v => [v.name, v] as const))("days covered: %s", (_name, v) => {
    const [occurrence] = expandEvents([v.event], 0, 0, tz);
    const { first, last } = dayRange(occurrence, tz);
    const ymd = (wall: number) => new Date(wall).toISOString().slice(0, 10);
    expect([ymd(first), ymd(last)]).toEqual([v.first, v.last]);
  });
});

describe("exceptions", () => {
  const series: CalendarEvent = {
    id: "s", title: "Standup", allDay: false, recurrenceRule: "FREQ=WEEKLY",
    startTime: "2026-12-28T17:00:00Z", endTime: "2026-12-28T17:30:00Z",
  };
  const moved = (original: string, start: string): CalendarEvent => ({
    ...series, id: "x", recurrenceRule: null, recurringEventId: "s", originalStartTime: original,
    startTime: start, endTime: start,
  });
  const from = "2027-01-01T08:00:00Z", to = "2027-01-08T07:59:59Z";

  it("shows an occurrence moved in from outside the range", () => {
    expect(starts([series, moved("2026-12-28T17:00:00Z", "2027-01-02T17:00:00Z")], from, to))
      .toEqual(["2027-01-04T17:00:00.000Z", "2027-01-02T17:00:00.000Z"]);
  });

  it("ignores one whose occurrence the series no longer has", () => {
    expect(starts([series, moved("2027-01-06T17:00:00Z", "2027-01-06T17:00:00Z")], from, to))
      .toEqual(["2027-01-04T17:00:00.000Z"]);
  });
});

it("keeps repeating all-day events on their weekday across a clock change", () => {
  const event: CalendarEvent = {
    id: "a", title: "Bins", allDay: true, recurrenceRule: "FREQ=WEEKLY;BYDAY=MO",
    startTime: "2027-03-01T00:00:00Z", endTime: "2027-03-01T23:59:59Z",
  };
  expect(starts([event], "2027-03-01T08:00:00Z", "2027-03-23T06:59:59Z"))
    .toEqual(["01", "08", "15", "22"].map(d => `2027-03-${d}T00:00:00.000Z`));
});

describe("fromWall", () => {
  const wall = (iso: string) => Date.parse(`${iso}Z`);

  it.each(["America/Los_Angeles", "Europe/Berlin", "Asia/Kolkata", "Australia/Lord_Howe"])("inverts toWall in %s", zone => {
    for (let t = Date.parse("2026-01-01T12:00:00Z"); t < Date.parse("2027-01-01"); t += 7 * 3_600_000) {
      const local = toWall(t, zone);
      expect(toWall(fromWall(local, zone), zone)).toBe(local);
    }
  });

  it("moves a skipped time past the gap and takes the first of a repeated one", () => {
    expect(new Date(fromWall(wall("2026-03-08T02:30:00"), tz)).toISOString()).toBe("2026-03-08T10:30:00.000Z");
    expect(new Date(fromWall(wall("2026-11-01T01:30:00"), tz)).toISOString()).toBe("2026-11-01T08:30:00.000Z");
    expect(new Date(fromWall(wall("2026-10-25T02:30:00"), "Europe/Berlin")).toISOString()).toBe("2026-10-25T00:30:00.000Z");
  });
});
