// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { COURSES } from "../content/courses/catalog.js";
import { itemsOf, type Course } from "../content/courses/types.js";
import { answerRun, finishedAt, missingItems, startRun, testOutId } from "../shared/course.js";
import { emptyProgress, parseProgress, type CourseProgress, type Progress } from "../shared/daily.js";
import { forAccount, mergeProgress } from "../shared/merge.js";
import { exportProgress } from "../shared/transfer.js";
import { App } from "./App.js";
import { cleanName, fit } from "./certificate.js";

const KEY = "design-drill:progress:v1";
const MAY = Date.UTC(2026, 4, 4, 12);
const DAY = 86_400_000;
const linux = await COURSES.find((c) => c.id === "linux")!.load();

/** Everything done on 4 May 2026, as an earlier release saved it: without a date for the course. */
function all(course: Course): CourseProgress {
  const lessons = course.units.flatMap((u) => u.lessons);
  const tests = itemsOf(course).filter((i) => !lessons.some((l) => l.id === i.id));
  return { lessons: Object.fromEntries(lessons.map((l) => [l.id, MAY - DAY])), tests: Object.fromEntries(tests.map((t) => [t.id, { correct: 7, total: 8, at: MAY }])), runs: {}, last: "capstone" };
}
const withCourse = (c: CourseProgress): Progress => ({ ...emptyProgress(), courses: { linux: c } });
/** Answers all questions of a lesson or test right. */
function take(p: Progress, item: string, at: number): Progress {
  const ids = itemsOf(linux).find((i) => i.id === item)!.questions.map((q) => q.id);
  return ids.reduce((q, id) => answerRun(q, linux, item, id, true, "2027-01-05", undefined, at), startRun(p, "linux", item, ids, "2027-01-05"));
}
const without = (c: CourseProgress, test: string): CourseProgress => ({ ...c, tests: Object.fromEntries(Object.entries(c.tests).filter(([id]) => id !== test)) });
const at = (p: Progress) => finishedAt(linux, p.courses.linux!);

describe("when a course is finished", () => {
  it("is when the last lesson or test is done, and later tries do not move it", () => {
    const before = withCourse(without(all(linux), "capstone"));
    expect(at(before)).toBeNull();
    const done = take(before, "capstone", MAY + DAY);
    expect(at(done)).toBe(MAY + DAY);
    expect(at(take(take(done, "capstone", MAY + 9 * DAY), "start-1", MAY + 9 * DAY))).toBe(MAY + DAY);
  });
  it("is known for people who finished before there was a date, and stays so", () => {
    expect(at(withCourse(all(linux)))).toBe(MAY);
    expect(at(take(withCourse(all(linux)), "start-1", MAY + 9 * DAY))).toBe(MAY);
  });
  it("counts units that were tested out of", () => {
    const c = all(linux);
    const unit = linux.units[0]!;
    for (const l of unit.lessons) delete c.lessons[l.id];
    const skipped = without(c, unit.quiz.id);
    expect(finishedAt(linux, skipped)).toBeNull();
    expect(finishedAt(linux, { ...skipped, tests: { ...skipped.tests, [testOutId(unit.id)]: { correct: 9, total: 10, at: MAY + DAY } } })).toBe(MAY + DAY);
  });
  it("waits for the final tests of a course that is still being written", () => {
    const early = { ...linux, units: linux.units.slice(0, 1), finals: [] };
    expect(missingItems(early, all(early))).toEqual([]);
    expect(finishedAt(early, all(early))).toBeNull();
    const ids = early.units[0]!.lessons[0]!.questions.map((q) => q.id);
    const taken = ids.reduce((q, id) => answerRun(q, early, "start-1", id, true, "2027-01-05", undefined, MAY), startRun(withCourse(all(early)), "linux", "start-1", ids, "2027-01-05"));
    expect(taken.courses.linux!.finished).toBeUndefined();
  });
  it("does not depend on labs", () => expect(all(linux).labs).toBeUndefined());
  it("survives export, the account and joining two devices, where the first date counts", () => {
    const [a, b] = [withCourse({ ...all(linux), finished: MAY }), withCourse({ ...all(linux), finished: MAY + DAY })];
    expect(parseProgress(JSON.stringify(a)).courses.linux!.finished).toBe(MAY);
    expect(forAccount(a, MAY - 5).courses.linux!.finished).toBe(MAY - 5);
    for (const both of [mergeProgress(a, b), mergeProgress(b, a), mergeProgress(a, withCourse(all(linux)))]) expect(both.courses.linux!.finished).toBe(MAY);
    expect("finished" in mergeProgress(withCourse(all(linux)), withCourse(all(linux))).courses.linux!).toBe(false);
  });
  it("ignores a date that is none", () => expect(parseProgress(JSON.stringify(withCourse({ ...all(linux), finished: "soon" as unknown as number }))).courses.linux!.finished).toBeUndefined());
});

describe("the page", () => {
  const open = async (c: CourseProgress, hash = "#/courses/linux/completed") => {
    localStorage.setItem(KEY, JSON.stringify(withCourse(c)));
    location.hash = hash;
    render(<App />);
    await screen.findByRole("heading", { level: 2 }, { timeout: 5000 });
  };
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn() as typeof window.scrollTo;
  });
  afterEach(cleanup);

  it("opens from the course, and shows what was learned and when", async () => {
    await open(all(linux), "#/courses/linux");
    fireEvent.click(screen.getByRole("button", { name: "See your certificate" }));
    expect(await screen.findByText(`You finished ${linux.title}`, {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText(/on May 4, 2026/)).toBeTruthy();
    for (const unit of linux.units) expect(screen.getByText(unit.title)).toBeTruthy();
    expect(screen.getByText(/Final test: best result 7 of 8/)).toBeTruthy();
    expect(screen.getByText(/is not an official certification/)).toBeTruthy();
  });
  it("is not offered before the end, and then says what is left", async () => {
    await open(without(all(linux), "capstone"), "#/courses/linux");
    expect(screen.queryByRole("button", { name: "See your certificate" })).toBeNull();
    cleanup();
    await open(without(all(linux), "capstone"));
    expect(await screen.findByText("Not finished yet")).toBeTruthy();
    expect(screen.queryByLabelText(/Your name/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Next: / })).toBeTruthy();
  });
  it("keeps the name on the device only, and forgets it when it is emptied", async () => {
    await open(all(linux));
    fireEvent.click(await screen.findByRole("button", { name: "Download as an image" }));
    expect(screen.getByText("Type your name first.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: "  Ana   Lima " } });
    expect(localStorage.getItem("design-drill:certificate-name:v1")).toBe("Ana Lima");
    expect(localStorage.getItem(KEY)).not.toContain("Ana");
    expect(exportProgress(parseProgress(localStorage.getItem(KEY)))).not.toContain("Ana");
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: " " } });
    expect(localStorage.getItem("design-drill:certificate-name:v1")).toBeNull();
  });
});

describe("the name", () => {
  it("loses spare spaces and has a limit", () => {
    expect(cleanName(" Ana \n Lima ")).toBe("Ana Lima");
    expect(cleanName("x".repeat(99))).toHaveLength(60);
  });
  it("gets smaller until it fits", () => {
    const width = (t: string, s: number) => t.length * s * 0.5;
    expect(fit("Ana", 88, 1400, width)).toBe(88);
    expect(width("x".repeat(60), fit("x".repeat(60), 88, 1400, width))).toBeLessThanOrEqual(1400);
  });
});
