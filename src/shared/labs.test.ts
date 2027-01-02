import { describe, expect, it } from "vitest";
import { doneCount, isStarted } from "./course.js";
import { emptyProgress, parseProgress, readProgress, type Progress } from "./daily.js";
import { finishLab, labState, openHint, restartLab, setWork, showSolution } from "./labs.js";
import { forAccount, mergeProgress } from "./merge.js";

const of = (p: Progress) => labState(p.courses.linux!, "lab-a");
const work = (p: Progress, lines: string[], at: number) => setWork(p, "linux", "lab-a", lines, at);
const reload = (p: Progress) => parseProgress(JSON.stringify(p));
/** Finished everything in a course, before labs existed. */
const old: Progress = { ...emptyProgress(), courses: { linux: { lessons: { "start-1": 5 }, tests: { "start-quiz": { correct: 4, total: 5, at: 6 } }, runs: {}, last: "start-quiz" } } };

describe("labs in the progress", () => {
  it("leave everything else as it was", () => {
    const next = finishLab(showSolution(openHint(work(old, ["ls"], 10), "linux", "lab-a", 11), "linux", "lab-a", 12), "linux", "lab-a", 13);
    const { labs, ...rest } = next.courses.linux!;
    expect(rest).toEqual(old.courses.linux);
    expect({ ...next, courses: {} }).toEqual({ ...old, courses: {} });
    expect(labs).toEqual({ "lab-a": { at: 13, work: ["ls"], hints: 1, solution: true, done: 13 } });
    expect(doneCount(next.courses.linux!)).toBe(doneCount(old.courses.linux!));
  });

  it("do not start a course", () => expect(isStarted(work(emptyProgress(), ["ls"], 1).courses.linux!)).toBe(false));

  it("are kept over a reload, and progress without labs stays the same text", () => {
    const p = work(old, ["nano a\nline 1\nline 2"], 10);
    expect(reload(p)).toEqual(p);
    expect(JSON.stringify(reload(old))).toBe(JSON.stringify(old));
    expect(readProgress(JSON.parse(JSON.stringify(old)))!.damaged).toBe(false);
  });

  it.each([{ at: -1, work: [], hints: 0 }, { at: 1, work: [1], hints: 0 }, { at: 1, work: "ls", hints: 0 }, { at: 1, work: [], hints: 0, done: "x" }, null, { at: 1, work: Array(401).fill("a"), hints: 0 }])("drops a damaged lab and keeps the rest: %j", (lab) => {
    const p = JSON.parse(JSON.stringify(old));
    p.courses.linux.labs = { "lab-a": lab, "lab-b": { at: 1, work: ["pwd"], hints: 0 } };
    const read = readProgress(p)!;
    expect(read.damaged).toBe(true);
    expect(read.progress.courses.linux!.labs).toEqual({ "lab-b": { at: 1, work: ["pwd"], hints: 0 } });
    expect(read.progress.courses.linux!.lessons).toEqual({ "start-1": 5 });
  });

  it("start over, and still count as done", () => {
    const p = restartLab(finishLab(work(old, ["ls"], 10), "linux", "lab-a", 11), "linux", "lab-a", 12);
    expect(of(p)).toEqual({ at: 12, work: [], hints: 0, done: 11 });
  });
});

describe("labs on two devices", () => {
  it("take the newest work, and done on one is done", () => {
    const a = finishLab(work(old, ["ls"], 10), "linux", "lab-a", 11);
    const b = work(old, ["pwd"], 20);
    for (const merged of [mergeProgress(a, b), mergeProgress(b, a)]) {
      expect(of(merged)).toEqual({ at: 20, work: ["pwd"], hints: 0, done: 11 });
      expect(mergeProgress(merged, merged)).toEqual(merged);
    }
  });
  it("keep a lab that only one of them has, or none", () => {
    expect(of(mergeProgress(old, work(old, ["ls"], 1)))).toEqual({ at: 1, work: ["ls"], hints: 0 });
    expect("labs" in mergeProgress(old, old).courses.linux!).toBe(false);
  });
  it("send work that is under way, but not that of a finished lab, nor very long work", () => {
    const sent = (p: Progress) => of(forAccount(p, 1000));
    expect(sent(work(old, ["ls"], 10)).work).toEqual(["ls"]);
    expect(sent(finishLab(work(old, ["ls"], 10), "linux", "lab-a", 11))).toEqual({ at: 11, work: [], hints: 0, done: 11 });
    expect(sent(work(old, ["x".repeat(9000)], 10)).work).toEqual([]);
    expect(sent(work(old, ["ls"], 5000)).at).toBe(1000);
  });
  it("keep the finished work on the device where it was done", () => {
    const local = finishLab(work(old, ["ls"], 10), "linux", "lab-a", 11);
    expect(of(mergeProgress(forAccount(local, 1000), local)).work).toEqual(["ls"]);
  });
});
