import { Router, type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { AiAnswer, PlanAnswer } from "../shared/ai.js";
import { ask, messagesFor, ownService, publikService, questionById, readRequest } from "./ai.js";
import type { Publik } from "./publik.js";
import { sameSiteOnly, sessionIdOf } from "./publikRoutes.js";

/** Requests of one person in 10 minutes, over all their devices. */
export const AI_LIMIT = 15;

const STATUS: Record<AiAnswer["state"], number> = {
  ok: 200, no_credit: 402, used_up: 429, too_many: 429, key_refused: 422, key_used_up: 422, signed_out: 401, bad_request: 400, failed: 502,
};
const send = (res: Response, answer: AiAnswer) => void res.status(STATUS[answer.state]).json(answer);

/** AI help, for signed-in people. Each call is paid from the person's own publik credit or their own key, never by the app. */
export function aiRoutes(publik: Publik): Router {
  const routes = Router();
  routes.use(sameSiteOnly);
  routes.use(async (req, res, next) => {
    const id = sessionIdOf(req, publik);
    const key = id && (await publik.keyOf(id));
    if (!id || !key) return send(res, { state: "signed_out" });
    const found = await publik.person(id);
    if (found === "signed_out") return send(res, { state: "signed_out" });
    // While publik has not said who this is, each of their browsers counts by itself.
    Object.assign(res.locals, { id, key, person: typeof found === "object" ? found.person : `session ${id}` });
    next();
  });

  routes.get("/plan", async (_req, res) => void res.json((await publik.plan(res.locals.id as string)) satisfies PlanAnswer));

  const limit = rateLimit({
    windowMs: 10 * 60_000,
    limit: AI_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (_req, res) => res.locals.person as string,
    message: { state: "too_many" } satisfies AiAnswer,
  });
  routes.post("/help", limit, async (req, res) => {
    const request = readRequest(req.body);
    const question = request && (await questionById(request.id));
    const messages = request && question && messagesFor(request, question);
    if (!request || !messages) return send(res, { state: "bad_request" });
    const service = request.own ? ownService(request.own.holder, request.own.key) : publikService(publik.origin, res.locals.key as string);
    send(res, await ask(service, request, messages));
  });

  routes.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(`ai: request failed (${e instanceof Error ? e.name : "unknown error"})`);
    send(res, { state: "failed" });
  });
  return routes;
}
