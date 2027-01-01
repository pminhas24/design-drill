import { describe, expect, it } from "vitest";
import type { Course } from "../content/courses/types.js";
import { answerRun, continueItem, courseProgress, doneCount, isDone, isStarted, isTestedOut, lessonsToTake, needed, openInRun, passes, practiceIds, reviewIds, runOf, startRun, testOutIds, weakUnits } from "./course.js";
import { addDays, emptyProgress, readProgress, type Progress } from "./daily.js";
import { forAccount, mergeProgress } from "./merge.js";

const DAY = "2027-01-05";
const question = (id: string) => ({ id: `c/${id}`, difficulty: 1 as const, kind: "choice" as const, prompt: id, choices: ["a", "b"], answer: 0, explanation: "" });
const lesson = (id: string) => ({ id, title: id, body: [], sources: [], questions: [question(`${id}/1`), question(`${id}/2`)] });
const unit = (id: string) => ({ id, title: id, level: "Beginner" as const, summary: "", lessons: [lesson(`${id}-1`), lesson(`${id}-2`)], quiz: { id: `${id}-quiz`, title: "Quiz", body: [], questions: [question(`${id}-quiz/1`), question(`${id}-quiz/2`)] } });
const course: Course = { id: "c", title: "C", units: [unit("x"), unit("y")], finals: [{ id: "final", title: "Final", body: [], questions: [question("final/1")] }] };

/** Takes a lesson or test from start to end. */
function take(p: Progress, item: string, results: boolean[], day = DAY): Progress {
  const ids = results.map((_, i) => `c/${item}/${i + 1}`);
  p = startRun(p, "c", item, ids, day);
  ids.forEach((id, i) => (p = answerRun(p, course, item, id, results[i]!, day)));
  return p;
}
const next = (p: Progress) => continueItem(course, courseProgress(p, "c"))?.id;

