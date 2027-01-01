import { describe, expect, it } from "vitest";
import type { Course } from "../content/courses/types.js";
import { answerRun, continueItem, courseProgress, doneCount, reviewIds, runOf, startRun } from "./course.js";
import { addDays, emptyProgress, type Progress } from "./daily.js";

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
  it("finishes a lesson with its last answer, right or wrong", () => {
    let p = startRun(emptyProgress(), "c", "x-1", ["c/x-1/1", "c/x-1/2"], DAY);
    p = answerRun(p, course, "x-1", "c/x-1/1", true, DAY);
    expect(doneCount(courseProgress(p, "c"))).toBe(0);
    p = answerRun(p, course, "x-1", "c/x-1/2", false, DAY);
    expect(courseProgress(p, "c").lessons).toHaveProperty("x-1");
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
    let p = take(emptyProgress(), "x-1", [true, false]);
    expect(reviewIds(p, "c", DAY)).toEqual(["c/x-1/2"]);
    p = startRun(p, "c", "review", ["c/x-1/2"], DAY);
    p = answerRun(p, course, "review", "c/x-1/2", true, DAY);
    expect(reviewIds(p, "c", DAY)).toEqual([]);
    expect(reviewIds(p, "c", addDays(DAY, 1)).sort()).toEqual(["c/x-1/1", "c/x-1/2"]);
    expect(courseProgress(p, "c").last).toBe("x-1");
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
