import type { Question } from "../content/types.js";

/** A calendar day in the person's own time zone, as YYYY-MM-DD. */
export type DayKey = string;

export function dayKeyOf(date: Date): DayKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(day: DayKey, n: number): DayKey {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  // Noon avoids daylight saving edges.
  return dayKeyOf(new Date(y, m - 1, d + n, 12));
}

/** Small deterministic random number generator seeded from a string. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Choices in display order, where the correct one landed, and each one's original index. */
export function displayChoices(q: { id: string; choices: string[]; answer: number }, day: DayKey) {
  const order = shuffle(
    q.choices.map((_, i) => i),
    seededRandom(`${day}:${q.id}`),
  );
  return { choices: order.map((i) => q.choices[i]!), answer: order.indexOf(q.answer), order };
}

// ---------- progress ----------

/** Days until the next review, by box. A miss sends a question back to box 0. */
export const REVIEW_GAPS = [1, 3, 7, 14, 30] as const;

export type Attempt = { box: number; due: DayKey; lastCorrect: boolean };

export type Progress = {
  version: 1;
  attempts: Record<string, Attempt>;
  streak: { count: number; lastDay: DayKey | null };
  history: Record<DayKey, { correct: number; total: number }>;
  /** Today's drill, frozen when it starts so answering does not change the set. */
  session: Session | null;
};

export type Session = { day: DayKey; ids: string[]; results: Record<string, boolean>; open?: OpenQuestion };

/** The question on screen, saved so a reload shows it exactly as it was left. */
export type OpenQuestion = {
  id: string;
  /** Multiple choice: the pick, as an index into the question's own `choices`. */
  picked?: number;
  /** Short answer: what has been typed, and whether the sample answer has been shown. */
  text?: string;
  revealed?: boolean;
};

export function emptyProgress(): Progress {
  return { version: 1, attempts: {}, streak: { count: 0, lastDay: null }, history: {}, session: null };
}

export function isFinished(s: Session): boolean {
  return s.ids.every((id) => id in s.results);
}

function isUnderway(s: Session): boolean {
  return s.open !== undefined || (!isFinished(s) && Object.keys(s.results).length > 0);
}

/** Whether the question on screen can still be shown: it is in the bank, and any pick is one of its choices. */
function fitsBank(open: OpenQuestion, questions: Question[]): boolean {
  const q = questions.find((x) => x.id === open.id);
  return q !== undefined && (open.picked === undefined || (q.kind === "choice" && open.picked < q.choices.length));
}

/** Drops what no longer matches the bank, so a saved session never waits for a question that cannot be shown. */
function fitToBank(p: Progress, questions: Question[]): Progress {
  const s = p.session;
  const known = new Set(questions.map((q) => q.id));
  if (!s) return p;
  const open = s.open && fitsBank(s.open, questions) ? s.open : undefined;
  if (open === s.open && s.ids.every((id) => known.has(id))) return p;
  const ids = s.ids.filter((id) => known.has(id));
  if (ids.length === 0) return { ...p, session: null };
  const results = Object.fromEntries(Object.entries(s.results).filter(([id]) => known.has(id)));
  const session = { ...s, ids, results, open };
  const next = { ...p, session };
  if (!isFinished(session) || p.history[s.day]) return next;
  return completeDay(next, s.day, Object.values(results).filter(Boolean).length, ids.length);
}

/** The session to show on `day`: that day's, or one left unfinished the day before, or else a new one. */
export function sessionFor(saved: Progress, questions: Question[], day: DayKey): Progress {
  const p = fitToBank(saved, questions);
  const s = p.session;
  if (s && (s.day === day || (isUnderway(s) && addDays(s.day, 1) === day))) return p;
  const ids = pickDaily(questions, p, day).map((q) => q.id);
  return { ...p, session: { day, ids, results: {} } };
}

/**
 * Records one answer in the current session and in the review schedule. Finishes the day after the last one.
 * A drill finished past midnight counts for the day it began; reviews are spaced from `day`, when it was answered.
 * Pass `picked` for multiple choice, to keep the question open until the person has read the feedback.
 */
export function answer(p: Progress, id: string, correct: boolean, day: DayKey, picked?: number): Progress {
  const s = p.session;
  if (!s || !s.ids.includes(id) || id in s.results) return p;
  const results = { ...s.results, [id]: correct };
  const open = picked === undefined ? undefined : { id, picked };
  let next: Progress = { ...recordAnswer(p, id, correct, day), session: { ...s, results, open } };
  if (Object.keys(results).length === s.ids.length) {
    const right = Object.values(results).filter(Boolean).length;
    next = completeDay(next, s.day, right, s.ids.length);
  }
  return next;
}

/** Saves or clears the question on screen without answering it. */
export function setOpen(p: Progress, open: OpenQuestion | undefined): Progress {
  return p.session ? { ...p, session: { ...p.session, open } } : p;
}

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);
const isDay = (v: unknown): v is DayKey =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && addDays(v, 0) === v;
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

const isAttempt = (v: unknown): v is Attempt =>
  isObject(v) && isCount(v.box) && v.box < REVIEW_GAPS.length && isDay(v.due) && typeof v.lastCorrect === "boolean";
