import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyProgress, recordAnswer, type Progress } from "../shared/daily.js";
import type { SyncAnswer } from "../shared/sync.js";
import { createApp } from "./app.js";
import { connectDatabase, postgresStore } from "./postgresStore.js";
import { postgresProgressStore } from "./progressStore.js";
import { createPublik } from "./publik.js";
import { FAKE, ONE_PERSON, startFakePublik } from "./testing/fakePublik.js";
import { startTestDatabase } from "./testing/testDatabase.js";

const DAY = "2027-01-05";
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
  now = Date.now();
  log = [];
  queries = [];
  pools = [];
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void log.push(a.join(" ")));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await database.up();
  await Promise.all(pools.map((p) => p.end()));
  await fake.close();
  await database.clear();
});

/** A server with its own memory, as after a restart. */
function server() {
  const pool = connectDatabase(database.url);
  pools.push(pool);
  const db = { query: (text: string, values?: unknown[]) => (queries.push(text), pool.query(text, values)) };
  const publik = createPublik({ ...FAKE, store: postgresStore(db), required: true, counting: false, origin: fake.origin, now: () => now, timeoutMs: 1000 });
  return createApp(undefined, publik, postgresProgressStore(db));
}
type App = ReturnType<typeof server>;

/** Signs in on a new device. */
async function device(app: App, user = ONE_PERSON): Promise<string> {
  const res = await request(app).post("/api/publik/sign-in").send({});
  Object.assign(fake.installs.at(-1)!, { claimed: true, user });
  const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
  expect((await request(app).get("/api/publik/status").set("Cookie", cookie)).body).toMatchObject({ state: "signed_in", sync: true });
  return cookie;
}
const post = (app: App, action: string, cookie: string, body: object = {}) => request(app).post(`/api/progress/${action}`).set("Cookie", cookie).send(body);
async function sync(app: App, cookie: string, progress: Progress, known: Partial<SyncAnswer> = {}): Promise<SyncAnswer> {
  const res = await post(app, "sync", cookie, { account: known.account ?? null, epoch: known.epoch ?? null, progress });
  expect(res.status).toBe(200);
  return res.body as SyncAnswer;
}
const answered = (...ids: string[]) => ids.reduce((p, id) => recordAnswer(p, id, true, DAY, 1_798_000_000_000), emptyProgress());
const idsIn = (a: SyncAnswer) => Object.keys(a.progress.attempts).sort();

describe("progress in the account", () => {
  it("joins what two devices had before they signed in", async () => {
    const app = server();
    const [phone, laptop] = [await device(app), await device(app)];
    await sync(app, phone, answered("caching-1"));
    expect(idsIn(await sync(app, laptop, answered("storage-1")))).toEqual(["caching-1", "storage-1"]);
    expect(idsIn(await sync(app, phone, answered("caching-1")))).toEqual(["caching-1", "storage-1"]);
  });

  it("loses nothing when two devices save at the same moment", async () => {
    const app = server();
    const [phone, laptop] = [await device(app), await device(app)];
    await Promise.all([sync(app, phone, answered("caching-1")), sync(app, laptop, answered("storage-1")), sync(app, phone, answered("messaging-1"))]);
    expect(idsIn(await sync(app, laptop, emptyProgress()))).toEqual(["caching-1", "messaging-1", "storage-1"]);
  });

  it("is still there after a restart", async () => {
    const phone = await device(server());
    await sync(server(), phone, answered("caching-1"));
    expect(idsIn(await sync(server(), phone, emptyProgress()))).toEqual(["caching-1"]);
  });

  it("is kept under publik's ID, so two people with the same handle stay apart", async () => {
    const app = server();
    const [one, two] = [await device(app), await device(app, `u_${"2".repeat(32)}`)];
    await sync(app, one, answered("caching-1"));
    expect(idsIn(await sync(app, two, answered("storage-1")))).toEqual(["storage-1"]);
    expect((await database.progress()).map((r) => r.person).sort()).toEqual([ONE_PERSON, `u_${"2".repeat(32)}`]);
  });

  it("does not mix in the progress of whoever used the browser before", async () => {
    const app = server();
    const first = await sync(app, await device(app), answered("caching-1"));
    const second = await sync(app, await device(app, `u_${"2".repeat(32)}`), answered("caching-1"), first);
    expect(second.state).toBe("other_account");
    expect(idsIn(second)).toEqual([]);
    expect(await database.progress()).toHaveLength(1);
  });

  it("never tells the browser publik's ID", async () => {
    const app = server();
    const res = await post(app, "sync", await device(app), { account: null, epoch: null, progress: emptyProgress() });
    expect(res.text + JSON.stringify(res.headers)).not.toContain("u_1");
  });
});

