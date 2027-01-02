import {
  addDays, completeDay, dayKeyOf, emptyProgress, isFinished, isOver, REVIEW_GAPS, rightIn,
  type Attempt, type CourseProgress, type DayKey, type Progress, type Session, type TestResult,
} from "./daily.js";
import { labForAccount, mergeLab } from "./labs.js";

/**
 * Joins the progress of two devices. Nothing either of them has is lost: for each question the newest answer counts, past days
 * add up, and the streak is worked out from both. Where neither is newer, `b` decides, so pass the device in use as `b`.
 * Joining the same progress again changes nothing.
 */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const attempts = mergeMaps(a.attempts, b.attempts, newerAttempt);
  const merged: Progress = {
    version: 1,
    attempts,
    history: mergeMaps(a.history, b.history, (x, y) => (y.total > x.total || (y.total === x.total && y.correct > x.correct) ? y : x)),
    streak: { count: 0, lastDay: null },
    session: mergeSessions(a.session, b.session),
    courses: {},
  };
  const drill = a.drill && b.drill ? (a.drill.at > b.drill.at ? a.drill : b.drill) : (b.drill ?? a.drill);
  if (drill) merged.drill = drill;
  merged.streak = mergeStreaks(a, b, merged.history);
  for (const id of new Set([...Object.keys(a.courses), ...Object.keys(b.courses)])) {
    const [x, y] = [a.courses[id], b.courses[id]];
    merged.courses[id] = x && y ? mergeCourses(x, y, lastAnswer(a, id) > lastAnswer(b, id), attempts) : (x ?? y)!;
  }
  // Two devices can each have answered a part of the same drill, and only together have finished it.
  const s = merged.session;
  return s && isFinished(s) && !merged.history[s.day] ? completeDay(merged, s.day, rightIn(s), s.ids.length) : merged;
}

function mergeMaps<T>(a: Record<string, T>, b: Record<string, T>, choose: (x: T, y: T) => T): Record<string, T> {
  const out = { ...a };
  for (const [key, y] of Object.entries(b)) out[key] = Object.hasOwn(a, key) ? choose(a[key]!, y) : y;
  return out;
}

/** When a question was answered. Older progress has no time, but the review date says on which day it was. */
function answeredAt(x: Attempt): number {
  if (x.at !== undefined) return x.at;
  const [y, m, d] = addDays(x.due, x.lastCorrect ? -REVIEW_GAPS[x.box]! : -1).split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d, 12);
}

function newerAttempt(x: Attempt, y: Attempt): Attempt {
  const later = answeredAt(y) - answeredAt(x) || (y.at === undefined ? 0 : 1) - (x.at === undefined ? 0 : 1);
  // With nothing else to go by, the one that comes back sooner: one review too many does no harm.
  return later > 0 || (later === 0 && (y.box < x.box || (y.box === x.box && !y.lastCorrect && x.lastCorrect))) ? y : x;
}

/** The unbroken run of days up to the last one, over the past days and the days each streak itself stands for. */
function mergeStreaks(a: Progress, b: Progress, history: Progress["history"]): Progress["streak"] {
  const spans = [a.streak, b.streak].flatMap(({ count, lastDay }) => (lastDay && count > 0 ? [{ from: addDays(lastDay, 1 - Math.min(count, 36_500)), to: lastDay, count }] : []));
  const lastDay = spans.map((s) => s.to).sort().at(-1);
  if (!lastDay) return { count: 0, lastDay: null };
  let count = 0;
  for (let day = lastDay; ; ) {
    const from = spans.filter((s) => s.from <= day && day <= s.to).map((s) => s.from).sort()[0] ?? (history[day] ? day : null);
    if (from === null) break;
    for (; day >= from; day = addDays(day, -1)) count++;
  }
  return { count, lastDay };
}

const answers = (s: Session) => Object.keys(s.results).length;
const sameSet = (x: Session, y: Session) => x.day === y.day && x.ids.length === y.ids.length && x.ids.every((id) => y.ids.includes(id));

/** Both devices' answers to the same questions. The question on screen stays as it is on `y`. */
function join(x: Session, y: Session): Session {
  const results = { ...x.results, ...y.results };
  if (!x.again && !y.again) return { ...y, results };
  // A missed question stops coming back once either device has had it answered right.
  const waits = (s: Session, id: string) => !(s.again && s.results[id] === false && !s.again.includes(id));
  const line = [...new Set([...(y.again ?? []), ...(x.again ?? []), ...y.ids])];
  return { ...y, results, again: line.filter((id) => results[id] === false && waits(x, id) && waits(y, id)) };
}

/** An open question without a pick is one not yet answered, so it must go once the other device has answered it. */
function closeAnswered(s: Session): Session {
  return s.open && s.open.picked === undefined && s.open.id in s.results && !s.again?.includes(s.open.id) ? { ...s, open: undefined } : s;
}

