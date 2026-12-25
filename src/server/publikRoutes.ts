import { Router, type CookieOptions, type NextFunction, type Request, type Response } from "express";
import type { Publik } from "./publik.js";

// The __Host- prefix makes browsers refuse this cookie unless it is Secure and set by this exact host.
const COOKIE = "__Host-design-drill";
const OPTIONS: CookieOptions = { httpOnly: true, secure: true, sameSite: "strict", path: "/" };
const YEAR_MS = 365 * 24 * 60 * 60_000;

export function publikRoutes(publik: Publik | null): Router {
  const routes = Router();
  routes.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    const from = req.get("sec-fetch-site");
    if (req.method !== "GET" && from && from !== "same-origin") return void res.status(403).json({ error: "Wrong site." });
    next();
  });

  if (!publik) {
    routes.get("/status", (_req, res) => void res.json({ enabled: false }));
    return routes;
  }

  routes.get("/status", async (req, res) => {
    const status = await publik.status(sessionId(req));
    if (status.state === "expired") res.clearCookie(COOKIE, OPTIONS);
    res.json(status);
  });

  routes.post("/sign-in", async (req, res) => {
    const old = sessionId(req);
    const { id, start } = await publik.signIn(old, req.body?.usage !== false);
    if (id && id !== old) res.cookie(COOKIE, id, { ...OPTIONS, maxAge: YEAR_MS });
    res.json(start);
  });

  routes.post("/sign-out", async (req, res) => {
    const id = sessionId(req);
    if (id) await publik.signOut(id);
    res.clearCookie(COOKIE, OPTIONS);
    res.json({ ok: true });
  });

  routes.post("/usage", async (req, res) => {
    const id = sessionId(req);
    if (id) await publik.setUsage(id, req.body?.on === true);
    res.json(await publik.status(id));
  });

  routes.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(`publik: request failed (${e instanceof Error ? e.name : "unknown error"})`);
    res.status(500).json({ error: "Something went wrong." });
  });
  return routes;
}

function sessionId(req: Request): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && value) return value;
  }
  return null;
}
