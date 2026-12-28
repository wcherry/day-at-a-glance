process.env.NEWS_API_KEY = "k";
import request from "supertest";
import type { Express } from "express";
import { FRESH_MS, mix, type Story } from "../lib/newsFeed";

// Loaded after the key is set, which the route reads once.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const app: Express = require("../index").app;

const story = (topic: string, uuid: string, hour: number): Story =>
  ({ topic, article: { uuid, title: uuid, published_at: `2026-01-01T${String(hour).padStart(2, "0")}:00:00Z` } });

describe("mix", () => {
  it("gives each topic its share, newest first, with no story twice", () => {
    const busy = [story("a", "a1", 23), story("a", "a2", 22), story("a", "a3", 21)];
    const quiet = [story("b", "a1", 23), story("b", "b1", 1)];
    expect(mix([busy, quiet], 3).map(s => s.article.uuid)).toEqual(["a1", "a2", "b1"]);
    expect(mix([], 3)).toEqual([]);
  });
});

describe("GET /api/news", () => {
  let fetchSpy: jest.SpyInstance;
  const asked = () => fetchSpy.mock.calls.map(([url]) => new URL(url).searchParams.get("topic"));
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchSpy = jest.spyOn(global, "fetch").mockImplementation(async (url) => {
      const topic = new URL(String(url)).searchParams.get("topic")!;
      if (topic === "golf") return new Response("{}", { status: 400 });
      return new Response(JSON.stringify({ data: [story(topic, `${topic}-1`, 5).article] }));
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it("asks for one topic at a time, and only once while fresh", async () => {
    const res = await request(app).get("/api/news?topics=space,personal%20finance");
    expect(res.body.map((n: { category: string }) => n.category).sort()).toEqual(["personal finance", "space"]);
    expect(asked()).toEqual(["space", "personal finance"]);
    await request(app).get("/api/news?topics=space");
    await request(app).get("/api/news");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("shows the topics that load when one does not", async () => {
    const res = await request(app).get("/api/news?topics=golf,music");
    expect(res.body.map((n: { uuid: string }) => n.uuid)).toEqual(["music-1"]);
    expect((await request(app).get("/api/news?topics=golf")).status).toBe(502);
  });

  it("asks again when told it was too fast", async () => {
    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ retry_after_ms: 20 }), { status: 429 }));
    expect((await request(app).get("/api/news?topics=tennis")).body).toHaveLength(1);
    expect(asked()).toEqual(["tennis", "tennis"]);
  });

  it("asks for a story's details once, and then knows its picture", async () => {
    const [{ uuid, thumbnail }] = (await request(app).get("/api/news?topics=movies")).body;
    expect(thumbnail).toBeUndefined();
    fetchSpy.mockClear();
    fetchSpy.mockImplementation(async () => new Response(JSON.stringify({ data: { uuid, thumbnail: "https://x.test/a.jpg", body: "b" } })));
    const both = await Promise.all([request(app).get(`/api/news/${uuid}`), request(app).get(`/api/news/${uuid}`)]);
    for (const res of both) expect(res.body.data.body).toBe("b");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect((await request(app).get("/api/news?topics=movies")).body[0].thumbnail).toBe("https://x.test/a.jpg");
  });

  it("does not remember details that failed, or ask for an id that can't be one", async () => {
    fetchSpy.mockResolvedValueOnce(new Response("{}", { status: 404 }));
    expect((await request(app).get("/api/news/gone")).status).toBe(502);
    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ data: { thumbnail: null } })));
    expect((await request(app).get("/api/news/gone")).status).toBe(200);
    fetchSpy.mockClear();
    expect((await request(app).get("/api/news/a%2Fb")).status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back on older stories when a refresh fails", async () => {
    await request(app).get("/api/news?topics=food");
    const later = Date.now() + FRESH_MS + 1000;
    jest.spyOn(Date, "now").mockReturnValue(later);
    fetchSpy.mockRejectedValue(new TypeError("fetch failed"));
    expect((await request(app).get("/api/news?topics=food")).body).toHaveLength(1);
  });

  it("refuses topics that are not on the list, and lists those that are", async () => {
    expect((await request(app).get("/api/news?topics=nonsense")).status).toBe(400);
    expect((await request(app).get("/api/news?topics=")).status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
    const { body } = await request(app).get("/api/news/topics");
    expect(body.max).toBe(5);
    expect(body.topics).toContain("space");
  });
});
