import type { Question, QuestionBody } from "../content/types.js";
import { isLabState, type LabState } from "./labs.js";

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

type Choices = { id: string; choices: string[]; answer: number };

/** Choices in display order, where the correct one landed, and each one's original index. */
function arrange(q: Choices, order: number[]) {
  return { choices: order.map((i) => q.choices[i]!), answer: order.indexOf(q.answer), order };
}

/**
 * The choices in a mixed order. The same day, question and last answer always give the same order, so a reload changes nothing.
 * After an answer the order is a new one, and the correct choice is never where it was the time before.
 */
export function displayChoices(q: Choices, day: DayKey, last?: Attempt) {
  const indexes = q.choices.map((_, i) => i);
  const first = (on: DayKey) => shuffle(indexes, seededRandom(`${on}:${q.id}`));
  if (!last) return arrange(q, first(day));
  // Answers saved before positions were: the order then depended on the day alone.
  const spot = last.spot ?? (last.at === undefined ? -1 : first(dayKeyOf(new Date(last.at))).indexOf(q.answer));
  const rand = seededRandom(`${last.at ?? last.due}:${spot}:${q.id}`);
  const order = shuffle(indexes, rand);
  if (order.length > 1 && order.indexOf(q.answer) === spot) {
    const to = (spot + 1 + Math.floor(rand() * (order.length - 1))) % order.length;
    [order[spot], order[to]] = [order[to]!, order[spot]!];
  }
  return arrange(q, order);
}

/** The order in which an answered question was shown, as saved with it. */
export const shownChoices = (q: Choices, day: DayKey, order?: number[]) =>
  order?.length === q.choices.length && order.every((i) => i < q.choices.length) ? arrange(q, order) : displayChoices(q, day);

// ---------- progress ----------

/** Days until the next review, by box. A miss sends a question back to box 0. */
export const REVIEW_GAPS = [1, 3, 7, 14, 30] as const;

export type Attempt = {
  box: number;
  due: DayKey;
  lastCorrect: boolean;
  /** When it was answered, in milliseconds. Missing in progress saved before courses existed. */
  at?: number;
  /** Missed, and not yet answered right again on a review date. Getting it right a moment later does not clear this. */
  missed?: true;
  /** Multiple choice: where the correct choice stood on the screen, so that it stands elsewhere next time. */
  spot?: number;
};

export type TestResult = { correct: number; total: number; at: number };

export type CourseProgress = {
  /** When each lesson was last finished, by lesson id. */
  lessons: Record<string, number>;
  /** The best result of each quiz and test, by id. */
  tests: Record<string, TestResult>;
  /** Questions under way, by lesson or test id, so that each can be left and picked up again. */
  runs: Record<string, Session>;
  /** The lesson or test used last. Continue goes on from here. */
  last: string | null;
  /** Labs, by id. Missing until one is begun, and in older progress. */
  labs?: Record<string, LabState>;
  /** When every lesson and test was done for the first time. Missing until then, and in older progress. */
  finished?: number;
};

export type Progress = {
  version: 1;
  attempts: Record<string, Attempt>;
  streak: { count: number; lastDay: DayKey | null };
  history: Record<DayKey, { correct: number; total: number }>;
  /** Today's drill, frozen when it starts so answering does not change the set. */
  session: Session | null;
  /** What the person chose for the daily drill. Missing until they choose, and in older progress. */
  drill?: DrillChoice;
  /** By course id. Answers to course questions are in `attempts`, like all others. */
  courses: Record<string, CourseProgress>;
};

/** The subjects of the drill, or null for "choose for me", and when that was decided. */
export type DrillChoice = { subjects: string[] | null; at: number };

export type Session = {
  day: DayKey;
  ids: string[];
  /** The first answer to each question. The score counts these. */
  results: Record<string, boolean>;
  open?: OpenQuestion;
  /** In a lesson: missed questions that come back at the end until they are answered right, the next one first. */
  again?: string[];
  /** In the daily drill: what it was drawn from (see `drillKey`). Missing for the system design drill. */
  from?: string;
};

/** The question on screen, saved so a reload shows it exactly as it was left. */
export type OpenQuestion = {
  id: string;
  /** Multiple choice: the pick, as an index into the question's own `choices`. A typed command has 0 once it was checked. */
  picked?: number;
  /** Multiple choice: the order the choices were in when it was answered, as indexes into `choices`. */
  order?: number[];
  /** True when a missed question of a lesson came back and was answered again. */
  retry?: boolean;
  /** Short answer or command: what has been typed. For a short answer, also whether the sample answer has been shown. */
  text?: string;
  revealed?: boolean;
};

/**
 * An answer that stays on the screen with its feedback. For multiple choice, the pick, the order of the choices and the place of
 * the correct one in it. For a command, what was typed, with 0 as the pick.
 */
export type Picked = { picked: number; order?: number[]; spot?: number; text?: string };

export function emptyProgress(): Progress {
  return { version: 1, attempts: {}, streak: { count: 0, lastDay: null }, history: {}, session: null, courses: {} };
}

