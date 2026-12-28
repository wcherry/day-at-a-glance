import request from "supertest";
import { app } from "../index";
import { SETTINGS_KEY } from "../routes/settings";

const QUOTES = { on: true, every: 60, sources: ["famous"] };
const DEFAULTS = { newsTopics: ["personal finance"], quotes: QUOTES, myQuotes: [] };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("/api/settings", () => {
  // One user's preferences, as Neutrino keeps them.
  let values: Record<string, unknown>;
  let fetchSpy: jest.SpyInstance;
  const get = () => request(app).get("/api/settings").set("Authorization", "Bearer t");
  const patch = (body: object) => request(app).patch("/api/settings").set("Authorization", "Bearer t").send(body);

  beforeEach(() => {
    values = { "appearance.theme": "dark" };
    jest.spyOn(console, "error").mockImplementation(() => {});
    fetchSpy = jest.spyOn(global, "fetch").mockImplementation(async (url, init) => {
      expect(url).toBe("https://www.getneutrino.app/api/v1/preferences");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer t");
      if (init?.method === "PATCH") Object.assign(values, JSON.parse(init.body as string).values);
      return json({ values, vault: null });
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it("gives defaults to a user who has saved nothing, and no other preferences", async () => {
    expect((await get()).body).toEqual(DEFAULTS);
  });

  it("gives one device what another saved", async () => {
    expect((await patch({ newsTopics: ["space", "science"] })).body).toEqual({ ...DEFAULTS, newsTopics: ["space", "science"] });
    expect((await get()).body).toEqual({ ...DEFAULTS, newsTopics: ["space", "science"] });
    expect(values["appearance.theme"]).toBe("dark");
  });

  it("keeps fields it doesn't know, and clears one given null", async () => {
    values[SETTINGS_KEY] = { newsTopics: ["space"], later: 1 };
    expect((await patch({ newsTopics: null })).body).toEqual(DEFAULTS);
    expect(values[SETTINGS_KEY]).toEqual({ later: 1 });
  });

  it("falls back when what is stored is no longer valid", async () => {
    values[SETTINGS_KEY] = { newsTopics: ["retired topic"] };
    expect((await get()).body).toEqual(DEFAULTS);
  });

  it.each<{ body: object }>([
    { body: {} }, { body: { newsTopics: [] } }, { body: { newsTopics: ["nonsense"] } },
    { body: { newsTopics: ["space", "space"] } }, { body: { newsTopics: "space" } },
    { body: { newsTopics: ["space", "science", "tv", "food", "golf", "music"] } },
    { body: { quotes: { ...QUOTES, every: 1 } } }, { body: { quotes: { ...QUOTES, sources: ["famous", "famous"] } } },
    { body: { quotes: { ...QUOTES, sources: ["nowhere"] } } }, { body: { quotes: { ...QUOTES, extra: 1 } } },
    { body: { myQuotes: [{ text: " ", author: "" }] } }, { body: { myQuotes: [{ text: "x".repeat(281), author: "" }] } },
    { body: { myQuotes: Array(51).fill({ text: "x", author: "" }) } },
    { body: { myQuotes: Array(50).fill({ text: "x".repeat(250), author: "" }) } },
    { body: { readwiseToken: "x" } }, { body: { other: 1 } }, { body: { toString: 1 } },
  ])("refuses $body without calling Neutrino", async ({ body }) => {
    expect((await patch(body)).status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("needs a session, and passes on that one has expired", async () => {
    expect((await request(app).get("/api/settings")).status).toBe(401);
    fetchSpy.mockResolvedValue(json({}, 401));
    expect((await get()).status).toBe(401);
    expect((await patch({ newsTopics: ["space"] })).status).toBe(401);
  });

  it("answers 502, not 400, when Neutrino does not know the key yet", async () => {
    fetchSpy.mockImplementation(async (_url, init) => (init?.method === "PATCH" ? json({ error: "Unknown" }, 400) : json({ values })));
    expect((await patch({ newsTopics: ["space"] })).status).toBe(502);
  });
});
