import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { connectDatabase, databaseUrl, postgresStore } from "./postgresStore.js";
import { createPublik, publikFromEnv } from "./publik.js";
import type { Session } from "./store.js";
import { FAKE, startFakePublik } from "./testing/fakePublik.js";
import { startTestDatabase } from "./testing/testDatabase.js";

const MINUTE = 60_000;
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let fake: Awaited<ReturnType<typeof startFakePublik>>;
let now: number;
let log: string[];
let queries: string[];
let pools: ReturnType<typeof connectDatabase>[];

beforeAll(async () => void (database = await startTestDatabase()), 30_000);
afterAll(() => database.down());
beforeEach(async () => {
  fake = await startFakePublik();
  now = Date.UTC(2027, 0, 5, 12);
  log = [];
  queries = [];
  pools = [];
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void log.push(a.join(" ")));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(pools.map((p) => p.end()));
  await fake.close();
  await database.clear();
});

/** A store with its own memory and connections, as a restarted server has. */
function newStore(maxCached?: number) {
  const pool = connectDatabase(database.url);
  pools.push(pool);
  return postgresStore(
    {
      query: (text, values) => {
        queries.push(text);
        return pool.query(text, values);
      },
    },
    maxCached,
  );
}
const server = (clientDir?: string) =>
  createApp(clientDir, createPublik({ ...FAKE, store: newStore(), required: false, counting: true, origin: fake.origin, now: () => now }));
type App = ReturnType<typeof server>;

const cookieOf = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[] | undefined)?.[0] ?? "";
const status = (app: App, cookie = "") => request(app).get("/api/publik/status").set("Cookie", cookie);
const post = (app: App, action: string, cookie = "", body: object = {}) => request(app).post(`/api/publik/${action}`).set("Cookie", cookie).send(body);
const startSignIn = async (app: App) => cookieOf(await post(app, "sign-in")).split(";")[0]!;
async function signedIn(app: App) {
  const cookie = await startSignIn(app);
  fake.installs.at(-1)!.claimed = true;
  expect((await status(app, cookie)).body.state).toBe("signed_in");
  return cookie;
}
const session = (over: Partial<Session> = {}): Session => ({ installId: "i", key: "pk_a", claimed: true, handle: null, checkedAt: 0, usage: true, seenAt: 0, eventAt: 0, ...over });
/** The person has just signed in, which is when a session is first saved. */
async function save(store: ReturnType<typeof newStore>, id: string, over: Partial<Session> = {}) {
  await store.put(id, session({ claimed: false }));
  await store.update(id, (s) => ({ ...s, claimed: true, ...over }));
}

describe("Postgres store", () => {
  it("keeps sign-ins across a restart", async () => {
    const cookie = await signedIn(server());
    expect((await status(server(), cookie)).body).toMatchObject({ state: "signed_in", handle: "fake-person" });
  });

  it("keeps a choice about usage counts across a restart", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await post(app, "usage", cookie, { on: false });
    expect((await status(server(), cookie)).body.usage).toBe(false);
  });

  it("deletes the key when the person signs out", async () => {
    const app = server();
    const cookie = await signedIn(app);
    expect(await database.rows()).toHaveLength(1);
    await post(app, "sign-out", cookie);
    expect(await database.rows()).toEqual([]);
    expect((await status(server(), cookie)).body.state).toBe("signed_out");
  });

  it("deletes the key when publik rejects it", async () => {
    const app = server();
    const cookie = await signedIn(app);
    fake.installs[0]!.revoked = true;
    now += 11 * MINUTE;
    expect((await status(app, cookie)).body.state).toBe("expired");
    expect(await database.rows()).toEqual([]);
  });

  it("does not bring a deleted session back with a late update", async () => {
    const store = newStore();
    await save(store, "a");
    await Promise.all([store.delete("a"), store.update("a", (s) => ({ ...s, usage: false }))]);
    expect(await store.get("a")).toBeNull();
    expect(await database.rows()).toEqual([]);
  });

  it("keeps saved sessions that no longer fit in memory", async () => {
    const store = newStore(2);
    for (const id of ["a", "b", "c", "d"]) await save(store, id, { handle: id });
    expect((await store.get("a"))?.handle).toBe("a");
  });
});

