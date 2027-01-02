import { itemsOf, type Course, type Lesson, type Test, type Unit } from "../content/courses/types.js";
import type { QuestionBody } from "../content/types.js";
import { answerIn, answerInLesson, canBePicked, isOver, recordPractice, rightIn, seededRandom, shuffle, type Attempt, type CourseProgress, type DayKey, type OpenQuestion, type Picked, type Progress, type Session, type TestResult } from "./daily.js";

/** The id under which a review run is kept, next to those of lessons and tests. */
export const REVIEW = "review";
export const REVIEW_SIZE = 10;

/** The ids of a unit's "Test out" quiz and of practicing the unit. They stand beside those of its lessons and its quiz. */
export const testOutId = (unit: string) => `${unit}-out`;
export const practiceId = (unit: string) => `${unit}-practice`;
const isTestOut = (item: string) => item.endsWith("-out");
/** Runs that are not a step of the course: Continue stays where it was. */
const isAside = (item: string) => item === REVIEW || item.endsWith("-practice");
/** "files-2" and "files-quiz" belong to the unit "files". */
const unitOf = (item: string) => item.slice(0, Math.max(0, item.lastIndexOf("-")));

/** 80% or more is enough to test out of a unit. */
export const passes = ({ correct, total }: Pick<TestResult, "correct" | "total">) => total > 0 && correct * 5 >= total * 4;
export const needed = (total: number) => Math.ceil((total * 4) / 5);
export const isTestedOut = (c: CourseProgress, unit: string) => {
  const result = c.tests[testOutId(unit)];
  return result !== undefined && passes(result);
};

const EMPTY: CourseProgress = { lessons: {}, tests: {}, runs: {}, last: null };

export const courseProgress = (p: Progress, course: string): CourseProgress => p.courses[course] ?? EMPTY;
const change = (p: Progress, course: string, edit: (c: CourseProgress) => CourseProgress): Progress => ({
  ...p,
  courses: { ...p.courses, [course]: edit(courseProgress(p, course)) },
});

/** Whether any of its questions have been begun. */
export const isStarted = (c: CourseProgress) => c.last !== null || [c.lessons, c.tests, c.runs].some((x) => Object.keys(x).length > 0);
export const isDone = (c: CourseProgress, item: string) => item in c.lessons || item in c.tests || isTestedOut(c, unitOf(item));
/** The id of the page that is shown once a course is finished. */
export const COMPLETED = "completed";
/** The lessons and tests that are not done yet. */
export const missingItems = (course: Course, c: CourseProgress): (Lesson | Test)[] => itemsOf(course).filter((i) => !isDone(c, i.id));
/** Whether everything is done. A course without its final tests is still being written, and cannot be finished yet. */
const isComplete = (course: Course, c: CourseProgress) => course.finals.length > 0 && missingItems(course, c).length === 0;
/**
 * When the course was finished: every unit, the final test and the capstone. Null if it is not. Older progress has no date of its
 * own, so the newest of its lessons and tests counts. Once finished, a course stays so, also when it gets new lessons.
 */
export function finishedAt(course: Course, c: CourseProgress): number | null {
  if (c.finished !== undefined) return c.finished;
  if (!isComplete(course, c)) return null;
  return Math.max(...Object.values(c.lessons), ...Object.values(c.tests).map((t) => t.at));
}
/**
 * How many lessons and tests have been finished. Works without loading the course: `sizes` has the number of lessons and tests
 * in each unit, all of which count when the person has tested out of it.
 */
export function doneCount(c: CourseProgress, sizes: Record<string, number> = {}): number {
  const out = Object.keys(sizes).filter((unit) => isTestedOut(c, unit));
  const taken = [...Object.keys(c.lessons), ...Object.keys(c.tests)].filter((item) => !isTestOut(item) && !out.includes(unitOf(item)));
  return taken.length + out.reduce((sum, unit) => sum + sizes[unit]!, 0);
}

/** Questions of a course to go over again: those whose date has come and all those missed last time, missed ones first. */
export function reviewIds(p: Progress, course: string, today: DayKey): string[] {
  return Object.entries(p.attempts)
    .filter(([id, a]) => id.startsWith(`${course}/`) && (!a.lastCorrect || a.due <= today))
    .sort(([, a], [, b]) => Number(a.lastCorrect) - Number(b.lastCorrect) || a.due.localeCompare(b.due))
    .map(([id]) => id);
}

/** A "Test out" quiz: two questions from each lesson, in a mixed order. Those a person judges themselves are left out. */
export function testOutIds(unit: Unit, seed: string | number): string[] {
  const rand = seededRandom(`${unit.id}:${seed}`);
  const perLesson = unit.lessons.map((l) => shuffle(l.questions.filter((q) => q.kind !== "short"), rand).slice(0, 2));
  return shuffle(perLesson.flat(), rand).map((q) => q.id);
}

/** The lessons behind the questions missed in a "Test out" quiz. */
export const lessonsToTake = (unit: Unit, run: Session): Lesson[] => unit.lessons.filter((l) => l.questions.some((q) => run.results[q.id] === false));

const isWeak = (a: Attempt) => !a.lastCorrect || a.missed === true;