export function isFinished(s: Session): boolean {
  return s.ids.every((id) => id in s.results);
}

/** Whether every question has an answer and no missed one is waiting to come back. */
export const isOver = (s: Session): boolean => isFinished(s) && !s.again?.length;

function isUnderway(s: Session): boolean {
  return s.open !== undefined || (!isFinished(s) && Object.keys(s.results).length > 0);
}

/** Whether a saved pick still makes sense for the question as it is now. */
export const canBePicked = (q: QuestionBody, picked: number) => (q.kind === "choice" ? picked < q.choices.length : q.kind === "command");

/** Whether the question on screen can still be shown: it is in the bank, and any pick is one of its choices. */
function fitsBank(open: OpenQuestion, questions: QuestionBody[]): boolean {
  const q = questions.find((x) => x.id === open.id);
  return q !== undefined && (open.picked === undefined || canBePicked(q, open.picked));
}

/** Drops what no longer matches the bank, so a saved session never waits for a question that cannot be shown. */
function fitToBank(p: Progress, questions: QuestionBody[]): Progress {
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

/** How to draw a new drill. `from` says what it is drawn from, and `hold` keeps one that is on the screen. */
export type Draw = { pick: (p: Progress) => string[]; from?: string; hold?: boolean };

/**
 * The session to show on `day`: that day's, or one left unfinished the day before, or else a new one. One that nobody has
 * begun is drawn again when it would now come from something else. `questions` must hold all that a saved session may ask.
 */
export function sessionFor(saved: Progress, questions: QuestionBody[], day: DayKey, draw: Draw = { pick: (p) => pickDaily(questions, p, day).map((q) => q.id) }): Progress {
  const p = fitToBank(saved, questions);
  const s = p.session;
  if (s && (isUnderway(s) || (draw.hold && !isFinished(s))) && (s.day === day || addDays(s.day, 1) === day)) return p;
  if (s?.day === day && (isFinished(s) || s.from === draw.from)) return p;
  return { ...p, session: { day, ids: draw.pick(p), results: {}, ...(draw.from === undefined ? {} : { from: draw.from }) } };
}

/**
 * Records one answer in the current session and in the review schedule. Finishes the day after the last one.
 * A drill finished past midnight counts for the day it began; reviews are spaced from `day`, when it was answered.
 * Pass `pick` for multiple choice, to keep the question open until the person has read the feedback.
 */
export function answer(p: Progress, id: string, correct: boolean, day: DayKey, pick?: Picked): Progress {
  const session = p.session && answerIn(p.session, id, correct, pick);
  if (!session) return p;
  const next: Progress = { ...recordPractice(p, id, correct, day, undefined, pick?.spot), session };
  return isFinished(session) ? completeDay(next, session.day, rightIn(session), session.ids.length) : next;
}

/** What stays open after an answer, so that its feedback can be read. */
export const openAfter = (id: string, pick?: Picked): OpenQuestion | undefined =>
  pick && { id, picked: pick.picked, ...(pick.order && { order: pick.order }), ...(pick.text !== undefined && { text: pick.text }) };

/** A set of questions with one more answer. Null when the question is not in the set or was answered before. */
export function answerIn(s: Session, id: string, correct: boolean, pick?: Picked): Session | null {
  if (!s.ids.includes(id) || id in s.results) return null;
  return { ...s, results: { ...s.results, [id]: correct }, open: openAfter(id, pick) };
}

/** The same for a lesson, where a missed question goes to the end of the line and stays there until it is answered right. */
export function answerInLesson(s: Session, id: string, correct: boolean, pick?: Picked): Session | null {
  // A lesson begun before missed questions came back has no line yet.
  const again = s.again ?? s.ids.filter((x) => s.results[x] === false);
  const rest = again.filter((x) => x !== id);
  const line = correct ? rest : [...rest, id];
  if (isFinished(s) && s.open?.picked === undefined && again.includes(id)) {
    const open = openAfter(id, pick);
    return { ...s, again: line, open: open && { ...open, retry: true } };
  }
  const next = answerIn(s, id, correct, pick);
  return next && { ...next, again: line };
}

export const rightIn = (s: Session) => Object.values(s.results).filter(Boolean).length;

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
  isObject(v) && isCount(v.box) && v.box < REVIEW_GAPS.length && isDay(v.due) && typeof v.lastCorrect === "boolean" &&
  (v.at === undefined || isCount(v.at)) && (v.missed === undefined || v.missed === true) && (v.spot === undefined || isCount(v.spot));
const isDayResult = (v: unknown): v is { correct: number; total: number } =>
  isObject(v) && isCount(v.correct) && isCount(v.total) && v.correct <= v.total;
const isTestResult = (v: unknown): v is TestResult => isDayResult(v) && "at" in v && isCount(v.at);
const isStreak = (v: unknown): v is Progress["streak"] =>
  isObject(v) && isCount(v.count) && (v.lastDay === null || isDay(v.lastDay));

function isOpen(v: unknown, results: Fields, again: unknown[]): v is OpenQuestion {
  if (!isObject(v) || typeof v.id !== "string") return false;
  // A pick is saved together with its result. Typed text only exists before there is one, or when the question came back.
  if (v.id in results !== (v.picked !== undefined) && !(v.picked === undefined && again.includes(v.id))) return false;
  return (
    (v.picked === undefined || isCount(v.picked)) &&
    (v.order === undefined || isOrder(v.order)) &&
    (v.retry === undefined || typeof v.retry === "boolean") &&
    (v.text === undefined || typeof v.text === "string") &&
    (v.revealed === undefined || typeof v.revealed === "boolean")
  );
}

const isDrillChoice = (v: unknown): v is DrillChoice =>
  isObject(v) && isCount(v.at) && (v.subjects === null || (Array.isArray(v.subjects) && v.subjects.every((s) => typeof s === "string")));

const isOrder = (v: unknown): v is number[] => Array.isArray(v) && v.every(isCount) && new Set(v).size === v.length;

function isSession(v: unknown): v is Session {
  if (!isObject(v) || !isDay(v.day) || !Array.isArray(v.ids) || !isObject(v.results)) return false;
  const { ids, results, open, again = [] } = v;
  return (
    ids.length > 0 &&
    new Set(ids).size === ids.length &&
    ids.every((id) => typeof id === "string") &&
    Object.entries(results).every(([id, r]) => ids.includes(id) && typeof r === "boolean") &&
    Array.isArray(again) &&
    new Set(again).size === again.length &&
    again.every((id) => typeof id === "string" && results[id] === false) &&
    (v.from === undefined || typeof v.from === "string") &&
    (open === undefined || (isOpen(open, results, again) && ids.includes(open.id)))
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
  if (isDrillChoice(value.drill)) progress.drill = value.drill;
  else if (value.drill !== undefined) damaged = true;
  // Progress saved before courses existed has none, and that is not damage.
  if (value.courses !== undefined) {
    for (const [id, c] of Object.entries(entries<Fields>(value.courses, (_, x) => isObject(x)))) {
      const last = typeof c.last === "string" ? c.last : null;
      if (last === null && c.last !== null) damaged = true;
      progress.courses[id] = {
        lessons: entries(c.lessons, (_, at) => isCount(at)),
        tests: entries(c.tests, (_, t) => isTestResult(t)),
        runs: entries(c.runs, (_, r) => isSession(r)),
        last,
        ...(c.labs === undefined ? {} : { labs: entries<LabState>(c.labs, (_, l) => isLabState(l)) }),
        ...(isCount(c.finished) ? { finished: c.finished } : {}),
      };
    }
  }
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

export function recordAnswer(p: Progress, id: string, correct: boolean, day: DayKey, at = Date.now(), spot?: number): Progress {
  const prev = p.attempts[id];
  const box = correct ? Math.min((prev?.box ?? -1) + 1, REVIEW_GAPS.length - 1) : 0;
  const gap = correct ? REVIEW_GAPS[box]! : 1;
  return {
    ...p,
    attempts: { ...p.attempts, [id]: { box, due: addDays(day, gap), lastCorrect: correct, at, ...(correct ? {} : { missed: true as const }), ...(spot === undefined ? {} : { spot }) } },
  };
}

/**
 * Records an answer given in the drill, in extra practice or in a course. A right
 * answer before its review date leaves the date alone. Otherwise a few rounds on one evening would push a question weeks away.
 */
export function recordPractice(p: Progress, id: string, correct: boolean, day: DayKey, at = Date.now(), spot?: number): Progress {
  const prev = p.attempts[id];
  if (!correct || !prev || prev.due <= day) return recordAnswer(p, id, correct, day, at, spot);
  return { ...p, attempts: { ...p.attempts, [id]: { ...prev, lastCorrect: true, at, ...(spot === undefined ? {} : { spot }) } } };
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
export function pickDaily<Q extends QuestionBody>(questions: Q[], p: Progress, day: DayKey, size = DAILY_SIZE): Q[] {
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

/**
 * The next question of extra practice: one due for review, then a new one, then the one whose review comes soonest.
 * `asked` holds what this round has asked, each once, the latest at the end. Once everything has been asked, it starts over.
 */
export function pickPractice(questions: Question[], p: Progress, day: DayKey, asked: string[]): Question | null {
  const fresh = questions.filter((q) => !asked.includes(q.id));
  const again = asked.map((id) => questions.find((q) => q.id === id)).find((q) => q !== undefined);
  if (fresh.length === 0) return again ?? null;
  const rank = ({ id, difficulty }: Question) => {
    const due = p.attempts[id]?.due;
    return due === undefined ? `1${difficulty}` : due <= day ? `0${due}` : `2${due}`;
  };
  return shuffle(fresh, seededRandom(`practice:${day}:${asked.length}`)).sort((a, b) => rank(a).localeCompare(rank(b)))[0]!;
}
