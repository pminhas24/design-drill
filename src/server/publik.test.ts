import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createPublik, publikFromEnv } from "./publik.js";
import { fileStore, type SessionStore } from "./store.js";
import { FAKE, startFakePublik } from "./testing/fakePublik.js";

const MINUTE = 60_000;
let fake: Awaited<ReturnType<typeof startFakePublik>>;
let dir: string;
let file: string;
let now: number;
let log: string[];
let stores: SessionStore[];

beforeEach(async () => {
  fake = await startFakePublik();
  dir = mkdtempSync(path.join(tmpdir(), "drill-publik-"));
  file = path.join(dir, "sessions.json");
  now = Date.UTC(2027, 0, 5, 12);
  log = [];
  stores = [];
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void log.push(a.join(" ")));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fake.close();
  // Usage counts are saved after the answer is sent. Changes queue, so this waits for the last one.
  await Promise.all(stores.map((s) => s.delete("nobody")));
  rmSync(dir, { recursive: true, force: true });
});

const newStore = () => {
  const store = fileStore(file);
  stores.push(store);
  return store;
};
const server = (over: Partial<Parameters<typeof createPublik>[0]> = {}, clientDir?: string) =>
  createApp(clientDir, createPublik({ ...FAKE, store: newStore(), required: false, counting: true, origin: fake.origin, now: () => now, timeoutMs: 300, ...over }));
type App = ReturnType<typeof server>;

const cookieOf = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[] | undefined)?.[0] ?? "";
const pair = (cookie: string) => cookie.split(";")[0]!;
const status = (app: App, cookie = "") => request(app).get("/api/publik/status").set("Cookie", cookie);
const post = (app: App, action: string, cookie = "", body: object = {}) => request(app).post(`/api/publik/${action}`).set("Cookie", cookie).send(body);

async function signedIn(app: App, body: object = {}) {
  const res = await post(app, "sign-in", "", body);
  fake.installs.at(-1)!.claimed = true;
  const cookie = pair(cookieOf(res));
  expect((await status(app, cookie)).body.state).toBe("signed_in");
  return cookie;
}
const events = () => fake.events.map((e) => e.body.event);

describe("sign-in", () => {
  it("contacts publik only after someone presses the button", async () => {
    const res = await status(server());
    expect(res.body).toEqual({ enabled: true, required: false, state: "signed_out", handle: null, usage: true, sync: false });
    expect(cookieOf(res)).toBe("");
    expect(fake.installs).toHaveLength(0);
  });

  it("gives the page the address of the frame, then the person's handle once they signed in", async () => {
    const app = server();
    const start = await post(app, "sign-in");
    expect(start.body).toEqual({
      state: "sign_in",
      embedUrl: `${fake.origin}/embed/claim/${fake.installs[0]!.code}`,
      claimUrl: `${fake.origin}/claim/${fake.installs[0]!.code}`,
      scriptUrl: `${fake.origin}/embed.js`,
    });
    const cookie = pair(cookieOf(start));
    expect((await status(app, cookie)).body.state).toBe("signed_out");
    fake.installs[0]!.claimed = true;
    expect((await status(app, cookie)).body).toMatchObject({ state: "signed_in", handle: "fake-person" });
  });

  it("uses a cookie that is HttpOnly, Secure and SameSite", async () => {
    const cookie = cookieOf(await post(server(), "sign-in"));
    expect(cookie).toMatch(/^__Host-design-drill=[\w-]{43};/);
    for (const part of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/"]) expect(cookie).toContain(part);
  });

  it("never sends the key, app token or install secret to the browser or the log", async () => {
    const app = server();
    const seen: string[] = [];
    const keep = (r: request.Response) => (seen.push(JSON.stringify(r.headers) + r.text), r);
    const cookie = pair(cookieOf(keep(await post(app, "sign-in"))));
    keep(await status(app, cookie));
    fake.installs[0]!.claimed = true;
    keep(await status(app, cookie));
    keep(await post(app, "usage", cookie, { on: false }));
    fake.control.outage = { status: 500 };
    keep(await post(app, "sign-in"));
    keep(await post(app, "sign-out", cookie));
    const all = [...seen, ...log].join("\n");
    for (const secret of [fake.installs[0]!.key, "pk_", FAKE.appToken, FAKE.installSecret]) expect(all).not.toContain(secret);
  });

  it("survives a server restart", async () => {
    const cookie = await signedIn(server());
    expect((await status(server(), cookie)).body.state).toBe("signed_in");
  });

  it("treats a made-up cookie as signed out", async () => {
    const res = await post(server(), "sign-in", "__Host-design-drill=chosen-by-someone-else");
    expect(pair(cookieOf(res))).not.toContain("chosen-by-someone-else");
  });

  it("refuses changes sent from another site", async () => {
    const res = await post(server(), "sign-in").set("Sec-Fetch-Site", "cross-site");
    expect(res.status).toBe(403);
    expect(fake.installs).toHaveLength(0);
  });

  it("reports publik as unreachable when a sign-in cannot start", async () => {
    fake.control.outage = "hang";
    expect((await post(server(), "sign-in")).body).toEqual({ state: "unreachable" });
  });

  it("does not hand the page an address that is not publik's", async () => {
    const app = server();
    const real = globalThis.fetch;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) =>
      String(url).endsWith("/wallet")
        ? Response.json({ claim_state: "anonymous", embed_url: "https://evil.example/embed/claim/x", claim_url: "https://evil.example/claim/x" })
        : real(url, init),
    );
    expect((await post(app, "sign-in")).body).toEqual({ state: "unreachable" });
  });
});