describe("staying within the free database", () => {
  it("asks nothing for health checks, pages and signed-out visitors", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "drill-page-"));
    writeFileSync(path.join(dir, "index.html"), "<html><head></head></html>");
    const app = server(dir);
    expect((await request(app).get("/")).status).toBe(200);
    expect((await request(app).get("/api/health")).status).toBe(200);
    expect((await status(app)).body.state).toBe("signed_out");
    rmSync(dir, { recursive: true });
    expect(queries).toEqual([]);
  });

  it("asks nothing for a cookie this server did not make", async () => {
    const app = server();
    for (const value of ["made-up", "A".repeat(43)]) {
      expect((await status(app, `__Host-design-drill=${value}`)).body.state).toBe("signed_out");
    }
    expect(queries).toEqual([]);
  });

  it("asks nothing for the checks an open page makes every ten minutes", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await vi.waitFor(() => expect(fake.events).toHaveLength(1));
    const before = queries.length;
    for (let i = 0; i < 12; i++) {
      now += 10 * MINUTE + 1;
      expect((await status(app, cookie)).body.state).toBe("signed_in");
    }
    await vi.waitFor(() => expect(fake.events.length).toBeGreaterThan(3));
    expect(queries.length).toBe(before);
  });

  it("saves nothing for a sign-in that is not finished", async () => {
    const app = server();
    const cookie = await startSignIn(app);
    await status(app, cookie);
    await post(app, "sign-in", cookie);
    expect(queries).toEqual([]);
  });

  it("asks once about a sign-in it no longer knows, then drops the cookie", async () => {
    const cookie = await startSignIn(server());
    const res = await status(server(), cookie);
    expect(res.body.state).toBe("signed_out");
    expect(cookieOf(res)).toContain("Expires=Thu, 01 Jan 1970");
  });
});

describe("while the database is down", () => {
  afterEach(() => database.up());

  it("still serves the page, health and signed-out visitors", async () => {
    await database.down();
    const dir = mkdtempSync(path.join(tmpdir(), "drill-page-"));
    writeFileSync(path.join(dir, "index.html"), "<html><head></head></html>");
    const app = server(dir);
    expect((await request(app).get("/")).status).toBe(200);
    expect((await request(app).get("/api/health")).status).toBe(200);
    expect((await status(app)).body.state).toBe("signed_out");
    rmSync(dir, { recursive: true });
  });

  it("keeps people signed in while the server runs, and survives losing its connections", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await database.down();
    now += 11 * MINUTE;
    expect((await status(app, cookie)).body.state).toBe("signed_in");
  });

  it("reports an error instead of signing someone out, and recovers", async () => {
    const cookie = await signedIn(server());
    await database.down();
    const app = server();
    const res = await status(app, cookie);
    expect(res.status).toBe(500);
    expect(cookieOf(res)).toBe("");
    await database.up();
    expect((await status(app, cookie)).body.state).toBe("signed_in");
  });

  it("lets a sign-in be finished once the database is back", async () => {
    const app = server();
    const cookie = await startSignIn(app);
    fake.installs[0]!.claimed = true;
    await database.down();
    expect((await status(app, cookie)).status).toBe(500);
    await database.up();
    expect((await status(app, cookie)).body.state).toBe("signed_in");
    expect((await status(server(), cookie)).body.state).toBe("signed_in");
  });

  it("does not say someone signed out while the key is still stored", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await database.down();
    const res = await post(app, "sign-out", cookie);
    expect(res.status).toBe(500);
    expect(cookieOf(res)).toBe("");
    await database.up();
    expect((await post(app, "sign-out", cookie)).status).toBe(200);
    expect(await database.rows()).toEqual([]);
  });

  it("never writes the address, password or key to the log", async () => {
    const app = server();
    const cookie = await signedIn(app);
    await database.down();
    await post(app, "sign-out", cookie);
    expect(log.length).toBeGreaterThan(0);
    for (const secret of ["secret-password", database.url, fake.installs[0]!.key]) expect(log.join("\n")).not.toContain(secret);
  });
});

describe("DATABASE_URL", () => {
  const env = { PUBLIK_APP_TOKEN: FAKE.appToken, PUBLIK_INSTALL_SECRET: FAKE.installSecret };

  it("always checks the server's certificate, also for the address Neon gives", () => {
    const url = databaseUrl("postgresql://u:p@ep-x-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require")!;
    expect(new URL(url).searchParams.get("sslmode")).toBe("verify-full");
  });

  it("starts without waiting for a database that is down", () => {
    expect(publikFromEnv({ ...env, DATABASE_URL: "postgres://u:p@127.0.0.1:1/x" }, "design-drill")).not.toBeNull();
  });

  it("is not needed while sign-in is off", () => {
    expect(publikFromEnv({ DATABASE_URL: "postgres://u:p@127.0.0.1:1/x" }, "")).toBeNull();
  });

  it("turns sign-in off, without showing the value, when it is not a Postgres address", () => {
    const said: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => void said.push(a.join(" ")));
    expect(publikFromEnv({ ...env, DATABASE_URL: "psql 'postgres://u:hunter2@h/x'" }, "design-drill")).toBeNull();
    expect(said.join("\n")).toContain("DATABASE_URL");
    expect(said.join("\n")).not.toContain("hunter2");
  });
});
