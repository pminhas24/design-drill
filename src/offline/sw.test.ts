import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";
import { fillIn } from "./plugin.js";

/** The browser's store of kept files, as far as sw.js uses it. */
let stores: Map<string, Map<string, Response>>;
/** What the server has now. */
let server: Record<string, { body: string; type?: string; status?: number }>;
let online: boolean;
let asked: string[];

const pathOf = (r: Request | string) => (typeof r === "string" ? r : new URL(r.url).pathname);
const open = (name: string) => {
  if (!stores.has(name)) stores.set(name, new Map());
  const store = stores.get(name)!;
  return {
    match: async (r: Request | string) => store.get(pathOf(r))?.clone(),
    put: async (r: Request | string, res: Response) => void store.set(pathOf(r), res),
    keys: async () => [...store.keys()].map((path) => ({ url: `https://drill.test${path}` })),
  };
};
const caches = {
  open: async (name: string) => open(name),
  keys: async () => [...stores.keys()],
  delete: async (name: string) => stores.delete(name),
  match: async (r: string) => [...stores.values()].map((s) => s.get(pathOf(r))).find(Boolean)?.clone(),
};

type Event = { request?: object; data?: unknown; waitUntil: (p: Promise<unknown>) => void; respondWith: (p: Promise<Response>) => void };
function worker(build: string, linux: string, required = false) {
  const on: Record<string, (e: Event) => void> = {};
  const files = { build, shell: [`/assets/index-${build}.js`, "/icons/a.png"], courses: { linux, "system-design": `/assets/system-design-${build}.js` } };
  let skipped = false;
  const code = fillIn(files).replace('SIGN_IN = "optional"', `SIGN_IN = "${required ? "required" : "optional"}"`);
  const self = { location: { origin: "https://drill.test" }, addEventListener: (type: string, f: (e: Event) => void) => (on[type] = f), clients: { claim: async () => {} }, skipWaiting: () => (skipped = true) };
  const fetch = async (r: Request | string) => {
    const path = pathOf(r);
    asked.push(path);
    if (!online) throw new TypeError("offline");
    const file = server[path];
    return new Response(file?.body ?? "Not found", { status: file ? (file.status ?? 200) : 404, headers: { "content-type": file?.type ?? "text/javascript" } });
  };
  const NewRequest = class extends Request {
    constructor(path: string, init?: RequestInit) {
      super(`https://drill.test${path}`, init);
    }
  };
  runInNewContext(code, { self, caches, fetch, URL, Request: NewRequest, Promise, Set });
  const run = async (type: string, event: Partial<Event> = {}) => {
    const work: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    on[type]!({ ...event, waitUntil: (p) => void work.push(p), respondWith: (p) => (answer = p) });
    await Promise.all(work);
    return answer ? (await answer).text() : null;
  };
  return {
    start: async () => (await run("install"), await run("activate")),
    install: () => run("install"),
    activate: () => run("activate"),
    say: (data: unknown) => run("message", { data }),
    skipped: () => skipped,
    get: (path: string, over: object = {}) => run("fetch", { request: { method: "GET", url: `https://drill.test${path}`, mode: "cors", ...over } }),
    open: () => run("fetch", { request: { method: "GET", url: "https://drill.test/", mode: "navigate" } }),
  };
}

const LINUX = ["/assets/linux-aaaaaaaa.js", "/assets/linux-bbbbbbbb.js"] as const;
/** Puts a version of the app on the server. */
const deploy = (build: string, linux: string, mark = "") => {
  server = {
    "/": { body: `${mark}<script src="/assets/index-${build}.js">`, type: "text/html; charset=utf-8" },
    [`/assets/index-${build}.js`]: { body: `app ${build}` },
    [`/assets/system-design-${build}.js`]: { body: `design ${build}` },
    "/icons/a.png": { body: `icon ${build}`, type: "image/png" },
    [linux]: { body: `linux ${linux}` },
  };
};

beforeEach(() => {
  stores = new Map();
  online = true;
  asked = [];
  deploy("11111111", LINUX[0]);
});

