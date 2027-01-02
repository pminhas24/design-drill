import type { CourseProgress, Progress } from "./daily.js";

/**
 * A lab under way or done. `work` is all that was done in it, in order, and doing it again from the start gives the same state:
 * the lines typed into a terminal, or the choices made on a board. Labs stand apart from lessons, so nothing else counts them.
 */
export type LabState = {
  /** When something in it last changed. */
  at: number;
  work: string[];
  /** How many hints are open. */
  hints: number;
  /** The solution has been shown. */
  solution?: true;
  /** When it was last finished. It stays when the lab is started over. */
  done?: number;
};

/** Enough for any lab, and little enough to do again each time the lab is opened. */
export const MAX_STEPS = 400;
/** What one lab may take up in an account, in characters. */
const MAX_ACCOUNT = 8000;

const NEW: LabState = { at: 0, work: [], hints: 0 };
export const labState = (c: CourseProgress, lab: string): LabState => c.labs?.[lab] ?? NEW;
export const isLabDone = (c: CourseProgress, lab: string) => c.labs?.[lab]?.done !== undefined;
export const isLabStarted = (c: CourseProgress, lab: string) => (c.labs?.[lab]?.work.length ?? 0) > 0;

function edit(p: Progress, course: string, lab: string, change: (s: LabState) => LabState): Progress {
  const c = p.courses[course] ?? { lessons: {}, tests: {}, runs: {}, last: null };
  return { ...p, courses: { ...p.courses, [course]: { ...c, labs: { ...c.labs, [lab]: change(labState(c, lab)) } } } };
}

export const setWork = (p: Progress, course: string, lab: string, work: string[], now = Date.now()) => edit(p, course, lab, (s) => ({ ...s, work, at: now }));
export const openHint = (p: Progress, course: string, lab: string, now = Date.now()) => edit(p, course, lab, (s) => ({ ...s, hints: s.hints + 1, at: now }));
export const showSolution = (p: Progress, course: string, lab: string, now = Date.now()) => edit(p, course, lab, (s) => ({ ...s, solution: true, at: now }));
export const finishLab = (p: Progress, course: string, lab: string, now = Date.now()) => edit(p, course, lab, (s) => ({ ...s, at: now, done: now }));
/** Back to the start. That it was done once still counts. */
export const restartLab = (p: Progress, course: string, lab: string, now = Date.now()) => edit(p, course, lab, ({ done }) => ({ at: now, work: [], hints: 0, ...(done === undefined ? {} : { done }) }));

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
export function isLabState(v: unknown): v is LabState {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    isCount(s.at) && isCount(s.hints) && (s.done === undefined || isCount(s.done)) && (s.solution === undefined || s.solution === true) &&
    Array.isArray(s.work) && s.work.length <= MAX_STEPS && s.work.every((w) => typeof w === "string")
  );
}

/** The newest state of a lab counts as a whole, and where neither is newer, `y`. One that was done on either device is done. */
export function mergeLab(x: LabState, y: LabState): LabState {
  const { done: _, ...newest } = x.at > y.at ? x : y;
  const done = Math.max(x.done ?? -1, y.done ?? -1);
  return done < 0 ? newest : { ...newest, done };
}

/** As kept in an account. What was done in a finished lab is no longer needed, and very long work stays on its device. */
export function labForAccount({ at, work, hints, solution, done }: LabState, now: number): LabState {
  const over = (done !== undefined && done >= at) || work.join("").length > MAX_ACCOUNT;
  return { at: Math.min(at, now), work: over ? [] : work, hints, ...(solution ? { solution } : {}), ...(done === undefined ? {} : { done: Math.min(done, now) }) };
}
