import request from "supertest";
import { app } from "../index";

const NEUTRINO = "https://www.getneutrino.app/api/v1";
const NEW_YORK = "America/New_York";

let fetchSpy: jest.SpyInstance;

beforeEach(() => {
  // Tuesday May 12, 10pm in New York, but already Wednesday May 13 in UTC.
  // Only Date is faked; supertest needs real timers.
  jest.useFakeTimers({
    now: new Date("2026-05-13T02:00:00Z"),
    doNotFake: [
      "hrtime", "nextTick", "performance", "queueMicrotask", "setImmediate", "clearImmediate",
      "setInterval", "clearInterval", "setTimeout", "clearTimeout",
    ],
  });
  // No test may reach a live service; those that need a response call mockUpstream.
  fetchSpy = jest.spyOn(global, "fetch").mockRejectedValue(new Error("Unexpected network call"));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function mockUpstream(body: unknown, status = 200) {
  fetchSpy.mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

function upstreamCall(): { url: URL; init: RequestInit } {
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  const [url, init] = fetchSpy.mock.calls[0];
  return { url: new URL(url), init };
}

// ─── Health ───────────────────────────────────────────────────────────────────

describe("GET /api/health", () => {
  it("returns ok:true and an ISO timestamp", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.ts).toBe("string");
    expect(new Date(res.body.ts).toISOString()).toBe(res.body.ts);
  });
});

// ─── Weather ──────────────────────────────────────────────────────────────────

describe("GET /api/weather", () => {
  const POINT = { lat: "40.7", lon: "-74" };
  const getWeather = (query: object = POINT) => request(app).get("/api/weather").query({ tz: NEW_YORK, ...query });

  const hour = (i: number) => ({
    startTime: new Date(Date.parse("2026-05-13T02:00:00Z") + i * 3_600_000).toISOString(),
    temperature: 60 + i, windSpeed: "5 mph", shortForecast: "Partly Cloudy",
    relativeHumidity: { value: 55 }, probabilityOfPrecipitation: { value: null },
  });
  const halfDay = (day: number, isDaytime: boolean) => ({
    name: isDaytime ? "Day" : "Night", isDaytime, temperature: isDaytime ? 75 : 50, shortForecast: "Sunny",
    startTime: `2026-05-${day}T${isDaytime ? "10" : "22"}:00:00Z`,
  });

  const alert = (properties: object) => ({ properties: {
    event: "Flood Warning", severity: "Severe", urgency: "Expected", messageType: "Alert",
    onset: "2026-05-12T20:00:00-04:00", ends: "2026-05-13T08:00:00-04:00", ...properties,
  } });

  function mockNoaa(status = 200, { shortForecast = "Partly Cloudy", alerts = [] as object[] | null } = {}) {
    fetchSpy.mockImplementation(async (url: string) => {
      if (url.includes("/alerts/")) {
        if (!alerts) throw new TypeError("fetch failed");
        return new Response(JSON.stringify({ features: alerts }), { status });
      }
      const properties = url.endsWith("/hourly") ? { periods: Array.from({ length: 30 }, (_, i) => ({ ...hour(i), shortForecast })) }
        : url.endsWith("/forecast") ? { periods: [13, 14, 15, 16].flatMap(d => [halfDay(d, true), halfDay(d, false)]) }
        : {
          forecast: "https://api.weather.gov/forecast", forecastHourly: "https://api.weather.gov/hourly",
          astronomicalData: { sunrise: "2026-05-12T05:42:31-04:00", sunset: "2026-05-12T20:06:10-04:00" },
          relativeLocation: { properties: { city: "Hoboken", state: "NJ" } },
        };
      return new Response(JSON.stringify({ properties }), { status });
    });
  }

  it("returns the forecast for the place asked about", async () => {
    mockNoaa();
    const res = await getWeather();
    expect(fetchSpy.mock.calls[0][0]).toBe("https://api.weather.gov/points/40.7,-74");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ nowF: 60, highF: 83, lowF: 60, condition: "partly", location: "Hoboken, NJ", wind: 5 });
    expect(res.body.hourly).toHaveLength(16);
    expect(res.body.hourly[0]).toEqual({ h: 22, f: 60, cond: "partly", pop: 0 });
    expect(res.body.threeDay).toHaveLength(3);
    expect(res.body.threeDay[0]).toEqual({ day: "Wed", highF: 75, lowF: 50, cond: "sunny" });
  });

  it.each([
    ["Snow Showers Likely", "snow"], ["Rain And Snow", "snow"], ["Chance Sleet", "snow"], ["Slight Chance Rain", "rain"],
    ["Rain Showers", "rain"], ["Mostly Cloudy", "cloudy"],
  ])("shows %s as %s", async (shortForecast, cond) => {
    mockNoaa(200, { shortForecast });
    expect((await getWeather()).body.condition).toBe(cond);
  });

  it("gives sunrise and sunset on the caller's clock", async () => {
    mockNoaa();
    expect((await getWeather()).body).toMatchObject({ sunrise: 5.7, sunset: 20.1 });
    expect((await getWeather({ ...POINT, tz: "America/Chicago" })).body).toMatchObject({ sunrise: 4.7, sunset: 19.1 });
  });

  it("gives the alerts that matter, the worst first and each once", async () => {
    mockNoaa(200, { alerts: [
      alert({ event: "Wind Advisory", severity: "Moderate", ends: null }),
      alert({}), alert({ onset: "2026-05-14T00:00:00Z" }),
      alert({ event: "Tornado Warning", severity: "Extreme" }),
      alert({ event: "Small Craft Advisory", severity: "Minor" }),
      alert({ event: "Heat Advisory", ends: "2026-05-13T01:59:00Z" }),
      alert({ event: "Dust Storm Warning", urgency: "Past" }), alert({ event: "Freeze Warning", messageType: "Cancel" }),
    ] });
    const { alerts } = (await getWeather()).body;
    expect(fetchSpy.mock.calls.map(c => c[0])).toContain("https://api.weather.gov/alerts/active?status=actual&point=40.7,-74");
    expect(alerts.map((a: { event: string }) => a.event)).toEqual(["Tornado Warning", "Flood Warning", "Wind Advisory"]);
    expect(alerts[1]).toEqual({ event: "Flood Warning", severity: "severe", onset: "2026-05-13T00:00:00.000Z", ends: "2026-05-13T12:00:00.000Z" });
    expect(alerts[2].ends).toBeNull();
  });

  it("still gives the forecast when alerts can't be loaded, and says so", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockNoaa(200, { alerts: null });
    const res = await getWeather();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ nowF: 60, alerts: null });
  });

  it.each([{}, { lat: "40.7" }, { lat: "x", lon: "-74" }, { lat: "91", lon: "0" }])("answers 400 without a usable place: %j", async place => {
    const res = await getWeather(place);
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([[404, 404], [500, 502]])("makes up no weather when NOAA answers %i, and answers %i", async (upstream, status) => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockNoaa(upstream);
    const res = await getWeather();
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it("answers 502 when NOAA can't be reached", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const res = await getWeather();
    expect(res.status).toBe(502);
    expect(res.body.nowF).toBeUndefined();
  });
});

