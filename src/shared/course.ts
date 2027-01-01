import { itemsOf, type Course, type Lesson, type Test } from "../content/courses/types.js";
import type { QuestionBody } from "../content/types.js";
import { answerIn, answerInLesson, canBePicked, isOver, recordPractice, rightIn, type CourseProgress, type DayKey, type OpenQuestion, type Picked, type Progress, type Session } from "./daily.js";

/** The id under which a review run is kept, next to those of lessons and tests. */
export const REVIEW = "review";
export const REVIEW_SIZE = 10;

const EMPTY: CourseProgress = { lessons: {}, tests: {}, runs: {}, last: null };

export const courseProgress = (p: Progress, course: string): CourseProgress => p.courses[course] ?? EMPTY;
const change = (p: Progress, course: string, edit: (c: CourseProgress) => CourseProgress): Progress => ({
  ...p,
  courses: { ...p.courses, [course]: edit(courseProgress(p, course)) },
});

/** Whether any of its questions have been begun. */
export const isStarted = (c: CourseProgress) => c.last !== null || doneCount(c) > 0;
export const isDone = (c: CourseProgress, item: string) => item in c.lessons || item in c.tests;
/** How many lessons and tests have been finished. Works without loading the course. */
export const doneCount = (c: CourseProgress) => Object.keys(c.lessons).length + Object.keys(c.tests).length;

/** Questions of a course to go over again: those whose date has come and all those missed last time, missed ones first. */
export function reviewIds(p: Progress, course: string, today: DayKey): string[] {
  return Object.entries(p.attempts)
    .filter(([id, a]) => id.startsWith(`${course}/`) && (!a.lastCorrect || a.due <= today))
    .sort(([, a], [, b]) => Number(a.lastCorrect) - Number(b.lastCorrect) || a.due.localeCompare(b.due))
    .map(([id]) => id);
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
    last: item === REVIEW ? c.last : item,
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
    const next = { ...c, runs: { ...c.runs, [item]: run }, last: item === REVIEW ? c.last : item };
    if (!isOver(run) || item === REVIEW) return next;
    if (isLesson) return { ...next, lessons: { ...c.lessons, [item]: at } };
    const result = { correct: rightIn(run), total: run.ids.length, at };
    const best = c.tests[item];
    return { ...next, tests: { ...c.tests, [item]: best && best.correct / best.total > result.correct / result.total ? best : result } };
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
