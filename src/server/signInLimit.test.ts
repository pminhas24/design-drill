import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { createPublik } from "./publik.js";
import type { SessionStore } from "./store.js";
import { FAKE, startFakePublik } from "./testing/fakePublik.js";

let fake: Awaited<ReturnType<typeof startFakePublik>>;
beforeEach(async () => void (fake = await startFakePublik()));
afterEach(async () => {
  vi.unstubAllEnvs();
  await fake.close();
});

const nowhere: SessionStore = { get: async () => null, put: async () => {}, update: async () => {}, delete: async () => {} };
const server = () => createApp(undefined, createPublik({ ...FAKE, store: nowhere, required: false, counting: false, origin: fake.origin }));
const signIn = (app: ReturnType<typeof server>, headers: Record<string, string> = {}) => request(app).post("/api/publik/sign-in").set(headers).send({});
async function useUp(app: ReturnType<typeof server>, headers: (i: number) => Record<string, string>) {
  for (let i = 0; i < 20; i++) expect((await signIn(app, headers(i))).status).toBe(200);
}

describe("the limit on sign-in attempts", () => {
  it("stops the 21st attempt from one visitor behind Render's proxy, without contacting publik, and leaves others alone", async () => {
    vi.stubEnv("RENDER", "true");
    const app = server();
    await useUp(app, () => ({ "CF-Connecting-IP": "203.0.113.5" }));
    const installs = fake.installs.length;
    const res = await signIn(app, { "CF-Connecting-IP": "203.0.113.5" });
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ state: "too_many" });
    expect(fake.installs).toHaveLength(installs);
    expect((await signIn(app, { "CF-Connecting-IP": "203.0.113.6" })).status).toBe(200);
  });

  it("is not fooled by a made-up X-Forwarded-For", async () => {
    vi.stubEnv("RENDER", "true");
    const app = server();
    const as = (i: number) => ({ "CF-Connecting-IP": "203.0.113.5", "X-Forwarded-For": `198.51.100.${i}, 203.0.113.5` });
    await useUp(app, as);
    expect((await signIn(app, as(99))).status).toBe(429);
  });

  it("counts one IPv6 network as one visitor", async () => {
    vi.stubEnv("RENDER", "true");
    const app = server();
    const as = (i: number) => ({ "CF-Connecting-IP": `2001:db8:1:1::${(i + 1).toString(16)}` });
    await useUp(app, as);
    expect((await signIn(app, as(99))).status).toBe(429);
  });

  it("ignores the proxy's header when there is no proxy", async () => {
    vi.stubEnv("RENDER", "");
    const app = server();
    const as = (i: number) => ({ "CF-Connecting-IP": `203.0.113.${i}` });
    await useUp(app, as);
    expect((await signIn(app, as(99))).status).toBe(429);
  });

  it("does not limit status checks or signing out", async () => {
    const app = server();
    await useUp(app, () => ({}));
    expect((await request(app).get("/api/publik/status")).status).toBe(200);
    expect((await request(app).post("/api/publik/sign-out").send({})).status).toBe(200);
  });
});