describe("course progress", () => {
  const started = () => startRun(emptyProgress(), "c", "x-1", ["c/x-1/1", "c/x-1/2"], DAY);
  const run = (p: Progress) => courseProgress(p, "c").runs["x-1"]!;

  it("finishes a lesson with its last answer when all were right", () => {
    let p = answerRun(started(), course, "x-1", "c/x-1/1", true, DAY);
    expect(doneCount(courseProgress(p, "c"))).toBe(0);
    p = answerRun(p, course, "x-1", "c/x-1/2", true, DAY);
    expect(courseProgress(p, "c").lessons).toHaveProperty("x-1");
  });

  it("brings missed questions of a lesson back until they are right, and scores the first try", () => {
    let p = answerRun(started(), course, "x-1", "c/x-1/1", false, DAY);
    p = answerRun(p, course, "x-1", "c/x-1/2", false, DAY);
    expect(courseProgress(p, "c").lessons).toEqual({});
    expect(next(p)).toBe("x-1");
    p = answerRun(p, course, "x-1", "c/x-1/1", false, DAY);
    expect(run(p).again).toEqual(["c/x-1/2", "c/x-1/1"]);
    for (const id of run(p).again!) p = answerRun(p, course, "x-1", id, true, DAY);
    expect(courseProgress(p, "c").lessons).toHaveProperty("x-1");
    expect(run(p).results).toEqual({ "c/x-1/1": false, "c/x-1/2": false });
    expect(reviewIds(p, "c", DAY)).toEqual([]);
    expect(reviewIds(p, "c", addDays(DAY, 1))).toHaveLength(2);
  });

  it("also brings back what was missed in a lesson begun before this was possible", () => {
    const p = started();
    const c = p.courses.c!;
    const before = { ...p, courses: { c: { ...c, runs: { "x-1": { day: DAY, ids: ["c/x-1/1", "c/x-1/2"], results: { "c/x-1/1": false } } } } } };
    expect(run(answerRun(before, course, "x-1", "c/x-1/2", true, DAY)).again).toEqual(["c/x-1/1"]);
  });

  it("does not bring questions back in a quiz", () => {
    const p = take(emptyProgress(), "x-quiz", [false, true]);
    expect(courseProgress(p, "c").tests["x-quiz"]).toMatchObject({ correct: 1, total: 2 });
    expect(courseProgress(p, "c").runs["x-quiz"]!.again).toBeUndefined();
  });

  it("keeps missed questions waiting through saving, and through an account", () => {
    const p = answerRun(started(), course, "x-1", "c/x-1/1", false, DAY, { picked: 1, order: [1, 0], spot: 1 });
    expect(readProgress(JSON.parse(JSON.stringify(p)))).toEqual({ progress: p, damaged: false });
    const half = answerRun(openInRun(p, "c", "x-1", undefined), course, "x-1", "c/x-1/2", true, DAY);
    const account = forAccount(half, Date.UTC(2027, 0, 6));
    expect(run(account).again).toEqual(["c/x-1/1"]);
    // Finished here, and the account still has the question waiting.
    const done = answerRun(half, course, "x-1", "c/x-1/1", true, DAY);
    expect(run(mergeProgress(account, done)).again).toEqual([]);
    expect(run(mergeProgress(done, account)).again).toEqual([]);
    // Typing an answer to a question that came back is not damage.
    const typing = openInRun(half, "c", "x-1", { id: "c/x-1/1", text: "a" });
    expect(readProgress(JSON.parse(JSON.stringify(typing)))!.damaged).toBe(false);
    expect(run(mergeProgress(account, typing)).open).toEqual({ id: "c/x-1/1", text: "a" });
  });

  it("keeps the best result of a quiz", () => {
    let p = take(emptyProgress(), "x-quiz", [true, true]);
    p = take(p, "x-quiz", [true, false]);
    expect(courseProgress(p, "c").tests["x-quiz"]).toMatchObject({ correct: 2, total: 2 });
  });

  it("continues with what was left half done, then the next unfinished one in any order, then nothing", () => {
    expect(next(emptyProgress())).toBe("x-1");
    let p = take(emptyProgress(), "y-1", [true, true]);
    expect(next(p)).toBe("y-2");
    p = startRun(p, "c", "x-2", ["c/x-2/1", "c/x-2/2"], DAY);
    expect(next(p)).toBe("x-2");
    for (const item of ["x-2", "x-quiz", "y-2", "y-quiz", "final"]) p = take(p, item, [true]);
    expect(next(p)).toBe("x-1");
    expect(next(take(p, "x-1", [true, true]))).toBeUndefined();
  });

  it("offers missed questions for review until they are answered right, and brings all of them back later", () => {
    let p = take(emptyProgress(), "x-quiz", [true, false]);
    expect(reviewIds(p, "c", DAY)).toEqual(["c/x-quiz/2"]);
    p = startRun(p, "c", "review", ["c/x-quiz/2"], DAY);
    p = answerRun(p, course, "review", "c/x-quiz/2", true, DAY);
    expect(reviewIds(p, "c", DAY)).toEqual([]);
    expect(reviewIds(p, "c", addDays(DAY, 1)).sort()).toEqual(["c/x-quiz/1", "c/x-quiz/2"]);
    expect(courseProgress(p, "c").last).toBe("x-quiz");
  });

  it("does not touch the daily drill", () => {
    const { session, streak, history } = take(emptyProgress(), "x-1", [true, true]);
    expect({ session, streak, history }).toEqual({ session: null, streak: { count: 0, lastDay: null }, history: {} });
  });

  it("drops a run that no longer fits the course", () => {
    const c = courseProgress(startRun(emptyProgress(), "c", "x-1", ["c/x-1/1", "c/x-1/9"], DAY), "c");
    expect(runOf(c, "x-1", new Map(course.units[0]!.lessons[0]!.questions.map((q) => [q.id, q])))).toBeNull();
  });
});

