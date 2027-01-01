import express from "express";
import { readFileSync } from "node:fs";
import path from "node:path";
import { health } from "../shared/health.js";
import { aiRoutes } from "./aiRoutes.js";
import { progressRoutes } from "./progressRoutes.js";
import type { ProgressStore } from "./progressStore.js";
import { APP_VERSION, type Publik } from "./publik.js";
import { publikRoutes } from "./publikRoutes.js";

export const VERSION = APP_VERSION;

export function createApp(clientDir?: string, publik: Publik | null = null, progress: ProgressStore | null = null) {
  const app = express();
  app.disable("x-powered-by");
  // Before the general limit on a request's size: progress can be larger.
  if (publik && progress) app.use("/api/progress", progressRoutes(publik, progress));
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json(health(VERSION));
  });
  app.use("/api/publik", publikRoutes(publik, publik !== null && progress !== null));

  if (publik) app.use("/api/ai", aiRoutes(publik));

  if (clientDir) {
    let page = readFileSync(path.join(clientDir, "index.html"), "utf8");
    // The page must know before its first request that the drill waits for a sign-in.
    if (publik?.required) page = page.replace("<head>", '<head><meta name="publik-sign-in" content="required">');
    app.get("/index.html", (_req, res) => void res.type("html").send(page));
    app.use(express.static(clientDir, { index: false }));
    app.get(/^\/(?!api\/).*/, (_req, res) => void res.type("html").send(page));
  }
  return app;
}