describe("a cancelled sign-in", () => {
  it("leaves the person signed out, and trying again reuses the same install", async () => {
    const app = server();
    const cookie = pair(cookieOf(await post(app, "sign-in")));
    expect((await status(app, cookie)).body.state).toBe("signed_out");
    expect((await post(app, "sign-in", cookie)).body.state).toBe("sign_in");
    expect(fake.installs).toHaveLength(1);
    expect(events()).toEqual([]);
  });
});

describe("signing out", () => {
  it("deletes the stored key and the cookie", async () => {
    const app = server();
    const cookie = await signedIn(app);
    const res = await post(app, "sign-out", cookie);
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toMatch(/^__Host-design-drill=;.*Expires=Thu, 01 Jan 1970/);
    expect(readFileSync(file, "utf8")).not.toContain(fake.installs[0]!.key);
    expect((await status(app, cookie)).body.state).toBe("signed_out");
  });

  it("works while publik is down", async () => {
    const app = server();
    const cookie = await signedIn(app);
    fake.control.outage = "hang";
    expect((await post(app, "sign-out", cookie)).status).toBe(200);
    expect((await status(app, cookie)).body.state).toBe("signed_out");
  });
});

describe("a session that ends at publik", () => {
  it("ends when publik rejects the key, and deletes it", async () => {
    const app = server();
    const cookie = await signedIn(app);
    fake.installs[0]!.revoked = true;
    now += 11 * MINUTE;
    const res = await status(app, cookie);
    expect(res.body.state).toBe("expired");
    expect(cookieOf(res)).toContain("Expires=Thu, 01 Jan 1970");
    expect(readFileSync(file, "utf8")).not.toContain(fake.installs[0]!.key);
    expect((await post(app, "sign-in")).body.state).toBe("sign_in");
  });

  it("ends when publik accepts the key but says the person is no longer linked, and offers sign-in again", async () => {
    const app = server();
    const cookie = await signedIn(app);
    fake.installs[0]!.claimed = false;
    now += 11 * MINUTE;
    const res = await status(app, cookie);
    expect(res.body).toMatchObject({ state: "expired", handle: null });
    expect(cookieOf(res)).toContain("Expires=Thu, 01 Jan 1970");
    expect(readFileSync(file, "utf8")).not.toContain(fake.installs[0]!.key);
    expect((await post(app, "sign-in")).body.state).toBe("sign_in");
  });

  it.each([
    [401, "invalid_api_key"],
    [401, "key_revoked"],
    [403, "install_revoked"],
  ])("ends on %i %s", async (code, type) => {
    const app = server();
    const cookie = await signedIn(app);
    fake.control.outage = { status: code, body: { error: { type } } };
    now += 11 * MINUTE;
    expect((await status(app, cookie)).body.state).toBe("expired");
  });

  it.each([
    ["a timeout", "hang" as const],
    ["500", { status: 500 }],
    ["503", { status: 503, body: { error: { type: "unavailable" } } }],
    ["429", { status: 429, body: { error: { type: "rate_limit_exceeded" } } }],
    ["a 401 page from a proxy", { status: 401, body: "<html>log in</html>" }],
    ["a 403 page from a firewall", { status: 403, body: "<html>blocked</html>" }],
    ["403 app_blocked", { status: 403, body: { error: { type: "app_blocked" } } }],
    ["a 503 naming a key error", { status: 503, body: { error: { type: "key_revoked" } } }],
    ["200 with a page instead of JSON", { status: 200, body: "<html>maintenance</html>" }],
    ["200 that does not say whether the person is linked", { status: 200, body: { account: null } }],
    ["200 with a link state publik does not document", { status: 200, body: { claim_state: "unknown", account: null } }],
    ["a 503 saying the person is not linked", { status: 503, body: { claim_state: "anonymous" } }],
  ])("does not end on %s", async (_name, outage) => {
    const app = server();
    const cookie = await signedIn(app);
    fake.control.outage = outage;
    now += 11 * MINUTE;
    const res = await status(app, cookie);
    expect(res.body.state).toBe("signed_in");
    expect(cookieOf(res)).toBe("");
    fake.control.outage = null;
    expect((await status(app, cookie)).body.state).toBe("signed_in");
  });

  it("does not end when publik cannot be connected to at all", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await fake.close();
    now += 11 * MINUTE;
    expect((await status(app, cookie)).body.state).toBe("signed_in");
    fake = await startFakePublik();
  });

  it("asks publik again only every ten minutes", async () => {
    const app = server();
    const cookie = await signedIn(app);
    const calls = fake.control.walletCalls;
    now += 9 * MINUTE;
    await status(app, cookie);
    expect(fake.control.walletCalls).toBe(calls);
    now += 2 * MINUTE;
    await status(app, cookie);
    expect(fake.control.walletCalls).toBe(calls + 1);
  });
});