describe("testing out of a unit", () => {
  const unitX = course.units[0]!;
  const sizes = { x: 3, y: 3 };
  /** Takes the "Test out" quiz of unit x with this many right answers out of four. */
  function tryOut(p: Progress, right: number): Progress {
    const ids = testOutIds(unitX, 1);
    p = startRun(p, "c", "x-out", ids, DAY);
    ids.forEach((id, i) => (p = answerRun(p, course, "x-out", id, i < right, DAY)));
    return p;
  }
  const c = (p: Progress) => courseProgress(p, "c");

  it("needs 80%, rounded up", () => {
    expect([8, 10, 12].map(needed)).toEqual([7, 8, 10]);
    expect([[6, 8], [7, 8], [7, 10], [8, 10], [0, 0]].map(([correct, total]) => passes({ correct: correct!, total: total! }))).toEqual([false, true, false, true, false]);
  });

  it("asks two questions of every lesson, and others the next time", () => {
    const big = { ...unitX, lessons: unitX.lessons.map((l) => ({ ...l, questions: [1, 2, 3, 4].map((n) => question(`${l.id}/${n}`)) })) };
    const ids = testOutIds(big, 1);
    expect(ids.map((id) => id.split("/")[1]).sort()).toEqual(["x-1", "x-1", "x-2", "x-2"]);
    expect(testOutIds(big, 1)).toEqual(ids);
    expect(new Set([1, 2, 3, 4, 5].map((seed) => testOutIds(big, seed).join())).size).toBeGreaterThan(1);
  });

  it("marks the whole unit as done when passed, and the course goes on after it", () => {
    const p = tryOut(emptyProgress(), 4);
    expect(isTestedOut(c(p), "x")).toBe(true);
    expect(["x-1", "x-2", "x-quiz", "y-1", "final"].map((i) => isDone(c(p), i))).toEqual([true, true, true, false, false]);
    expect(doneCount(c(p), sizes)).toBe(3);
    expect(next(p)).toBe("y-1");
    // Taking a lesson of the unit all the same does not count twice.
    expect(doneCount(c(take(p, "x-1", [true, true])), sizes)).toBe(3);
  });

  it("changes nothing but the review when failed, and names the lessons to take", () => {
    const p = tryOut(emptyProgress(), 3);
    expect([isTestedOut(c(p), "x"), isDone(c(p), "x-1"), doneCount(c(p), sizes)]).toEqual([false, false, 0]);
    expect(next(p)).toBe("x-1");
    const missed = testOutIds(unitX, 1)[3]!;
    expect(lessonsToTake(unitX, c(p).runs["x-out"]!).map((l) => l.id)).toEqual([missed.split("/")[1]]);
    expect(reviewIds(p, "c", DAY)).toEqual([missed]);
    expect(isStarted(c(p))).toBe(true);
  });

  it("still counts after a later failure, on another device, and in the account", () => {
    const passed = tryOut(emptyProgress(), 4);
    const failed = tryOut(emptyProgress(), 1);
    for (const p of [tryOut(passed, 0), mergeProgress(passed, failed), mergeProgress(failed, passed), forAccount(passed, Date.now())]) expect(isTestedOut(c(p), "x")).toBe(true);
  });
});

describe("weak spots", () => {
  it("lists the units with the largest share of missed questions first, and leaves out what says too little", () => {
    let p = take(emptyProgress(), "x-1", [true, true]);
    p = take(p, "x-2", [false, true]);
    p = take(p, "y-1", [false, true]);
    p = take(p, "y-2", [false, true]);
    expect(weakUnits(course, p).map((u) => [u.unit.id, u.missed, u.answered])).toEqual([["y", 2, 4], ["x", 1, 4]]);
    expect(weakUnits(course, take(emptyProgress(), "x-1", [false, false]))).toEqual([]);
  });

  it("keeps a missed question in the count until it is answered right on a later day", () => {
    const start = take(take(emptyProgress(), "x-1", [true, true]), "x-2", [true, false]);
    const answerIt = (p: Progress, day: string) => answerRun(startRun(p, "c", "x-practice", ["c/x-2/2"], day), course, "x-practice", "c/x-2/2", true, day);
    const sameDay = answerIt(start, DAY);
    expect(weakUnits(course, sameDay)).toHaveLength(1);
    expect(weakUnits(course, forAccount(sameDay, Date.UTC(2027, 0, 6)))).toHaveLength(1);
    expect(readProgress(JSON.parse(JSON.stringify(sameDay)))!.damaged).toBe(false);
    expect(weakUnits(course, answerIt(sameDay, addDays(DAY, 1)))).toEqual([]);
  });

  it("practices what was missed first, and only what the person has met, without moving their place", () => {
    const p = take(take(emptyProgress(), "x-1", [true, false]), "y-1", [true, true]);
    expect(practiceIds(p, "c", course.units[0]!)).toEqual(["c/x-1/2", "c/x-1/1"]);
    const after = take(p, "x-practice", [true]);
    expect(courseProgress(after, "c").last).toBe("y-1");
    expect(courseProgress(after, "c").tests).toEqual({});
  });
});
