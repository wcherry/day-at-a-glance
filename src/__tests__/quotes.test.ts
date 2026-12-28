import request from "supertest";
import { app } from "../index";
import { forgetQuotes } from "../lib/quoteSources";
import { SETTINGS_KEY } from "../routes/settings";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const TOKEN = "readwise-token-1234";

describe("/api/quotes", () => {
  let values: Record<string, any>;
  let readwise: (url: string) => Response;
  let zen: () => Response;
  let fetchSpy: jest.SpyInstance;
  let logged: jest.SpyInstance;
  const call = (method: "get" | "put" | "delete", path = "") => request(app)[method](`/api/quotes${path}`).set("Authorization", "Bearer t");
  const choose = (sources: string[], more = {}) => { values[SETTINGS_KEY] = { ...values[SETTINGS_KEY], quotes: { on: true, every: 60, sources }, ...more }; };
  const connect = () => call("put", "/readwise").send({ token: ` ${TOKEN} ` });
  const callsTo = (host: string) => fetchSpy.mock.calls.filter(([url]) => String(url).includes(host)).length;

  const book = (more = {}) => ({ title: "t", readable_title: "The Book", author: "Someone", highlights: [
    { text: "A  **bold**\nthought" }, { text: "gone", is_deleted: true }, { text: "dropped", is_discard: true },
    { text: "x".repeat(281) }, { text: "![](picture.png)" },
  ], ...more });

  beforeEach(() => {
    process.env.CREDENTIALS_KEY = "test key";
    forgetQuotes();
    values = {};
    readwise = url => (url.endsWith("/auth/") ? new Response(null, { status: 204 }) : json({ results: [book()], nextPageCursor: null }));
    zen = () => json([{ q: "Be still.", a: "Anon" }]);
    logged = jest.spyOn(console, "error").mockImplementation(() => {});
    fetchSpy = jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input), auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (url.startsWith("https://readwise.io/")) { expect(auth).toBe(`Token ${TOKEN}`); return readwise(url); }
      if (url.startsWith("https://zenquotes.io/")) { expect(auth).toBeUndefined(); return zen(); }
      expect(auth).toBe("Bearer t");
      if (init?.method === "PATCH") Object.assign(values, JSON.parse(init.body as string).values);
      return json({ values });
    });
  });
  afterEach(() => { jest.restoreAllMocks(); delete process.env.CREDENTIALS_KEY; });

  it("needs a session", async () => {
    for (const r of [request(app).get("/api/quotes"), request(app).put("/api/quotes/readwise").send({ token: TOKEN }), request(app).delete("/api/quotes/readwise")]) {
      expect((await r).status).toBe(401);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("gives famous quotes to a user who has chosen nothing", async () => {
    const { body } = await call("get");
    expect(body).toHaveLength(40);
    expect(body.every((q: any) => q.source === "famous" && q.text && q.author && q.work)).toBe(true);
  });

  it("gives none when turned off, and asks nobody for them", async () => {
    choose(["zenquotes"]);
    values[SETTINGS_KEY].quotes.on = false;
    expect((await call("get")).body).toEqual([]);
    expect(callsTo("zenquotes")).toBe(0);
  });

  it("mixes the sources, so that a small one is not drowned out", async () => {
    choose(["famous", "mine", "zenquotes"], { myQuotes: [{ text: "Mine", author: "Me" }] });
    const { body } = await call("get");
    expect(body.slice(0, 3).map((q: any) => q.source).sort()).toEqual(["famous", "mine", "zenquotes"]);
  });

  it("asks ZenQuotes once an hour at most, and doesn't show its notices", async () => {
    choose(["zenquotes"]);
    zen = () => json([{ q: "Too many requests.", a: "zenquotes.io" }]);
    expect((await call("get")).body).toEqual([]);
    expect((await call("get")).body).toEqual([]);
    expect(callsTo("zenquotes")).toBe(1);
    forgetQuotes();
    zen = () => json([{ q: "Be still.", a: "Anon" }]);
    await call("get");
    expect((await call("get")).body).toEqual([{ text: "Be still.", author: "Anon", work: "", source: "zenquotes" }]);
    expect(callsTo("zenquotes")).toBe(2);
  });

  it("connects Readwise, keeping the token sealed and to itself", async () => {
    const res = await connect();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ available: true, connected: true, refused: false });
    expect(values[SETTINGS_KEY].quotes.sources).toEqual(["famous", "readwise"]);
    const settings = await request(app).get("/api/settings").set("Authorization", "Bearer t");
    for (const seen of [values, settings.body, res.body, logged.mock.calls]) expect(JSON.stringify(seen)).not.toContain(TOKEN);
    expect(settings.body).not.toHaveProperty("readwiseToken");
  });

  it("shows highlights that are kept, short enough and in words, from every page", async () => {
    await connect();
    forgetQuotes();
    choose(["readwise"]);
    readwise = url => (url.includes("pageCursor=7") ? json({ results: [book({ readable_title: "", highlights: [{ text: "Second" }] })], nextPageCursor: null })
      : json({ results: [book(), book({ is_deleted: true })], nextPageCursor: 7 }));
    const { body } = await call("get");
    expect(body.map((q: any) => [q.text, q.work]).sort()).toEqual([["A bold thought", "The Book"], ["Second", "t"]]);
    expect((await call("get", "/readwise")).body).toMatchObject({ connected: true, count: 2 });
  });

  it("does not save a token that Readwise refuses or can't check", async () => {
    readwise = () => json({}, 401);
    expect((await connect()).status).toBe(422);
    readwise = () => json({}, 500);
    expect((await connect()).status).toBe(502);
    expect((await call("put", "/readwise").send({ token: "two words" })).status).toBe(400);
    expect(values).toEqual({});
  });

  it("says so when a token stops working, and still gives the other quotes", async () => {
    await connect();
    forgetQuotes();
    choose(["readwise", "mine"], { myQuotes: [{ text: "Mine", author: "" }] });
    readwise = () => json({}, 401);
    expect((await call("get")).body).toHaveLength(1);
    expect((await call("get", "/readwise")).body).toMatchObject({ connected: true, refused: true });
  });

  it("asks for the token again when the server's key has changed", async () => {
    await connect();
    process.env.CREDENTIALS_KEY = "another";
    expect((await call("get", "/readwise")).body).toMatchObject({ connected: true, refused: true });
  });

  it("does not take a token without a key to seal it", async () => {
    delete process.env.CREDENTIALS_KEY;
    expect((await connect()).status).toBe(503);
    expect((await call("get", "/readwise")).body).toMatchObject({ available: false, connected: false });
  });

  it("disconnects, leaving nothing behind and the other settings alone", async () => {
    values[SETTINGS_KEY] = { newsTopics: ["space"] };
    await connect();
    expect((await call("delete", "/readwise")).body).toMatchObject({ connected: false });
    expect(values[SETTINGS_KEY]).toEqual({ newsTopics: ["space"], quotes: { on: true, every: 60, sources: ["famous"] } });
  });
});