describe("deleting saved progress", () => {
  it("removes it from the account, and then from the other devices", async () => {
    const app = server();
    const [phone, laptop] = [await device(app), await device(app)];
    await sync(app, phone, answered("caching-1"));
    const before = await sync(app, laptop, answered("storage-1"));
    const gone = (await post(app, "delete", phone)).body as SyncAnswer;
    expect(gone.epoch).toBe(before.epoch + 1);
    expect(await database.progress()).toEqual([{ person: ONE_PERSON, epoch: 1, progress: null }]);

    // The laptop has not heard of it, also not after a restart, and must not bring everything back.
    const late = await sync(server(), laptop, answered("caching-1", "storage-1"), before);
    expect(late).toMatchObject({ state: "deleted", epoch: 1, progress: emptyProgress() });
    expect((await database.progress())[0]!.progress).toBeNull();
    const fresh = await sync(app, phone, answered("messaging-1"), gone);
    expect(fresh.state).toBe("merged");
    expect(idsIn(fresh)).toEqual(["messaging-1"]);
  });
});

describe("when something is down or wrong", () => {
  it("says so while the database is down, and works again after", async () => {
    const app = server();
    const phone = await device(app);
    await database.down();
    const res = await post(app, "sync", phone, { account: null, epoch: null, progress: answered("caching-1") });
    expect(res.status).toBe(503);
    expect((await request(app).get("/api/publik/status").set("Cookie", phone)).body.state).toBe("signed_in");
    await database.up();
    expect(idsIn(await sync(app, phone, answered("caching-1")))).toEqual(["caching-1"]);
    expect(log.join()).not.toMatch(/secret-password|u_1/);
  }, 20_000);

  it("refuses without a sign-in, before it asks the database", async () => {
    const app = server();
    expect((await post(app, "sync", "", { progress: emptyProgress() })).status).toBe(401);
    expect((await post(app, "delete", "__Host-design-drill=made-up")).status).toBe(401);
    expect(queries).toEqual([]);
  });

  it("refuses another site, what is not progress, and far too much of it", async () => {
    const app = server();
    const phone = await device(app);
    const one = { box: 0, due: DAY, lastCorrect: true };
    const tooMuch = { ...emptyProgress(), attempts: Object.fromEntries(Array.from({ length: 9000 }, (_, i) => [`caching-${i}`, one])) };
    expect((await post(app, "delete", phone).set("Sec-Fetch-Site", "cross-site")).status).toBe(403);
    expect((await post(app, "sync", phone, { progress: "hello" })).status).toBe(400);
    expect((await post(app, "sync", phone, { progress: tooMuch })).status).toBe(413);
    expect(queries.filter((q) => q.includes(" progress "))).toEqual([]);
  });

  it("waits with saving while publik does not say who the person is, and does not keep asking", async () => {
    const app = server();
    const phone = await device(app);
    fake.control.lists = false;
    for (let i = 0; i < 3; i++) expect((await post(app, "sync", phone, { progress: emptyProgress() })).status).toBe(503);
    expect(fake.control.listCalls).toBe(1);
    fake.control.lists = true;
    now += 31_000;
    expect((await sync(app, phone, emptyProgress())).state).toBe("merged");
  });

  it("finds the person on a later page of the list", async () => {
    const app = server();
    for (let i = 0; i < 4; i++) await request(app).post("/api/publik/sign-in").send({});
    fake.control.pageSize = 2;
    expect((await sync(app, await device(app), answered("caching-1"))).state).toBe("merged");
    expect(fake.control.listCalls).toBe(3);
  });
});

describe("staying within the free database", () => {
  it("writes only what is new, reads once, and asks publik who it is once", async () => {
    const app = server();
    const phone = await device(app);
    const first = await sync(app, phone, answered("caching-1"));
    queries = [];
    for (let i = 0; i < 5; i++) await sync(app, phone, answered("caching-1"), first);
    expect(queries).toEqual([]);
    const again = server();
    for (let i = 0; i < 3; i++) await sync(again, phone, answered("caching-1"), first);
    expect(queries.filter((q) => q.startsWith("insert"))).toEqual([]);
    expect(queries.filter((q) => q.includes("from progress"))).toHaveLength(1);
    expect(fake.control.listCalls).toBe(1);
  });
});
