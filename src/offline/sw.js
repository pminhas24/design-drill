// Keeps a copy of the app in the browser, so that it opens at once and works without a connection.
// The build fills in the names of the files (src/offline/plugin.ts). Answers under /api/ are never kept.
const BUILD = "__BUILD__";
/** Everything but the courses: the page, its code and styles, fonts and icons. */
const SHELL = ["__SHELL__"];
/** The file of each course, by course id. A course is kept once someone has opened it. */
const COURSES = { __COURSES__: "" };
/** The server writes "required" here when it asks for a sign-in, so that the kept page changes with that setting. */
const SIGN_IN = "optional";

const PREFIX = "design-drill-";
const CACHE = `${PREFIX}${BUILD}-${SIGN_IN}`;
const courseOf = (path) => /^\/assets\/([a-z-]+)-[\w-]{8}\.js$/.exec(path)?.[1];
const ours = async () => (await caches.keys()).filter((name) => name.startsWith(PREFIX));

/** From the server itself. Throws on anything but the real file, so that a half-finished update is never kept. */
async function fetchNew(path) {
  const res = await fetch(new Request(path, { cache: "reload" }));
  const html = res.headers.get("content-type")?.includes("text/html") ?? false;
  if (!res.ok || res.redirected || html !== (path === "/")) throw new Error(`${path}: ${res.status}`);
  return res;
}

async function install() {
  const page = await fetchNew("/");
  const text = await page.clone().text();
  const code = SHELL.filter((path) => path.startsWith("/assets/index-"));
  // While a new version goes online, the page can still come from the old one.
  if (!code.every((path) => text.includes(path)) || text.includes('content="required"') !== (SIGN_IN === "required")) throw new Error("The page is from another version.");
  // Courses opened in the version before must still open without a connection in this one.
  const opened = new Set();
  for (const name of await ours()) for (const request of await (await caches.open(name)).keys()) opened.add(courseOf(new URL(request.url).pathname));
  const courses = Object.keys(COURSES).filter((id) => opened.has(id)).map((id) => COURSES[id]);
  // Names under /assets/ change with their content, so a file kept before is the same file.
  const files = await Promise.all([...SHELL, ...courses].map(async (path) => [path, (path.startsWith("/assets/") && (await caches.match(path))) || (await fetchNew(path))]));
  const cache = await caches.open(CACHE);
  await Promise.all([...files, ["/", page]].map(([path, res]) => cache.put(path, res)));
}

/** Keeps the version before as well: a tab that still shows it may open another course. */
async function activate() {
  const old = (await ours()).filter((name) => name !== CACHE);
  await Promise.all(old.slice(0, -1).map((name) => caches.delete(name)));
  await self.clients.claim();
}

async function fileFor(path) {
  const kept = (await (await caches.open(CACHE)).match(path)) ?? (await caches.match(path));
  if (kept) return kept;
  const res = await fetch(path);
  await keep(path, res.clone());
  return res;
}

const keep = async (path, res) => {
  if (res.ok && !res.headers.get("content-type")?.includes("text/html")) await (await caches.open(CACHE)).put(path, res).catch(() => {});
};

self.addEventListener("install", (e) => e.waitUntil(install()));
self.addEventListener("activate", (e) => e.waitUntil(activate()));
self.addEventListener("fetch", (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== "GET" || origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    if (pathname === "/") e.respondWith(caches.open(CACHE).then((c) => c.match("/")).then((page) => page ?? fetch(e.request)));
  } else if (pathname.startsWith("/assets/") || SHELL.includes(pathname)) e.respondWith(fileFor(pathname));
});
self.addEventListener("message", (e) => {
  if (e.data === "update") void self.skipWaiting();
  // What the page has loaded: on the first visit before this worker was there, or while this version waits for its turn.
  if (Array.isArray(e.data?.loaded)) {
    const paths = new Set(e.data.loaded.map((path) => COURSES[courseOf(path)]).filter(Boolean));
    e.waitUntil(Promise.all([...paths].map((path) => fileFor(path).then((res) => keep(path, res)).catch(() => {}))));
  }
});