describe("usage counting", () => {
  const settle = () => new Promise((done) => setTimeout(done, 60));

  it("sends app_opened, then active_session every 30 minutes, with nothing about the quiz", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await vi.waitFor(() => expect(events()).toEqual(["app_opened"]));
    for (let i = 0; i < 3; i++) {
      now += 10 * MINUTE;
      await status(app, cookie);
    }
    await vi.waitFor(() => expect(events()).toEqual(["app_opened", "active_session"]));
    expect(fake.events[0]).toEqual({
      key: fake.installs[0]!.key,
      body: { v: 1, app: FAKE.slug, install_id: fake.installs[0]!.id, event: "app_opened", app_version: "0.1.0", os: "web" },
    });
    now += 45 * MINUTE;
    await status(app, cookie);
    await vi.waitFor(() => expect(events().at(-1)).toBe("app_opened"));
  });

  it("sends nothing at all when it is switched off before signing in", async () => {
    const app = server();
    const cookie = await signedIn(app, { usage: false });
    expect((await status(app, cookie)).body.usage).toBe(false);
    await settle();
    expect(events()).toEqual([]);
  });

  it("stops when it is switched off, and can be switched on again", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await vi.waitFor(() => expect(events()).toHaveLength(1));
    expect((await post(app, "usage", cookie, { on: false })).body.usage).toBe(false);
    now += 45 * MINUTE;
    await status(app, cookie);
    await settle();
    expect(events()).toHaveLength(1);
    await post(app, "usage", cookie, { on: true });
    await status(app, cookie);
    await vi.waitFor(() => expect(events()).toHaveLength(2));
  });

  it("can be off for the whole server", async () => {
    const app = server({ counting: false });
    const cookie = await signedIn(app);
    expect((await status(app, cookie)).body.usage).toBeNull();
    await settle();
    expect(events()).toEqual([]);
  });
});

describe("settings", () => {
  const env = { PUBLIK_APP_TOKEN: FAKE.appToken, PUBLIK_INSTALL_SECRET: FAKE.installSecret };
  const load = (e: Record<string, string>, slug = "design-drill") => publikFromEnv({ PUBLIK_STORE_FILE: file, ...e }, slug);

  it("stays off until the slug and both secrets are set", async () => {
    expect(load(env, "")).toBeNull();
    expect(load({ PUBLIK_APP_TOKEN: FAKE.appToken })).toBeNull();
    expect(load({ ...env, PUBLIK_INSTALL_SECRET: "too short" })).toBeNull();
    expect(load({ ...env, PUBLIK_APP_TOKEN: "pk_wrong_kind" })).toBeNull();
    expect(load(env)).not.toBeNull();
    const app = createApp();
    expect((await request(app).get("/api/publik/status")).body).toEqual({ enabled: false });
    expect((await request(app).post("/api/publik/sign-in").send({})).status).toBe(404);
  });

  it("switches between optional and required with one setting", () => {
    expect(load(env)!.required).toBe(false);
    expect(load({ ...env, PUBLIK_SIGN_IN: "optional" })!.required).toBe(false);
    expect(load({ ...env, PUBLIK_SIGN_IN: "required" })!.required).toBe(true);
    expect(() => load({ ...env, PUBLIK_SIGN_IN: "requird" })).toThrow(/PUBLIK_SIGN_IN/);
  });

  it("refuses to start when sign-in is required but not set up", () => {
    expect(() => load({ PUBLIK_SIGN_IN: "required" })).toThrow(/PUBLIK_APP_TOKEN/);
  });

  it("never answers a missing file of the app with the page, and tells the service worker about a required sign-in", async () => {
    writeFileSync(path.join(dir, "index.html"), "<html><head></head></html>");
    writeFileSync(path.join(dir, "sw.js"), 'const SIGN_IN = "optional";');
    mkdirSync(path.join(dir, "assets"));
    writeFileSync(path.join(dir, "assets", "index-11111111.js"), "1");
    const app = server({ required: true }, dir);
    expect((await request(app).get("/assets/index-22222222.js")).status).toBe(404);
    expect((await request(app).get("/assets/index-11111111.js")).headers["cache-control"]).toContain("immutable");
    const worker = await request(app).get("/sw.js");
    expect(worker.text).toBe('const SIGN_IN = "required";');
    expect(worker.headers["cache-control"]).toBe("no-cache");
    expect((await request(server({}, dir)).get("/sw.js")).text).toBe('const SIGN_IN = "optional";');
  });

  it("marks the page only when sign-in is required", async () => {
    writeFileSync(path.join(dir, "index.html"), "<html><head><title>x</title></head></html>");
    const mark = '<meta name="publik-sign-in" content="required">';
    for (const url of ["/", "/index.html", "/anything"]) {
      expect((await request(server({ required: true }, dir)).get(url)).text).toContain(mark);
      expect((await request(server({}, dir)).get(url)).text).not.toContain(mark);
    }
  });
});
