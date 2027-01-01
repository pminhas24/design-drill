import { describe, expect, it } from "vitest";
import { linux } from "../content/courses/linux/index.js";
import { cyberSecurity } from "../content/courses/cyber-security/index.js";
import type { Course } from "../content/courses/types.js";
import { itemsOf } from "../content/courses/types.js";
import { QUESTIONS } from "../content/questions.js";
import { BANK, drillCourses, drillKey, drillPlan, pickDrill } from "./drill.js";
import { addDays, answer, emptyProgress, pickDaily, readProgress, recordAnswer, sessionFor, type Progress } from "./daily.js";
import { forAccount, mergeProgress } from "./merge.js";

const DAY = "2027-01-05";
const YESTERDAY = Date.UTC(2027, 0, 4, 12);
const courses = new Map<string, Course>([["linux", linux], ["cyber-security", cyberSecurity]]);
const questionsIn = (course: Course, item: string) => itemsOf(course).find((i) => i.id === item)!.questions.map((q) => q.id);

/** Finishes lessons or tests of a course the day before, all right unless listed in `missed`. */
function finish(p: Progress, course: Course, items: string[], missed: string[] = [], at = YESTERDAY): Progress {
  const before = p.courses[course.id] ?? { lessons: {}, tests: {}, runs: {}, last: null };
  const c = { ...before, lessons: { ...before.lessons }, tests: { ...before.tests }, last: items.at(-1)! };
  for (const item of items) {
    const ids = questionsIn(course, item);
    // Answered twice, so that what was right is not due yet.
    for (const id of ids) p = recordAnswer(recordAnswer(p, id, true, "2027-01-03", at), id, !missed.includes(id), "2027-01-04", at);
    if (course.units.some((u) => u.lessons.some((l) => l.id === item))) c.lessons[item] = at;
    else c.tests[item] = { correct: ids.length, total: ids.length, at };
  }
  return { ...p, courses: { ...p.courses, [course.id]: c } };
}
const pick = (p: Progress, day = DAY) => pickDrill(p, courses, day);
const choose = (p: Progress, subjects: string[]): Progress => ({ ...p, drill: { subjects, at: 1 } });
const draw = (p: Progress, day = DAY, hold = false) =>
  sessionFor(p, [...QUESTIONS, ...[...courses.values()].flatMap((c) => itemsOf(c).flatMap((i) => i.questions))], day, { pick: (x) => pickDrill(x, courses, day), from: drillKey(p), hold });

describe("the drill of someone who takes no course", () => {
  it("is the same system design drill as before, and needs no course", () => {
    let p = emptyProgress();
    for (const id of ["caching-1", "storage-1", "messaging-1"]) p = recordAnswer(p, id, false, "2027-01-04");
    expect(pick(p)).toEqual(pickDaily(QUESTIONS, p, DAY).map((q) => q.id));
    expect(drillCourses(p)).toEqual([]);
    expect(draw(p).session).toEqual(sessionFor(p, QUESTIONS, DAY).session);
  });
});

describe("the drill of someone who takes courses", () => {
  const lessons = ["start-1", "start-2", "start-3"];

  it("asks only about finished lessons: what was missed, then what is due, then a mix", () => {
    const missed = questionsIn(linux, "start-2")[1]!;
    const due = questionsIn(linux, "start-1")[0]!;
    let p = finish(emptyProgress(), linux, lessons, [missed]);
    p = { ...p, attempts: { ...p.attempts, [due]: { ...p.attempts[due]!, due: DAY } } };
    const ids = pick(p);
    expect(ids.slice(0, 2)).toEqual([missed, due]);
    expect(new Set(ids).size).toBe(5);
    expect(ids.every((id) => lessons.some((l) => questionsIn(linux, l).includes(id)))).toBe(true);
    expect(pick(p)).toEqual(ids);
    expect(pick(p, addDays(DAY, 1))).not.toEqual(ids);
  });

  it("leaves out what was missed in a lesson that is not finished", () => {
    const open = questionsIn(linux, "files-1")[0]!;
    const p = recordAnswer(finish(emptyProgress(), linux, lessons), open, false, "2027-01-04", YESTERDAY);
    expect(pick(p)).not.toContain(open);
  });

  it("takes turns between two courses", () => {
    const p = finish(finish(emptyProgress(), linux, lessons), cyberSecurity, ["basics-1", "basics-2", "basics-3"]);
    const from = (course: string) => pick(p).filter((id) => id.startsWith(`${course}/`)).length;
    expect([from("linux"), from("cyber-security")].sort()).toEqual([2, 3]);
  });

  it("fills up from the first unit of the course used last", () => {
    let p = finish(emptyProgress(), linux, ["files-1"], [], YESTERDAY - 1000);
    p = { ...p, courses: { ...p.courses, "cyber-security": { lessons: {}, tests: {}, runs: {}, last: "basics-1" } } };
    p = recordAnswer(p, questionsIn(cyberSecurity, "basics-1")[0]!, true, DAY, YESTERDAY);
    const ids = pick(p);
    const own = questionsIn(linux, "files-1");
    expect(ids).toHaveLength(5);
    expect(ids.slice(0, own.length).sort()).toEqual(own.slice(0, 5).sort());
    expect(ids.slice(own.length)).toEqual(questionsIn(cyberSecurity, "basics-1").slice(0, 5 - own.length));
  });

  it("keeps bringing back old system design questions that are due, but no new ones", () => {
    let p = finish(emptyProgress(), linux, lessons);
    p = recordAnswer(p, "caching-1", false, "2027-01-04", YESTERDAY);
    const ids = pick(p);
    expect(ids[0]).toBe("caching-1");
    expect(ids.slice(1).every((id) => id.startsWith("linux/"))).toBe(true);
  });

  it("never asks a capstone question, which needs its text beside it", () => {
    const p = finish(emptyProgress(), linux, ["capstone"], questionsIn(linux, "capstone"));
    expect(pick(p).some((id) => id.startsWith("linux/capstone/"))).toBe(false);
  });
});

