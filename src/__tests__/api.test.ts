import request from "supertest";
import { app } from "../index";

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
  it("returns top-level weather fields", async () => {
    const res = await request(app).get("/api/weather");
    expect(res.status).toBe(200);
    expect(res.body.nowF).toBe(72);
    expect(res.body.highF).toBe(78);
    expect(res.body.lowF).toBe(61);
    expect(res.body.condition).toBe("sunny");
    expect(res.body.location).toBe("Brooklyn, NY");
  });

  it("returns 16 hourly entries", async () => {
    const res = await request(app).get("/api/weather");
    expect(Array.isArray(res.body.hourly)).toBe(true);
    expect(res.body.hourly).toHaveLength(16);
  });

  it("first hourly entry has correct shape", async () => {
    const res = await request(app).get("/api/weather");
    const first = res.body.hourly[0];
    expect(first.h).toBe(7);
    expect(first.f).toBe(62);
    expect(first.cond).toBe("clear");
    expect(first.pop).toBe(0);
  });

  it("returns 3 three-day forecast entries", async () => {
    const res = await request(app).get("/api/weather");
    expect(Array.isArray(res.body.threeDay)).toBe(true);
    expect(res.body.threeDay).toHaveLength(3);
  });
});

// ─── Calendar ─────────────────────────────────────────────────────────────────

describe("GET /api/calendar", () => {
  it("returns exactly 5 days", async () => {
    const res = await request(app).get("/api/calendar");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
  });

  it("first day is Today, Tuesday May 12", async () => {
    const res = await request(app).get("/api/calendar");
    const today = res.body[0];
    expect(today.label).toBe("Today");
    expect(today.dayName).toBe("Tuesday");
    expect(today.date).toBe(12);
    expect(today.month).toBe("May");
  });

  it("today has 7 events", async () => {
    const res = await request(app).get("/api/calendar");
    expect(res.body[0].events).toHaveLength(7);
  });

  it("today's first event is Standup at 9 on Zoom", async () => {
    const res = await request(app).get("/api/calendar");
    const standup = res.body[0].events[0];
    expect(standup.title).toBe("Standup");
    expect(standup.start).toBe(9);
    expect(standup.end).toBe(9.5);
    expect(standup.loc).toBe("Zoom");
    expect(standup.color).toBe("blue");
  });

  it("saturday is last and has 2 events", async () => {
    const res = await request(app).get("/api/calendar");
    const sat = res.body[4];
    expect(sat.label).toBe("Sat");
    expect(sat.events).toHaveLength(2);
  });
});

// ─── Tasks ────────────────────────────────────────────────────────────────────

describe("GET /api/tasks", () => {
  it("returns 8 tasks initially", async () => {
    const res = await request(app).get("/api/tasks");
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(8);
  });

  it("task 1 is overdue", async () => {
    const res = await request(app).get("/api/tasks");
    const t = res.body.find((x: { id: number }) => x.id === 1);
    expect(t.priority).toBe("overdue");
    expect(t.done).toBe(false);
  });

  it("task 8 (water plants) is done", async () => {
    const res = await request(app).get("/api/tasks");
    const t = res.body.find((x: { id: number }) => x.id === 8);
    expect(t.done).toBe(true);
  });
});

describe("POST /api/tasks", () => {
  it("creates a task and returns 201", async () => {
    const res = await request(app)
      .post("/api/tasks")
      .send({ title: "Test task", due: "Fri", priority: "normal" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Test task");
    expect(res.body.id).toBeGreaterThan(8);
    expect(res.body.done).toBe(false);
  });

  it("returns 400 when title is missing", async () => {
    const res = await request(app)
      .post("/api/tasks")
      .send({ due: "Mon" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe("PATCH /api/tasks/:id", () => {
  it("marks a task done", async () => {
    const res = await request(app)
      .patch("/api/tasks/1")
      .send({ done: true });
    expect(res.status).toBe(200);
    expect(res.body.done).toBe(true);
  });

  it("returns 404 for unknown id", async () => {
    const res = await request(app)
      .patch("/api/tasks/9999")
      .send({ done: true });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/tasks/:id", () => {
  it("deletes a task and returns 204", async () => {
    // First create a task to delete
    const create = await request(app)
      .post("/api/tasks")
      .send({ title: "To be deleted" });
    const id = create.body.id;

    const del = await request(app).delete(`/api/tasks/${id}`);
    expect(del.status).toBe(204);
    expect(del.body).toEqual({});
  });
});

// ─── Alarms ───────────────────────────────────────────────────────────────────

describe("GET /api/alarms", () => {
  it("returns 2 alarms", async () => {
    const res = await request(app).get("/api/alarms");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  it("first alarm is Wake up at 06:30", async () => {
    const res = await request(app).get("/api/alarms");
    expect(res.body[0].time).toBe("06:30");
    expect(res.body[0].label).toBe("Wake up");
    expect(res.body[0].enabled).toBe(true);
  });
});

// ─── Notifications ────────────────────────────────────────────────────────────

describe("GET /api/notifications", () => {
  it("returns 5 notifications", async () => {
    const res = await request(app).get("/api/notifications");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
  });

  it("first notification is from Slack", async () => {
    const res = await request(app).get("/api/notifications");
    expect(res.body[0].src).toBe("Slack");
    expect(res.body[0].time).toBe("12m");
  });
});

// ─── News ─────────────────────────────────────────────────────────────────────

describe("GET /api/news", () => {
  it("returns 12 news items", async () => {
    const res = await request(app).get("/api/news");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(12);
  });

  it("first item is from Reuters", async () => {
    const res = await request(app).get("/api/news");
    expect(res.body[0].src).toBe("Reuters");
    expect(res.body[0].category).toBe("World");
  });

  it("last item is from Eater", async () => {
    const res = await request(app).get("/api/news");
    expect(res.body[11].src).toBe("Eater");
    expect(res.body[11].category).toBe("Food");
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