describe("the service worker", () => {
  it("opens the app and a course that was opened before without a connection", async () => {
    const sw = worker("11111111", LINUX[0]);
    await sw.start();
    await sw.get(LINUX[0]);
    online = false;
    expect(await sw.open()).toContain("index-11111111");
    expect(await sw.get("/assets/index-11111111.js")).toBe("app 11111111");
    expect(await sw.get(LINUX[0])).toContain("linux");
    await expect(sw.get("/assets/system-design-11111111.js")).rejects.toThrow("offline");
  });

  it("keeps a course that the page loaded before the worker was there", async () => {
    const sw = worker("11111111", LINUX[0]);
    await sw.start();
    await sw.say({ loaded: [LINUX[0], "/api/progress/sync", "/assets/index-11111111.js"] });
    online = false;
    expect(await sw.get(LINUX[0])).toContain("linux");
  });

  it("leaves the server's answers, other sites and changes alone", async () => {
    const sw = worker("11111111", LINUX[0]);
    await sw.start();
    asked = [];
    expect(await sw.get("/api/publik/status")).toBeNull();
    expect(await sw.get("/", { url: "https://publikhq.com/embed.js" })).toBeNull();
    expect(await sw.get(LINUX[0], { method: "POST" })).toBeNull();
    expect(asked).toEqual([]);
  });

  it("brings opened courses, and only those, into a new version, which waits until it is told to start", async () => {
    const old = worker("11111111", LINUX[0]);
    await old.start();
    await old.get(LINUX[0]);
    deploy("22222222", LINUX[1]);
    const next = worker("22222222", LINUX[1]);
    await next.install();
    expect(next.skipped()).toBe(false);
    online = false;
    expect(await old.open()).toContain("11111111");
    await next.say("update");
    expect(next.skipped()).toBe(true);
    await next.activate();
    expect(await next.open()).toContain("22222222");
    expect(await next.get(LINUX[1])).toContain("bbbbbbbb");
    expect(await next.get("/icons/a.png")).toBe("icon 22222222");
    // A tab that still shows the old version can go on.
    expect(await next.get(LINUX[0])).toContain("aaaaaaaa");
    await expect(next.get("/assets/system-design-22222222.js")).rejects.toThrow("offline");
  });

  it("also brings in a course that is opened while the new version waits", async () => {
    const old = worker("11111111", LINUX[0]);
    await old.start();
    deploy("22222222", LINUX[1]);
    const next = worker("22222222", LINUX[1]);
    await next.install();
    await next.say({ loaded: [LINUX[0]] });
    online = false;
    await next.activate();
    expect(await next.get(LINUX[1])).toContain("bbbbbbbb");
  });

  it("does not take a version that is only half online", async () => {
    const page = server["/"]!;
    deploy("22222222", LINUX[1]);
    const next = worker("22222222", LINUX[1]);
    const whole = server;
    server = { ...whole, "/": page };
    await expect(next.install()).rejects.toThrow("another version");
    server = { ...whole, "/assets/index-22222222.js": { body: "<html>", type: "text/html" } };
    await expect(next.install()).rejects.toThrow("/assets/index-22222222.js");
    expect(stores.size).toBe(0);
  });

  it("does not keep a page without the sign-in mark when the server asks for a sign-in", async () => {
    await expect(worker("11111111", LINUX[0], true).install()).rejects.toThrow("another version");
    deploy("11111111", LINUX[0], '<meta name="publik-sign-in" content="required">');
    await worker("11111111", LINUX[0], true).install();
    expect([...stores.keys()]).toEqual(["design-drill-11111111-required"]);
  });

  it("keeps two versions at most", async () => {
    for (const build of ["11111111", "22222222", "33333333"]) {
      deploy(build, LINUX[0]);
      await worker(build, LINUX[0]).start();
    }
    expect([...stores.keys()]).toEqual(["design-drill-22222222-optional", "design-drill-33333333-optional"]);
  });
});