function mergeSessions(x: Session | null, y: Session | null): Session | null {
  if (!x || !y) return x ?? y;
  if (sameSet(x, y)) return closeAnswered(join(x, y));
  const used = (s: Session) => answers(s) > 0 || s.open !== undefined;
  // A drill nobody has touched is only a proposal. It gives way to one under way, also yesterday's.
  if (used(x) !== used(y)) {
    const [touched, other] = used(x) ? [x, y] : [y, x];
    if (!(isFinished(touched) && touched.day < other.day) && touched.day >= addDays(other.day, -1)) return touched;
  }
  if (x.day !== y.day) return x.day > y.day ? x : y;
  if (isFinished(x) !== isFinished(y)) return isFinished(x) ? x : y;
  return answers(x) > answers(y) ? x : y;
}

function lastAnswer(p: Progress, course: string): number {
  return Object.entries(p.attempts).reduce((latest, [id, a]) => (id.startsWith(`${course}/`) ? Math.max(latest, answeredAt(a)) : latest), 0);
}

function mergeCourses(x: CourseProgress, y: CourseProgress, xIsNewer: boolean, attempts: Progress["attempts"]): CourseProgress {
  const lessons = mergeMaps(x.lessons, y.lessons, Math.max);
  const tests = mergeMaps(x.tests, y.tests, betterResult);
  const runs = mergeMaps(x.runs, y.runs, (r, s) => (sameSet(r, s) ? closeAnswered(join(r, s)) : answers(r) > answers(s) ? r : s));
  for (const [item, run] of Object.entries(runs)) {
    // Left half done on one device and finished on the other since.
    const done = lessons[item] ?? tests[item]?.at;
    const latest = Math.max(0, ...Object.keys(run.results).map((id) => attempts[id]?.at ?? 0));
    if (done !== undefined && !run.open && !isOver(run) && done >= latest) delete runs[item];
  }
  const labs = x.labs && y.labs ? mergeMaps(x.labs, y.labs, mergeLab) : (x.labs ?? y.labs);
  const finished = Math.min(x.finished ?? Infinity, y.finished ?? Infinity);
  return { lessons, tests, runs, last: xIsNewer ? (x.last ?? y.last) : (y.last ?? x.last), ...(labs && { labs }), ...(finished < Infinity && { finished }) };
}

function betterResult(x: TestResult, y: TestResult): TestResult {
  const diff = y.correct / (y.total || 1) - x.correct / (x.total || 1);
  return diff > 0 || (diff === 0 && y.at > x.at) ? y : x;
}

// ---------- what goes to the account ----------

/** A course or topic question, a lesson, a test or a lab. */
const isId = (id: string) => /^[a-z0-9][a-z0-9/-]{0,99}$/.test(id);
const keep = <T, U>(map: Record<string, T>, edit: (value: T, key: string) => U | null): Record<string, U> =>
  Object.fromEntries(Object.entries(map).flatMap(([key, value]) => {
    const next = isId(key) ? edit(value, key) : null;
    return next === null ? [] : [[key, next]];
  }));

/**
 * Progress in the one form kept in an account. Leaves out the question on screen, with anything typed, and runs that are over.
 * Times ahead of `now`, from a device with a wrong clock, are pulled back: otherwise they would count as the newest for good.
 */
export function forAccount(p: Progress, now: number): Progress {
  // A day is the person's own, which can be a day ahead of the server's.
  const tomorrow = addDays(dayKeyOf(new Date(now)), 1);
  const time = (at: number) => Math.min(at, now);
  const session = ({ day, ids, results, again }: Session): Session | null =>
    day <= tomorrow && ids.every(isId) ? { day, ids, results, ...(again ? { again } : {}) } : null;
  const latest: DayKey = addDays(tomorrow, REVIEW_GAPS.at(-1)!);
  const ahead = p.streak.lastDay !== null && p.streak.lastDay > tomorrow;
  return {
    version: 1,
    attempts: keep(p.attempts, ({ box, due, lastCorrect, at, missed, spot }) => ({ box, due: due > latest ? latest : due, lastCorrect, ...(at === undefined ? {} : { at: time(at) }), ...(missed ? { missed } : {}), ...(spot === undefined ? {} : { spot }) })),
    streak: ahead ? emptyProgress().streak : { count: p.streak.count, lastDay: p.streak.lastDay },
    history: keep(p.history, ({ correct, total }, day) => (day <= tomorrow ? { correct, total } : null)),
    session: p.session && session(p.session),
    ...(p.drill ? { drill: { subjects: p.drill.subjects?.filter(isId).slice(0, 50) ?? null, at: time(p.drill.at) } } : {}),
    courses: keep(p.courses, (c) => ({
      lessons: keep(c.lessons, time),
      tests: keep(c.tests, ({ correct, total, at }) => ({ correct, total, at: time(at) })),
      runs: keep(c.runs, (run) => (isOver(run) ? null : session(run))),
      last: c.last !== null && isId(c.last) ? c.last : null,
      ...(c.labs && { labs: keep(c.labs, (lab) => labForAccount(lab, now)) }),
      ...(c.finished !== undefined && { finished: time(c.finished) }),
    })),
  };
}
