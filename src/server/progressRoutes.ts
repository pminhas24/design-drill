import { createHash } from "node:crypto";
import express, { Router, type NextFunction, type Request, type Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { emptyProgress, readProgress } from "../shared/daily.js";
import { forAccount, mergeProgress } from "../shared/merge.js";
import type { SyncAnswer } from "../shared/sync.js";
import type { ProgressStore } from "./progressStore.js";
import type { Publik } from "./publik.js";
import { addressOf, sameSiteOnly, sessionIdOf } from "./publikRoutes.js";

/** Several times what all of today's questions take, and little enough for the free database. */
const MAX_BYTES = 400_000;
/** Requests from one address in 15 minutes. A browser in use sends a few. */
const LIMIT = 300;

/** Progress in a person's account. It is saved under publik's ID for the person in this app, never under their handle. */
export function progressRoutes(publik: Publik, store: ProgressStore, now: () => number = Date.now): Router {
  const routes = Router();
  routes.use(sameSiteOnly);
  routes.use(
    rateLimit({
      windowMs: 15 * 60_000,
      limit: LIMIT,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      keyGenerator: (req) => ipKeyGenerator(addressOf(req)),
      message: { error: "Too many requests." },
      validate: { xForwardedForHeader: false },
    }),
  );
  routes.use(express.json({ limit: MAX_BYTES }));

  // One change at a time for each person, so that two devices cannot undo each other.
  const queues = new Map<string, Promise<unknown>>();
  const inTurn = <T>(person: string, work: () => Promise<T>): Promise<T> => {
    const run = (queues.get(person) ?? Promise.resolve()).then(work);
    const settled = run
      .catch(() => {})
      .then(() => {
        if (queues.get(person) === settled) queues.delete(person);
      });
    queues.set(person, settled);
    return run;
  };

  /** Answers the request itself when there is nobody to save for. */
  const personOf = async (req: Request, res: Response): Promise<string | null> => {
    const id = sessionIdOf(req, publik);
    const found = id ? await publik.person(id) : ("signed_out" as const);
    if (typeof found === "object") return found.person;
    if (found === "signed_out") res.status(401).json({ error: "Sign in first." });
    else res.status(503).json({ error: "publik did not say who this is." });
    return null;
  };

  routes.post("/sync", async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const read = readProgress(body.progress);
    if (!read) return void res.status(400).json({ error: "This is not progress." });
    const person = await personOf(req, res);
    if (!person) return;
    const account = accountOf(person);
    const answer = await inTurn(person, async (): Promise<SyncAnswer | null> => {
      const saved = await store.get(person);
      const answerWith = (state: SyncAnswer["state"], progress = saved.progress): SyncAnswer => ({ state, account, epoch: saved.epoch, progress: progress ?? emptyProgress() });
      if (typeof body.account === "string" && body.account !== account) return answerWith("other_account");
      if (body.account === account && typeof body.epoch === "number" && body.epoch < saved.epoch) return answerWith("deleted");
      const next = forAccount(saved.progress ? mergeProgress(saved.progress, read.progress) : read.progress, now());
      const text = JSON.stringify(next);
      if (text.length > MAX_BYTES) return null;
      if (text !== JSON.stringify(saved.progress)) await store.put(person, { epoch: saved.epoch, progress: next });
      return answerWith("merged", next);
    });
    if (!answer) return void res.status(413).json({ error: "Too much progress." });
    res.json(answer);
  });

  routes.post("/delete", async (req, res) => {
    const person = await personOf(req, res);
    if (!person) return;
    const epoch = await inTurn(person, async () => {
      const next = (await store.get(person)).epoch + 1;
      await store.put(person, { epoch: next, progress: null });
      return next;
    });
    res.json({ state: "deleted", account: accountOf(person), epoch, progress: emptyProgress() } satisfies SyncAnswer);
  });

  routes.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (e as { status?: unknown } | null)?.status;
    // The body parser's own answers: too large, or not JSON.
    if (typeof status === "number" && status >= 400 && status < 500) return void res.status(status).json({ error: "The request could not be read." });
    console.error(`progress: request failed (${e instanceof Error ? e.name : "unknown error"})`);
    res.status(503).json({ error: "Progress cannot be saved right now." });
  });
  return routes;
}

/** Lets a browser see that the account has changed, without showing it publik's ID. */
const accountOf = (person: string) => createHash("sha256").update(`design-drill account\n${person}`).digest("base64url").slice(0, 16);
