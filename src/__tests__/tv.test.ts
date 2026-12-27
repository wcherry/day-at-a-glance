import request from "supertest";
import { app } from "../index";
import { PAIRING_MS } from "../routes/tv";

const SESSION = { accessToken: "access", refreshToken: "refresh", requiresTwoFactor: false };
let fetchSpy: jest.SpyInstance;

beforeEach(() => {
  fetchSpy = jest.spyOn(global, "fetch").mockRejectedValue(new Error("Unexpected network call"));
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const upstream = (body: unknown, status = 200) =>
  fetchSpy.mockImplementation(async () => new Response(JSON.stringify(body), { status }));

async function offer(deviceName: unknown = "LG OLED77C4PUA") {
  const res = await request(app).post("/api/tv/pairings").send({ deviceName });
  expect(res.status).toBe(201);
  return res.body as { code: string; secret: string };
}
const login = (code: string, extra = {}) =>
  request(app).post(`/api/tv/pairings/${code}/login`).send({ email: "someone", password: "pw", ...extra });
const claim = (code: string, secret: unknown) => request(app).post(`/api/tv/pairings/${code}/claim`).send({ secret });

describe("signing a TV in", () => {
  it("hands the session to the TV once, and never to the phone", async () => {
    upstream(SESSION);
    const { code, secret } = await offer();
    expect((await claim(code, secret)).status).toBe(202);

    const phone = await login(code);
    expect(phone.body).toEqual({ ok: true });
    expect(fetchSpy.mock.calls[0][1].headers["X-Device-Name"]).toBe("LG OLED77C4PUA (Day at a Glance)");

    const tv = await claim(code, secret);
    expect(tv.body).toEqual({ token: "access", refresh_token: "refresh", email: "someone" });
    expect((await claim(code, secret)).status).toBe(404);
  });

  it("refuses the session to anyone without the TV's secret", async () => {
    upstream(SESSION);
    const { code, secret } = await offer();
    await login(code);
    for (const wrong of [undefined, "", "é".repeat(64), "0".repeat(64)]) expect((await claim(code, wrong)).status).toBe(403);
    expect((await claim(code, secret)).status).toBe(200);
  });

  it("does not reveal the secret to the phone", async () => {
    const { code } = await offer();
    expect((await request(app).get(`/api/tv/pairings/${code}`)).body).toEqual({ deviceName: "LG OLED77C4PUA" });
  });

  it("asks for a two-factor code, then passes it on", async () => {
    const { code, secret } = await offer();
    upstream({ requiresTwoFactor: true });
    expect((await login(code)).body).toEqual({ requiresTwoFactor: true });
    expect((await claim(code, secret)).status).toBe(202);
    upstream(SESSION);
    expect((await login(code, { totpCode: "123456" })).body).toEqual({ ok: true });
    expect(JSON.parse(fetchSpy.mock.calls[1][1].body).totpCode).toBe("123456");
  });

  it("allows another try after a wrong password", async () => {
    const { code } = await offer();
    upstream({ error: { code: "UNAUTHORIZED", message: "Invalid credentials" } }, 401);
    const res = await login(code);
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Invalid credentials");
    upstream(SESSION);
    expect((await login(code)).status).toBe(200);
    expect((await login(code)).status).toBe(409);
  });

  it("forgets an expired code and ends a session nobody collected", async () => {
    upstream(SESSION);
    const { code, secret } = await offer();
    await login(code);
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + PAIRING_MS + 1);
    expect((await claim(code, secret)).status).toBe(404);
    const [url, init] = fetchSpy.mock.calls[1];
    expect(url).toMatch(/\/oauth\/revoke$/);
    expect(String(init.body)).toBe("token=refresh");
  });

  it("cleans up odd device names", async () => {
    const { code } = await offer({ not: "text" });
    expect((await request(app).get(`/api/tv/pairings/${code}`)).body.deviceName).toBe("TV");
  });
});

describe("POST /api/auth/logout", () => {
  it("revokes the session", async () => {
    upstream({});
    expect((await request(app).post("/api/auth/logout").send({ refresh_token: "r" })).status).toBe(204);
    expect(String(fetchSpy.mock.calls[0][1].body)).toBe("token=r");
  });
  it("needs a token", async () => {
    expect((await request(app).post("/api/auth/logout").send({})).status).toBe(400);
  });
});

describe("GET /api/places", () => {
  it("narrows by state and rounds the coordinates", async () => {
    upstream({ results: [
      { name: "Portland", admin1: "Oregon", latitude: 45.523451, longitude: -122.676209 },
      { name: "Portland", admin1: "Maine", latitude: 43.65737, longitude: -70.2589 },
    ] });
    const res = await request(app).get("/api/places").query({ q: "Portland, me" });
    expect(res.body).toEqual([{ name: "Portland, Maine", lat: 43.6574, lon: -70.2589 }]);
  });
  it("returns nothing for an unknown place", async () => {
    upstream({});
    expect((await request(app).get("/api/places").query({ q: "Nowhere" })).body).toEqual([]);
  });
  it("needs a name", async () => {
    expect((await request(app).get("/api/places")).status).toBe(400);
  });
});