describe("chosen subjects", () => {
  it("are the only ones asked about", () => {
    let p = finish(finish(emptyProgress(), linux, ["start-1", "start-2"]), cyberSecurity, ["basics-1", "basics-2"]);
    p = recordAnswer(p, "caching-1", false, "2027-01-04", YESTERDAY);
    expect(pick(choose(p, ["linux"])).every((id) => id.startsWith("linux/"))).toBe(true);
    expect(pick(choose(p, [BANK]))).toEqual(pickDaily(QUESTIONS, p, DAY).map((q) => q.id));
    expect(pick(choose(p, ["linux", BANK])).some((id) => !id.includes("/") && id !== "caching-1")).toBe(true);
  });

  it("start with the first unit of a course that was not begun", () => {
    expect(pick(choose(emptyProgress(), ["linux"])).every((id) => id.startsWith("linux/start-"))).toBe(true);
  });

  it("fall back to the started courses when none of them exists anymore", () => {
    expect(drillPlan(choose(emptyProgress(), ["gone"]))).toEqual({ subjects: [BANK], chosen: false, current: null });
  });

  it("are saved, and the newest choice counts on every device", () => {
    const a = { ...emptyProgress(), drill: { subjects: ["linux"], at: 5 } };
    const b = { ...emptyProgress(), drill: { subjects: null, at: 9 } };
    expect(mergeProgress(a, b).drill).toEqual(b.drill);
    expect(mergeProgress(b, a).drill).toEqual(b.drill);
    expect(mergeProgress(a, emptyProgress()).drill).toEqual(a.drill);
    expect(mergeProgress(emptyProgress(), emptyProgress())).not.toHaveProperty("drill");
    expect(forAccount(a, YESTERDAY).drill).toEqual(a.drill);
    expect(readProgress(JSON.parse(JSON.stringify(a)))).toEqual({ progress: a, damaged: false });
    expect(readProgress({ ...a, drill: { subjects: "linux", at: 5 } })).toEqual({ progress: emptyProgress(), damaged: true });
  });
});

describe("a drill that is already there", () => {
  it("is drawn again after a lesson was finished, as long as nobody has begun it", () => {
    const before = draw(finish(emptyProgress(), linux, ["start-1"]));
    const after = draw(finish(before, linux, ["start-2", "start-3"]));
    expect(after.session!.from).not.toBe(before.session!.from);
    expect(draw(finish(before, linux, ["start-2"]), DAY, true).session).toEqual(before.session);
    expect(draw(before)).toBe(before);
  });

  it("stays when it is under way or done, also one saved before drills were personal", () => {
    for (const results of [{ "caching-1": true } as Record<string, boolean>, { "caching-1": true, "storage-1": false }]) {
      const p = { ...finish(emptyProgress(), linux, ["start-1", "start-2"]), session: { day: DAY, ids: ["caching-1", "storage-1"], results } };
      expect(draw(p)).toBe(p);
    }
    const typed = { ...finish(emptyProgress(), linux, ["start-1"]), session: { day: DAY, ids: ["caching-4"], results: {}, open: { id: "caching-4", text: "a" } } };
    expect(draw(typed)).toBe(typed);
  });

  it("counts for the streak like any other", () => {
    let p = draw({ ...finish(emptyProgress(), linux, ["start-1", "start-2"]), streak: { count: 3, lastDay: "2027-01-04" } });
    for (const id of p.session!.ids) p = answer(p, id, true, DAY);
    expect(p.streak).toEqual({ count: 4, lastDay: DAY });
    expect(p.history[DAY]).toEqual({ correct: 5, total: 5 });
  });

  it("does not push the next review away when a question comes up early and is answered right", () => {
    let p = draw(finish(emptyProgress(), linux, ["start-1", "start-2"]));
    const id = p.session!.ids[0]!;
    const { due } = p.attempts[id]!;
    p = answer(p, id, true, DAY);
    expect(p.attempts[id]!.due).toBe(due);
  });
});
