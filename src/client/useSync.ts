import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { emptyProgress, type Progress } from "../shared/daily.js";
import { forAccount, mergeProgress } from "../shared/merge.js";
import type { SyncAnswer, SyncRequest } from "../shared/sync.js";
import { forgetAside, loadSyncMark, saveProgress, saveSyncMark, setAside, takeBack } from "./storage.js";
import { parseRoute } from "./useRoute.js";

/** Long enough that a free database can sleep between visits, short enough that two devices feel like one. */
const EVERY_MS = 5 * 60_000;
/** After a save that failed. */
const RETRY_MS = 60_000;
/** Browsers finish a request after the page closes only if it is smaller than 64 KB. */
const KEEPALIVE_MAX = 60_000;

export type Sync = {
  /** Signed in, on a server that saves progress. */
  on: boolean;
  /** "waiting": something has changed since the last save. */
  state: "waiting" | "saved" | "failed";
  now: () => Promise<void>;
  /** Deletes the progress in the account and here. Returns false when the account could not be reached. */
  remove: () => Promise<boolean>;
};

/**
 * Saves progress to the signed-in account and brings in what other devices saved. This browser's own copy always comes first:
 * the app never waits for the account, and works the same while it cannot be reached. To let a free database sleep, it saves
 * when the app opens, when a drill, lesson or test is finished, when the page is put away, and otherwise every few minutes.
 */
export function useSync(on: boolean, progress: Progress, show: (p: Progress) => void): Sync {
  const latest = useRef({ on, progress, show });
  latest.current = { on, progress, show };
  const [saved, setSaved] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  /** Counts failures, so that each one sets the timer for the next try. */
  const [failures, setFailures] = useState(0);
  const lastTry = useRef(0);
  const savedRef = useRef<string | null>(null);
  const running = useRef<Promise<void> | null>(null);

  const text = useMemo(() => (on ? textOf(progress) : null), [on, progress]);
  const dirty = text !== saved;

  /** Replaces what is on screen and in storage at once, so the account's mark can never be newer than the progress. */
  const replace = (next: Progress, answer: SyncAnswer) => {
    saveProgress(next);
    saveSyncMark({ account: answer.account, epoch: answer.epoch });
    // What an effect has not yet saved must not be read as the newest.
    latest.current.progress = next;
    latest.current.show(next);
  };
  const settle = (value: string | null) => {
    savedRef.current = value;
    setSaved(value);
  };

  const run = async () => {
    lastTry.current = Date.now();
    const mark = loadSyncMark();
    try {
      const answer = await call("sync", { account: mark?.account ?? null, epoch: mark?.epoch ?? null, progress: forAccount(latest.current.progress, Date.now()) });
      if (!latest.current.on) return;
      const local = latest.current.progress;
      if (answer.state === "merged") {
        replace(bringIn(answer.progress, local), answer);
      } else if (answer.state === "deleted") {
        replace(answer.progress, answer);
      } else {
        // Someone else signed in. What is here belongs to the account before.
        if (!mark || !setAside(mark.account, local)) throw new Error("could not set progress aside");
        const own = takeBack(answer.account);
        replace(own ? mergeProgress(answer.progress, own) : answer.progress, answer);
        forgetAside(answer.account);
      }
      settle(textOf(answer.progress));
      setFailed(false);
    } catch {
      setFailed(true);
      setFailures((n) => n + 1);
    }
  };
  const now = useCallback((): Promise<void> => {
    if (!latest.current.on) return Promise.resolve();
    running.current ??= run().finally(() => (running.current = null));
    return running.current;
  }, []);

  useEffect(() => {
    settle(null);
    setFailed(false);
    if (on) void now();
  }, [on, now]);

  const finished = finishedIn(progress);
  useEffect(() => {
    if (savedRef.current !== null && textOf(latest.current.progress) !== savedRef.current) void now();
  }, [finished, now]);

  useEffect(() => {
    if (!on || !dirty) return;
    const timer = setTimeout(() => void now(), Math.max(1000, lastTry.current + (failed ? RETRY_MS : EVERY_MS) - Date.now()));
    return () => clearTimeout(timer);
  }, [on, dirty, failed, failures, now]);

  useEffect(() => {
    const onChange = () => {
      const { on, progress } = latest.current;
      if (!on) return;
      const old = Date.now() - lastTry.current > EVERY_MS;
      if (document.visibilityState === "hidden" ? textOf(progress) !== savedRef.current : old) void now();
    };
    const onLine = () => void now();
    document.addEventListener("visibilitychange", onChange);
    window.addEventListener("online", onLine);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      window.removeEventListener("online", onLine);
    };
  }, [now]);

  const remove = async () => {
    try {
      // A save under way could otherwise arrive after the delete.
      await running.current;
      const answer = await call("delete", {});
      replace(emptyProgress(), answer);
      settle(textOf(emptyProgress()));
      setFailed(false);
      return true;
    } catch {
      return false;
    }
  };

  return { on, state: failed ? "failed" : dirty ? "waiting" : "saved", now, remove };
}

/** Adds what the account has to what is here, without moving the lesson, test or lab that is on screen. */
function bringIn(account: Progress, local: Progress): Progress {
  const next = mergeProgress(account, local);
  const route = parseRoute(location.hash);
  const here = route.screen === "item" ? local.courses[route.course] : undefined;
  if (route.screen !== "item" || !here) return next;
  const course = next.courses[route.course]!;
  const [run, lab] = [here.runs[route.item], here.labs?.[route.item]];
  if (run) return { ...next, courses: { ...next.courses, [route.course]: { ...course, runs: { ...course.runs, [route.item]: run } } } };
  if (lab) return { ...next, courses: { ...next.courses, [route.course]: { ...course, labs: { ...course.labs, [route.item]: lab } } } };
  return next;
}

/** Progress as the account keeps it. A drill nobody has begun is left out: every device proposes its own. */
function textOf(p: Progress): string {
  const { session, ...rest } = forAccount(p, Date.now());
  const sorted = (_: string, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
  return JSON.stringify({ ...rest, session: session && Object.keys(session.results).length > 0 ? session : null }, sorted);
}

/** Changes when a drill, lesson, test or lab is finished, or the subjects of the drill change. */
function finishedIn(p: Progress): string {
  const courses = Object.values(p.courses).flatMap((c) => [...Object.values(c.lessons), ...Object.values(c.tests).map((t) => t.at), ...Object.values(c.labs ?? {}).map((l) => l.done)]);
  return [Object.keys(p.history).length, p.drill?.at, ...courses].join();
}

async function call(action: "sync" | "delete", request: SyncRequest | object): Promise<SyncAnswer> {
  const body = JSON.stringify(request);
  const res = await fetch(`/api/progress/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: body.length < KEEPALIVE_MAX,
  });
  if (!res.ok) throw new Error(`${action}: ${res.status}`);
  return (await res.json()) as SyncAnswer;
}
