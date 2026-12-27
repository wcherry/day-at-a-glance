import request from "supertest";
import { app } from "../index";

describe("when the Neutrino API is unavailable", () => {
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, "fetch").mockRejectedValue(new TypeError("fetch failed"));
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const cases: Array<["get" | "post" | "patch" | "delete", string]> = [
    ["get", "/api/tasks"],
    ["post", "/api/tasks"],
    ["patch", "/api/tasks/abc"],
    ["delete", "/api/tasks/abc"],
    ["get", "/api/calendar"],
    ["post", "/api/auth/login"],
    ["post", "/api/auth/refresh"],
  ];

  it.each(cases)("%s %s returns a JSON 502", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(502);
    expect(res.body.error).toBeDefined();
  });

  it("returns 502 when a successful upstream response is not JSON", async () => {
    fetchSpy.mockResolvedValue(new Response("<html>", { status: 200 }));
    const res = await request(app).get("/api/tasks");
    expect(res.status).toBe(502);
  });

  it("still reports malformed request JSON as a 400", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad");
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