const isDayResult = (v: unknown): v is { correct: number; total: number } =>
  isObject(v) && isCount(v.correct) && isCount(v.total) && v.correct <= v.total;
const isStreak = (v: unknown): v is Progress["streak"] =>
  isObject(v) && isCount(v.count) && (v.lastDay === null || isDay(v.lastDay));

function isOpen(v: unknown, results: Fields): v is OpenQuestion {
  if (!isObject(v) || typeof v.id !== "string") return false;
  // A pick is saved together with its result. Typed text only exists before there is one.
  if (v.id in results !== (v.picked !== undefined)) return false;
  return (
    (v.picked === undefined || isCount(v.picked)) &&
    (v.text === undefined || typeof v.text === "string") &&
    (v.revealed === undefined || typeof v.revealed === "boolean")
  );
}

function isSession(v: unknown): v is Session {
  if (!isObject(v) || !isDay(v.day) || !Array.isArray(v.ids) || !isObject(v.results)) return false;
  const { ids, results, open } = v;
  return (
    ids.length > 0 &&
    new Set(ids).size === ids.length &&
    ids.every((id) => typeof id === "string") &&
    Object.entries(results).every(([id, r]) => ids.includes(id) && typeof r === "boolean") &&
    (open === undefined || (isOpen(open, results) && ids.includes(open.id)))
  );
}

/** Keeps every valid part of saved progress. `damaged` is true if anything had to be dropped. */
export function readProgress(value: unknown): { progress: Progress; damaged: boolean } | null {
  if (!isObject(value) || value.version !== 1) return null;
  const progress = emptyProgress();
  let damaged = false;
  const entries = <T>(v: unknown, valid: (k: string, x: unknown) => boolean): Record<string, T> => {
    if (!isObject(v)) {
      damaged = true;
      return {};
    }
    const good = Object.entries(v).filter(([k, x]) => valid(k, x));
    if (good.length < Object.keys(v).length) damaged = true;
    return Object.fromEntries(good) as Record<string, T>;
  };
  progress.attempts = entries(value.attempts, (_, a) => isAttempt(a));
  progress.history = entries(value.history, (day, r) => isDay(day) && isDayResult(r));
  if (isStreak(value.streak)) progress.streak = value.streak;
  else damaged = true;
  if (isSession(value.session)) progress.session = value.session;
  else if (value.session !== null) damaged = true;
  return { progress, damaged };
}

/** Reads stored progress, keeping what it can and falling back to empty progress if nothing is usable. */
export function parseProgress(raw: string | null): Progress {
  try {
    return readProgress(JSON.parse(raw ?? "null"))?.progress ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function recordAnswer(p: Progress, id: string, correct: boolean, day: DayKey): Progress {
  const prev = p.attempts[id];
  const box = correct ? Math.min((prev?.box ?? -1) + 1, REVIEW_GAPS.length - 1) : 0;
  const gap = correct ? REVIEW_GAPS[box]! : 1;
  return {
    ...p,
    attempts: { ...p.attempts, [id]: { box, due: addDays(day, gap), lastCorrect: correct } },
  };
}

export function completeDay(p: Progress, day: DayKey, correct: number, total: number): Progress {
  const { lastDay, count } = p.streak;
  const history = { ...p.history, [day]: { correct, total } };
  if (lastDay && day < lastDay) return { ...p, history };
  let next = 1;
  if (lastDay === day) next = count;
  else if (lastDay && addDays(lastDay, 1) === day) next = count + 1;
  return {
    ...p,
    streak: { count: next, lastDay: day },
    history,
  };
}

/** The streak as it stands today: it lapses once a whole day is missed. Travel west can make the last day tomorrow. */
export function currentStreak(p: Progress, today: DayKey): number {
  const { lastDay, count } = p.streak;
  if (!lastDay) return 0;
  return [-1, 0, 1].some((n) => addDays(today, n) === lastDay) ? count : 0;
}

export const DAILY_SIZE = 5;
export const MAX_REVIEWS = 2;

/**
 * Today's drill: up to two questions due for review, then new questions, then older ones.
 * The same day and progress always give the same set.
 */
export function pickDaily(questions: Question[], p: Progress, day: DayKey, size = DAILY_SIZE): Question[] {
  const rand = seededRandom(`daily:${day}`);
  const byId = new Map(questions.map((q) => [q.id, q]));

  const due = Object.entries(p.attempts)
    .filter(([id, a]) => a.due <= day && byId.has(id))
    .sort(([, a], [, b]) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box))
    .slice(0, MAX_REVIEWS)
    .map(([id]) => byId.get(id)!);

  const chosen = new Set(due.map((q) => q.id));
  const unseen = shuffle(
    questions.filter((q) => !p.attempts[q.id] && !chosen.has(q.id)),
    rand,
  ).sort((a, b) => a.difficulty - b.difficulty);
  const seen = shuffle(
    questions.filter((q) => p.attempts[q.id] && !chosen.has(q.id)),
    rand,
  );

  return [...due, ...unseen, ...seen].slice(0, size);
}