export type UnitResult = { unit: Unit; index: number; answered: number; missed: number };

/** The units with the largest share of missed questions, the weakest first. One or two answers say too little about a unit. */
export function weakUnits(course: Course, p: Progress, most = 3): UnitResult[] {
  return course.units
    .map((unit, index) => {
      const attempts = [...unit.lessons, unit.quiz].flatMap((i) => i.questions).flatMap((q) => p.attempts[q.id] ?? []);
      return { unit, index, answered: attempts.length, missed: attempts.filter(isWeak).length };
    })
    .filter((u) => u.missed > 0 && u.answered >= 3)
    .sort((a, b) => b.missed / b.answered - a.missed / a.answered || b.missed - a.missed)
    .slice(0, most);
}

/** Questions to practice a unit with: what was missed, then what was answered longest ago. Only what the person has met or finished. */
export function practiceIds(p: Progress, course: string, unit: Unit): string[] {
  const c = courseProgress(p, course);
  const rank = (a: Attempt | undefined) => (!a ? 3 : !a.lastCorrect ? 0 : a.missed ? 1 : 2);
  return [...unit.lessons, unit.quiz]
    .flatMap((i) => i.questions.filter((q) => p.attempts[q.id] || isDone(c, i.id)))
    .map((q) => ({ id: q.id, a: p.attempts[q.id] }))
    .sort((x, y) => rank(x.a) - rank(y.a) || (x.a?.at ?? 0) - (y.a?.at ?? 0))
    .slice(0, REVIEW_SIZE)
    .map((x) => x.id);
}

/** The questions under way in a lesson or test. Null when there are none, or when the course has changed since. */
export function runOf(c: CourseProgress, item: string, questions: Map<string, QuestionBody>): Session | null {
  const run = c.runs[item];
  if (!run || !run.ids.every((id) => questions.has(id))) return null;
  const q = run.open && questions.get(run.open.id);
  const fits = !run.open || run.open.picked === undefined || (q && canBePicked(q, run.open.picked));
  return fits ? run : { ...run, open: undefined };
}

/** Starts a lesson's or test's questions from the first one. Runs that are over are cleared away. */
export function startRun(p: Progress, course: string, item: string, ids: string[], day: DayKey): Progress {
  if (ids.length === 0) return p;
  return change(p, course, (c) => ({
    ...c,
    runs: {
      ...Object.fromEntries(Object.entries(c.runs).filter(([, run]) => !isOver(run) || run.open)),
      [item]: { day, ids, results: {} },
    },
    last: isAside(item) || isTestOut(item) ? c.last : item,
  }));
}

/**
 * Records one answer in a run and in the review schedule. The last one finishes the test. A lesson is finished once every missed
 * question has been answered right.
 */
export function answerRun(p: Progress, course: Course, item: string, id: string, correct: boolean, day: DayKey, pick?: Picked, at = Date.now()): Progress {
  const old = courseProgress(p, course.id).runs[item];
  const isLesson = course.units.some((u) => u.lessons.some((l) => l.id === item));
  const run = old && (isLesson ? answerInLesson : answerIn)(old, id, correct, pick);
  if (!run) return p;
  return change(recordPractice(p, id, correct, day, at, pick?.spot), course.id, (c) => {
    const before = finishedAt(course, c);
    const dated = (now: CourseProgress): CourseProgress => {
      const finished = before ?? (isComplete(course, now) ? at : null);
      return finished === null ? now : { ...now, finished };
    };
    const next = { ...c, runs: { ...c.runs, [item]: run }, last: isAside(item) || isTestOut(item) ? c.last : item };
    if (!isOver(run) || isAside(item)) return next;
    if (isLesson) return dated({ ...next, lessons: { ...c.lessons, [item]: at } });
    const result = { correct: rightIn(run), total: run.ids.length, at };
    const best = c.tests[item];
    // The course goes on after the unit that was skipped.
    if (isTestOut(item) && passes(result)) next.last = `${unitOf(item)}-quiz`;
    return dated({ ...next, tests: { ...c.tests, [item]: best && best.correct / best.total > result.correct / result.total ? best : result } });
  });
}

export const openInRun = (p: Progress, course: string, item: string, open: OpenQuestion | undefined): Progress =>
  change(p, course, (c) => (c.runs[item] ? { ...c, runs: { ...c.runs, [item]: { ...c.runs[item], open } } } : c));

/** Where Continue leads: the lesson or test left half done, else the first unfinished one after it. Null when all are done. */
export function continueItem(course: Course, c: CourseProgress): Lesson | Test | null {
  const items = itemsOf(course);
  const at = items.findIndex((i) => i.id === c.last);
  const run = c.last === null ? undefined : c.runs[c.last];
  if (at !== -1 && run && (!isOver(run) || run.open)) return items[at]!;
  return nextItem(course, c, c.last);
}

/** The first unfinished lesson or test after `after`, looking again from the start once the end is reached. */
export function nextItem(course: Course, c: CourseProgress, after: string | null): Lesson | Test | null {
  const items = itemsOf(course);
  const at = items.findIndex((i) => i.id === after);
  return [...items.slice(at + 1), ...items.slice(0, at + 1)].find((i) => !isDone(c, i.id)) ?? null;
}