// ─── Signing in ───────────────────────────────────────────────────────────────

describe("POST /api/auth/login", () => {
  const signIn = (body: object) => request(app).post("/api/auth/login").send(body);

  it("says when the account needs a two-factor code", async () => {
    mockUpstream({ requiresTwoFactor: true });
    const res = await signIn({ email: "a@example.com", password: "p" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ requiresTwoFactor: true });
  });

  it("sends the code on, and returns the session", async () => {
    mockUpstream({ accessToken: "t", refreshToken: "r" });
    const body = { email: "a@example.com", password: "p", totpCode: "123456" };
    const res = await signIn(body);
    expect(JSON.parse(upstreamCall().init.body as string)).toEqual(body);
    expect(res.body).toMatchObject({ token: "t", refresh_token: "r" });
  });
});

// ─── Calendar ─────────────────────────────────────────────────────────────────

describe("GET /api/calendar", () => {
  const event = (overrides: object) => ({
    id: "e1", title: "Standup", allDay: false, location: "Zoom", attendees: [], source: "local",
    startTime: "2026-05-12T13:00:00Z", endTime: "2026-05-12T13:30:00Z",
    ...overrides,
  });
  const getCalendar = (tz = NEW_YORK) =>
    request(app).get("/api/calendar").query({ tz }).set("Authorization", "Bearer abc");

  it("requests seven local days from Neutrino with the caller's token", async () => {
    mockUpstream({ events: [] });
    await getCalendar();

    const { url, init } = upstreamCall();
    expect(url.origin + url.pathname).toBe(`${NEUTRINO}/calendar/events`);
    expect(url.searchParams.get("from")).toBe("2026-05-12T04:00:00.000Z");
    expect(url.searchParams.get("to")).toBe("2026-05-19T03:59:59.999Z");
    expect(url.searchParams.get("exceptions")).toBe("true");
    expect(init.headers).toMatchObject({ Authorization: "Bearer abc" });
  });

  it("returns seven labelled days starting from today in the caller's timezone", async () => {
    mockUpstream({ events: [] });
    const res = await getCalendar();

    expect(res.status).toBe(200);
    expect(res.body.map((d: { label: string }) => d.label))
      .toEqual(["Today", "Tomorrow", "Thu", "Fri", "Sat", "Sun", "Mon"]);
    expect(res.body[0]).toEqual({ label: "Today", dayName: "Tuesday", date: 12, month: "May", events: [] });
  });

  it("falls back to UTC for an unknown timezone", async () => {
    mockUpstream({ events: [] });
    const res = await getCalendar("Not/AZone");
    expect(res.body[0]).toMatchObject({ dayName: "Wednesday", date: 13 });
  });

  it("maps events to local decimal hours on their local day", async () => {
    mockUpstream({ events: [
      event({}),
      // 01:00 UTC on the 14th is still the evening of the 13th in New York
      event({ title: "Dinner", location: null, startTime: "2026-05-14T01:00:00Z", endTime: "2026-05-14T02:15:00Z" }),
    ] });
    const res = await getCalendar();

    expect(res.body[0].events).toEqual([
      { title: "Standup", start: 9, end: 9.5, allDay: false, loc: "Zoom", color: expect.any(String) },
    ]);
    expect(res.body[1].events).toEqual([
      { title: "Dinner", start: 21, end: 22.25, allDay: false, loc: "", color: expect.any(String) },
    ]);
  });

  const titlesByDay = (body: Array<{ events: Array<{ title: string }> }>) =>
    body.map(day => day.events.map(e => e.title));

  it("shows a repeating event that began before the range on each of its days", async () => {
    mockUpstream({ events: [event({
      startTime: "2026-01-05T14:00:00Z", endTime: "2026-01-05T14:30:00Z",
      recurrenceRule: "FREQ=WEEKLY;BYDAY=MO,WE,FR",
    })] });
    const res = await getCalendar();
    expect(titlesByDay(res.body)).toEqual([[], ["Standup"], [], ["Standup"], [], [], ["Standup"]]);
    // 9am in January is still 9am after the clocks change
    expect(res.body[1].events[0]).toMatchObject({ start: 9, end: 9.5 });
  });

  it("applies cancelled and moved occurrences", async () => {
    const exception = (id: string, day: string, overrides: object) => event({
      id, recurringEventId: "e1", originalStartTime: `${day}T13:00:00Z`,
      startTime: `${day}T13:00:00Z`, endTime: `${day}T13:30:00Z`, cancelled: false, ...overrides,
    });
    mockUpstream({ events: [
      event({ recurrenceRule: "FREQ=DAILY;COUNT=4" }),
      exception("x1", "2026-05-13", { cancelled: true }),
      exception("x2", "2026-05-14", {
        title: "Planning", startTime: "2026-05-15T18:00:00Z", endTime: "2026-05-15T19:00:00Z",
      }),
    ] });
    const res = await getCalendar();
    expect(titlesByDay(res.body)).toEqual([["Standup"], [], [], ["Standup", "Planning"], [], [], []]);
  });

  it.each([NEW_YORK, "Asia/Tokyo"])("shows all-day events first, on their own dates, in %s", async tz => {
    mockUpstream({ events: [
      event({}),
      event({ title: "Trip", allDay: true, startTime: "2026-05-13T00:00:00Z", endTime: "2026-05-14T23:59:59Z" }),
    ] });
    const res = await getCalendar(tz);
    const tripDates = res.body
      .filter((d: { events: Array<{ title: string }> }) => d.events[0]?.title === "Trip")
      .map((d: { date: number }) => d.date);
    expect(tripDates).toEqual([13, 14]);
  });

  it("splits an overnight event across both days", async () => {
    mockUpstream({ events: [event({
      title: "Night shift", startTime: "2026-05-13T02:00:00Z", endTime: "2026-05-13T10:00:00Z",
    })] });
    const res = await getCalendar();
    expect(res.body[0].events[0]).toMatchObject({ start: 22, end: 24 });
    expect(res.body[1].events[0]).toMatchObject({ start: 0, end: 6 });
  });

  it("returns seven different days in the week the clocks go back", async () => {
    jest.setSystemTime(new Date("2026-10-30T16:00:00Z"));
    mockUpstream({ events: [] });
    const res = await getCalendar();
    expect(res.body.map((d: { date: number }) => d.date)).toEqual([30, 31, 1, 2, 3, 4, 5]);
  });

  it("sorts each day's events by start time", async () => {
    mockUpstream({ events: [
      event({ title: "Late", startTime: "2026-05-12T20:00:00Z", endTime: "2026-05-12T21:00:00Z" }),
      event({ title: "Early" }),
    ] });
    const res = await getCalendar();
    expect(res.body[0].events.map((e: { title: string }) => e.title)).toEqual(["Early", "Late"]);
  });

  it("passes through an upstream 401 so the client can refresh its token", async () => {
    mockUpstream({ error: "unauthorized" }, 401);
    const res = await getCalendar();
    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
  });
});

