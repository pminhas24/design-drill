import express from "express";
import { createHash, randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";

/**
 * A stand-in for publik, for tests and `npm run dev:fake`. It follows the public docs
 * (https://publikhq.com/developers and /sdk/publik.server.ts.md), not the real service.
 */
export const FAKE = { slug: "design-drill-fake", appToken: "pat_fake_token_for_tests", installSecret: "fake-secret-for-tests-only-0123456789" };

type Install = { id: string; key: string; code: string; claimed: boolean; revoked: boolean; user: string };
/** Everyone who signs in to the stand-in is this person, on every device, unless a test says otherwise. */
export const ONE_PERSON = `u_${"1".repeat(32)}`;
type Reply = { status: number; body?: unknown };

export async function startFakePublik(port = 0) {
  const installs: Install[] = [];
  const events: { key: string; body: Record<string, unknown> }[] = [];
  const control = {
    /** "hang" never answers. A reply is sent for every API call. */
    outage: null as null | "hang" | Reply,
    walletCalls: 0,
    /** False: the list of installs is refused, as for an app that may not read it. */
    lists: true,
    listCalls: 0,
    pageSize: 500,
  };
  let origin = "";
  const app = express();
  app.use(express.json());
  app.use("/api/v1", (_req, res, next) => {
    if (control.outage === "hang") return;
    if (control.outage) return void res.status(control.outage.status).send(control.outage.body ?? "<html>busy</html>");
    next();
  });
  const urls = (i: Install) => ({
    claim_url: i.claimed ? null : `${origin}/claim/${i.code}`,
    embed_url: i.claimed ? null : `${origin}/embed/claim/${i.code}`,
  });

  app.post("/api/v1/installs", (req, res) => {
    const b = req.body as Record<string, unknown>;
    if (b.app_token !== FAKE.appToken) return void res.status(401).json({ error: { type: "invalid_app_token", message: "Wrong app token." } });
    if (b.app_slug !== FAKE.slug || b.os !== "web" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(String(b.install_id)))
      return void res.status(400).json({ error: { type: "invalid_request", message: "Bad install." } });
    const known = installs.find((i) => i.id === b.install_id);
    if (known) return void res.status(200).json(urls(known));
    const install = { id: String(b.install_id), key: `pk_live_${randomBytes(12).toString("hex")}`, code: randomBytes(6).toString("hex"), claimed: false, revoked: false, user: ONE_PERSON };
    installs.push(install);
    res.status(201).json({ key: install.key, ...urls(install) });
  });
  const byKey = (header?: string) => installs.find((i) => header === `Bearer ${i.key}`);
  app.get("/api/v1/wallet", (req, res) => {
    control.walletCalls++;
    const i = byKey(req.headers.authorization);
    if (!i || i.revoked) return void res.status(401).json({ error: { type: i ? "key_revoked" : "invalid_api_key", message: "Key rejected." } });
    res.json({ claim_state: i.claimed ? "claimed" : "anonymous", ...urls(i), account: i.claimed ? { handle: "fake-person" } : null });
  });
  app.get("/api/v1/apps/:slug/installs", (req, res) => {
    control.listCalls++;
    if (req.headers.authorization !== `Bearer ${FAKE.appToken}`) return void res.status(401).json({ error: { type: "invalid_app_token" } });
    if (!control.lists || req.params.slug !== FAKE.slug) return void res.status(403).json({ error: { type: "hosted_web_only" } });
    const from = Number(req.query.cursor ?? 0);
    const page = installs.slice(from, from + control.pageSize);
    const data = page.map((i) => ({ install_ref: createHash("sha256").update(`publik-install:${i.id}`).digest("hex"), claimed: i.claimed, user: i.claimed ? i.user : null }));
    res.json({ object: "list", data, has_more: from + page.length < installs.length, next_cursor: String(from + page.length) });
  });
  app.post("/api/v1/telemetry", (req, res) => {
    const allowed = ["v", "app", "install_id", "event", "app_version", "os", "arch"];
    if (Object.keys(req.body as object).some((k) => !allowed.includes(k))) return void res.status(400).json({ error: { message: "Unknown field." } });
    events.push({ key: String(req.headers.authorization).replace("Bearer ", ""), body: req.body as Record<string, unknown> });
    res.status(204).end();
  });

  app.get("/embed.js", (_req, res) => void res.type("js").send(EMBED_SCRIPT));
  app.get(["/embed/claim/:code", "/claim/:code"], (_req, res) => void res.type("html").send(CLAIM_PAGE));
  app.post("/embed/claim/:code", (req, res) => {
    const i = installs.find((x) => x.code === req.params.code);
    if (i) i.claimed = true;
    res.status(i ? 204 : 404).end();
  });

  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(port, "127.0.0.1", () => resolve(s));
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    origin,
    installs,
    events,
    control,
    close: () => {
      server.closeAllConnections();
      return new Promise<void>((done) => server.close(() => done()));
    },
  };
}

const CLAIM_PAGE = `<!doctype html><meta charset="utf-8"><title>Fake publik</title>
<body style="font-family:system-ui;padding:3rem 1.5rem;color:#111;background:#fff"><h1>Fake publik</h1>
<p>This is a local stand-in. No real account is used.</p>
<button id="in">Sign in</button> <button id="no">Cancel</button>
<script>
const say = (type, signed_in) => parent.postMessage({ source: "publik", type, signed_in }, "*");
document.getElementById("in").onclick = async () => {
  await fetch(location.pathname.replace(/^\\/claim/, "/embed/claim"), { method: "POST" });
  const back = new URLSearchParams(location.search).get("return_to");
  if (parent === window && back) location.assign(back); else say("done", true);
};
document.getElementById("no").onclick = () => say("close");
</script>`;

const EMBED_SCRIPT = `window.Publik = { signIn: ({ embedUrl }) => new Promise((resolve) => {
  const box = document.createElement("div"), frame = document.createElement("iframe");
  box.setAttribute("data-publik-embed", ""); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Sign in with publik");
  box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);padding:12px";
  frame.src = embedUrl; frame.title = "Sign in with publik"; frame.style.cssText = "display:block;margin:auto;max-width:460px;width:100%;height:100%;border:0;background:#fff";
  const finish = (signedIn) => { removeEventListener("message", hear); box.remove(); resolve({ signedIn }); };
  const hear = (e) => {
    if (e.source !== frame.contentWindow || e.data?.source !== "publik") return;
    if (e.data.type === "done") finish(e.data.signed_in !== false);
    if (e.data.type === "close") finish(false);
  };
  addEventListener("message", hear); box.append(frame); document.body.append(box); frame.focus();
}) };`;
