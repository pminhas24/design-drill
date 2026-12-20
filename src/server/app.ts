import express from "express";
import path from "node:path";
import { health } from "../shared/health.js";

export const VERSION = "0.1.0";

export function createApp(clientDir?: string) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json(health(VERSION));
  });

  if (clientDir) {
    app.use(express.static(clientDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(clientDir, "index.html"));
    });
  }
  return app;
}