// ─── Tasks ────────────────────────────────────────────────────────────────────

const neutrinoTask = (overrides: object = {}) => ({
  id: "t1", title: "Water plants", done: false, dueDate: null, notes: null, position: 0,
  createdAt: "2026-05-01T00:00:00Z", updatedAt: "2026-05-01T00:00:00Z",
  ...overrides,
});

describe("GET /api/tasks", () => {
  it("forwards the caller's token and returns mapped tasks", async () => {
    mockUpstream([neutrinoTask({ done: true })]);
    const res = await request(app).get("/api/tasks").set("Authorization", "Bearer abc");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: "t1", title: "Water plants", done: true, due: "", dueDate: null, priority: "normal", position: 0 }]);
    const { url, init } = upstreamCall();
    expect(url.href).toBe(`${NEUTRINO}/calendar/tasks`);
    expect(init.headers).toMatchObject({ Authorization: "Bearer abc" });
  });

  it("forwards listId", async () => {
    mockUpstream([]);
    await request(app).get("/api/tasks").query({ listId: "a&b" });
    expect(upstreamCall().url.searchParams.get("listId")).toBe("a&b");
  });

  it.each([
    ["2026-05-10", "May 10", "overdue"],
    ["2026-05-11", "Yesterday", "overdue"],
    ["2026-05-12", "Today", "important"],
    ["2026-05-13", "Tomorrow", "normal"],
    ["2026-05-20", "May 20", "normal"],
  ])("a task due %s is shown as %s with %s priority", async (dueDate, due, priority) => {
    mockUpstream([neutrinoTask({ dueDate })]);
    const res = await request(app).get("/api/tasks").query({ tz: NEW_YORK });
    expect(res.body[0]).toMatchObject({ due, priority });
  });

  it("reads a due time as a moment in the caller's timezone", async () => {
    // Already the 13th in UTC, but 11pm on the 12th in New York
    mockUpstream([neutrinoTask({ dueDate: "2026-05-13T03:00:00Z", dueHasTime: true })]);
    const res = await request(app).get("/api/tasks").query({ tz: NEW_YORK });
    expect(res.body[0]).toMatchObject({ due: "Today", dueDate: "2026-05-12", priority: "important" });
  });

  it("passes through an upstream 401 so the client can refresh its token", async () => {
    mockUpstream({ error: "unauthorized" }, 401);
    const res = await request(app).get("/api/tasks");
    expect(res.status).toBe(401);
  });
});

