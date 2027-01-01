import { Router, type CookieOptions, type NextFunction, type Request, type Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { SignInStart } from "../shared/account.js";
import type { Publik } from "./publik.js";

// The __Host- prefix makes browsers refuse this cookie unless it is Secure and set by this exact host.
const COOKIE = "__Host-design-drill";
const OPTIONS: CookieOptions = { httpOnly: true, secure: true, sameSite: "strict", path: "/" };
const YEAR_MS = 365 * 24 * 60 * 60_000;
/** Attempts for one address in 15 minutes. People in one office or school can share an address. */
const SIGN_IN_LIMIT = 20;

export function publikRoutes(publik: Publik | null, sync = false): Router {
  const routes = Router();
  routes.use(sameSiteOnly);

  if (!publik) {
    routes.get("/status", (_req, res) => void res.json({ enabled: false }));
    return routes;
  }

  const sessionId = (req: Request) => sessionIdOf(req, publik);

  routes.get("/status", async (req, res) => {
    const { status, gone } = await publik.status(sessionId(req));
    if (gone) res.clearCookie(COOKIE, OPTIONS);
    res.json({ ...status, sync });
  });

  const limit = rateLimit({
    windowMs: 15 * 60_000,
    limit: SIGN_IN_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(addressOf(req)),
    message: { state: "too_many" } satisfies SignInStart,
    // X-Forwarded-For is left alone on purpose, so its warning does not apply.
    validate: { xForwardedForHeader: false },
  });
  routes.post("/sign-in", limit, async (req, res) => {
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
    res.json({ ...(await publik.status(id)).status, sync });
  });

  routes.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(`publik: request failed (${e instanceof Error ? e.name : "unknown error"})`);
    res.status(500).json({ error: "Something went wrong." });
  });
  return routes;
}

/** Refuses changes that another site's page asks for, and keeps answers out of caches. */
export function sameSiteOnly(req: Request, res: Response, next: NextFunction): void {
  res.set("Cache-Control", "no-store");
  const from = req.get("sec-fetch-site");
  if (req.method !== "GET" && from && from !== "same-origin") return void res.status(403).json({ error: "Wrong site." });
  next();
}

/** The session in the cookie, if this server made it. */
export function sessionIdOf(req: Request, publik: Publik): string | null {
  const id = cookieOf(req);
  return id && publik.isOurs(id) ? id : null;
}

/**
 * The visitor's address. On Render every request comes from its proxy, and Cloudflare in front of it sets CF-Connecting-IP
 * itself. The start of X-Forwarded-For is whatever the visitor sent. Anywhere else the header proves nothing.
 */
export function addressOf(req: Request): string {
  const visitor = process.env.RENDER === "true" ? req.get("cf-connecting-ip") : undefined;
  return visitor || req.ip || "unknown";
}

function cookieOf(req: Request): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && value) return value;
  }
  return null;
}