describe("POST /api/tasks", () => {
  it("forwards the body and returns the created task with 201", async () => {
    mockUpstream(neutrinoTask({ title: "Test task", dueDate: "2026-05-12" }), 201);
    const body = { title: "Test task", dueDate: "2026-05-12" };
    const res = await request(app).post("/api/tasks").query({ tz: NEW_YORK }).send(body);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: "t1", title: "Test task", done: false, due: "Today", dueDate: "2026-05-12", priority: "important", position: 0 });
    const { url, init } = upstreamCall();
    expect(url.href).toBe(`${NEUTRINO}/calendar/tasks`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(body);
  });

  it("passes through an upstream validation error", async () => {
    mockUpstream({ error: "title is required" }, 400);
    const res = await request(app).post("/api/tasks").send({ dueDate: null });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe("POST /api/tasks/reorder", () => {
  it("forwards the order", async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));
    const res = await request(app).post("/api/tasks/reorder").set("Authorization", "Bearer abc").send({ taskIds: ["t2", "t1"] });

    expect(res.status).toBe(204);
    const { url, init } = upstreamCall();
    expect(url.href).toBe(`${NEUTRINO}/calendar/tasks/reorder`);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ Authorization: "Bearer abc" });
    expect(JSON.parse(init.body as string)).toEqual({ taskIds: ["t2", "t1"] });
  });

  it("passes through an upstream error", async () => {
    mockUpstream({ error: "not found" }, 404);
    const res = await request(app).post("/api/tasks/reorder").send({ taskIds: ["gone"] });
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/tasks/:id", () => {
  it("forwards the change and returns the updated task", async () => {
    mockUpstream(neutrinoTask({ done: true }));
    const res = await request(app).patch("/api/tasks/t1").send({ done: true });

    expect(res.status).toBe(200);
    expect(res.body.done).toBe(true);
    const { url, init } = upstreamCall();
    expect(url.href).toBe(`${NEUTRINO}/calendar/tasks/t1`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ done: true });
  });

  it("returns 404 for an unknown id", async () => {
    mockUpstream({ error: "not found" }, 404);
    const res = await request(app).patch("/api/tasks/missing").send({ done: true });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/tasks/:id", () => {
  it.each([
    ["deleted", 200],
    ["already gone", 404],
  ])("returns 204 when the task is %s", async (_case, upstreamStatus) => {
    mockUpstream({}, upstreamStatus);
    const res = await request(app).delete("/api/tasks/t1");

    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    const { url, init } = upstreamCall();
    expect(url.href).toBe(`${NEUTRINO}/calendar/tasks/t1`);
    expect(init.method).toBe("DELETE");
  });

  it("passes through other upstream errors", async () => {
    mockUpstream({ error: "forbidden" }, 403);
    const res = await request(app).delete("/api/tasks/t1");
    expect(res.status).toBe(403);
  });
});

// ─── News ─────────────────────────────────────────────────────────────────────

describe("GET /api/news", () => {
  it("returns 503 when NEWS_API_KEY is not set", async () => {
    const res = await request(app).get("/api/news");
    expect(res.status).toBe(503);
    expect(res.body.error).toBeDefined();
  });
});

// ─── Gallery ──────────────────────────────────────────────────────────────────

describe("GET /api/gallery", () => {
  it("returns 6 gallery items", async () => {
    const res = await request(app).get("/api/gallery");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(6);
  });

  it("first item is alpine with a css gradient", async () => {
    const res = await request(app).get("/api/gallery");
    const alpine = res.body[0];
    expect(alpine.id).toBe("alpine");
    expect(alpine.label).toBe("Alpine dawn");
    expect(alpine.css).toContain("linear-gradient");
    expect(typeof alpine.tint).toBe("string");
  });

  it("all items have id, label, css, tint", async () => {
    const res = await request(app).get("/api/gallery");
    for (const item of res.body) {
      expect(item.id).toBeDefined();
      expect(item.label).toBeDefined();
      expect(item.css).toBeDefined();
      expect(item.tint).toBeDefined();
    }
  });
});

// ─── 404 ──────────────────────────────────────────────────────────────────────

describe("Unknown routes", () => {
  it("returns 404 for unrecognised path", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
  });
});
