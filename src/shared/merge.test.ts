import { describe, expect, it } from "vitest";
import { addDays, answer, emptyProgress, readProgress, recordAnswer, type Progress } from "./daily.js";
import { forAccount, mergeProgress } from "./merge.js";

const DAY = "2027-01-05";
const T = Date.UTC(2027, 0, 5, 12);
const at = (over: Partial<Progress>): Progress => ({ ...emptyProgress(), ...over });
const ids = ["a-1", "a-2", "a-3"];
const course = (over: object = {}) => ({ c: { lessons: {}, tests: {}, runs: {}, last: null, ...over } });

/** Two devices that have both been used, in every part of progress. */
const phone = at({
  attempts: { "a-1": { box: 2, due: "2027-01-11", lastCorrect: true }, "a-2": { box: 0, due: "2027-01-06", lastCorrect: false, at: T }, "c/l-1/1": { box: 0, due: "2027-01-06", lastCorrect: true, at: T } },
  history: { "2027-01-03": { correct: 3, total: 5 }, "2027-01-04": { correct: 5, total: 5 } },
  streak: { count: 2, lastDay: "2027-01-04" },
  session: { day: DAY, ids, results: { "a-1": true } },
  courses: course({ lessons: { "l-1": T }, tests: { "u-quiz": { correct: 5, total: 8, at: T } }, last: "l-1" }),
});
const laptop = at({
  attempts: { "a-1": { box: 0, due: "2027-01-06", lastCorrect: false }, "a-3": { box: 1, due: "2027-01-08", lastCorrect: true, at: T - 5 } },
  history: { "2027-01-02": { correct: 1, total: 5 }, "2027-01-01": { correct: 2, total: 5 } },
  streak: { count: 2, lastDay: "2027-01-02" },
  session: { day: DAY, ids, results: { "a-2": false } },
  courses: course({ lessons: { "l-2": T - 9 }, tests: { "u-quiz": { correct: 7, total: 8, at: T - 9 } }, last: "l-2" }),
});

describe("mergeProgress", () => {
  const merged = mergeProgress(phone, laptop);

  it("keeps everything from both devices, and the newest answer to each question", () => {
    expect(Object.keys(merged.attempts).sort()).toEqual(["a-1", "a-2", "a-3", "c/l-1/1"]);
    // Neither has a time. The review dates say the phone's is from January 4 and the laptop's from January 5.
    expect(merged.attempts["a-1"]).toEqual(laptop.attempts["a-1"]);
    expect(Object.keys(merged.history)).toHaveLength(4);
    expect(merged.courses.c).toMatchObject({ lessons: { "l-1": T, "l-2": T - 9 }, tests: { "u-quiz": { correct: 7 } }, last: "l-1" });
  });

  it("joins two halves of a streak", () => {
    expect(merged.streak).toEqual({ count: 4, lastDay: "2027-01-04" });
  });

  it("does not join streaks across a missed day", () => {
    const late = at({ streak: { count: 1, lastDay: DAY }, history: { [DAY]: { correct: 1, total: 5 } } });
    expect(mergeProgress(laptop, late).streak).toEqual({ count: 1, lastDay: DAY });
  });

  it("never makes a streak shorter than the newest one, even if its past days are missing", () => {
    expect(mergeProgress(at({ streak: { count: 40, lastDay: DAY } }), phone).streak).toEqual({ count: 40, lastDay: DAY });
  });

  it("finishes the day when the two devices together answered all of the drill", () => {
    const both = mergeProgress(phone, at({ session: { day: DAY, ids, results: { "a-2": true, "a-3": false } } }));
    expect(both.history[DAY]).toEqual({ correct: 2, total: 3 });
    expect(both.streak).toEqual({ count: 3, lastDay: DAY });
  });

  it("gives the same result in either order, and when repeated", () => {
    const plain = (p: Progress) => JSON.parse(JSON.stringify(p)) as Progress;
    expect(plain(mergeProgress(laptop, phone))).toEqual(plain(merged));
    for (const one of [phone, laptop, merged]) expect(mergeProgress(merged, one)).toEqual(merged);
    expect(mergeProgress(emptyProgress(), phone)).toEqual(phone);
    expect(mergeProgress(phone, emptyProgress())).toEqual(phone);
  });

  it("takes the finished drill of the day over one just proposed or half done", () => {
    const finished = at({ session: { day: DAY, ids: ["x-1"], results: { "x-1": true } }, history: { [DAY]: { correct: 1, total: 1 } } });
    for (const other of [at({ session: { day: DAY, ids, results: {} } }), phone]) {
      expect(mergeProgress(finished, other).session).toEqual(finished.session);
      expect(mergeProgress(other, finished).session).toEqual(finished.session);
    }
  });

  it("takes today's drill over yesterday's finished one", () => {
    const yesterday = at({ session: { day: "2027-01-04", ids, results: { "a-1": true, "a-2": true, "a-3": true } } });
    const today = at({ session: { day: DAY, ids, results: {} } });
    expect(mergeProgress(yesterday, today).session!.day).toBe(DAY);
    expect(mergeProgress(today, yesterday).session!.day).toBe(DAY);
  });

  it("keeps what is on screen on the device in use, unless the other one has answered it", () => {
    const typing = { ...phone.session!, open: { id: "a-3", text: "half a sentence" } };
    expect(mergeProgress(laptop, { ...phone, session: typing }).session!.open).toEqual(typing.open);
    const answered = at({ session: { day: DAY, ids, results: { "a-3": true } } });
    const p = mergeProgress(answered, { ...phone, session: typing });
    expect(p.session!.open).toBeUndefined();
    expect(readProgress(JSON.parse(JSON.stringify(p)))!.damaged).toBe(false);
  });

  it("forgets a half-done lesson that the other device finished later, but not one begun again", () => {
    const run = { day: DAY, ids: ["c/l-1/1", "c/l-1/2"], results: { "c/l-1/1": true } };
    const half = (time: number) => at({ attempts: { "c/l-1/1": { box: 0, due: "2027-01-06", lastCorrect: true, at: time } }, courses: course({ runs: { "l-1": run }, last: "l-1" }) });
    expect(mergeProgress(half(T - 50), phone).courses.c!.runs).toEqual({});
    expect(mergeProgress(half(T + 50), phone).courses.c!.runs).toEqual({ "l-1": run });
  });

  it("matches answers given one after the other on a single device", () => {
    const start = at({ session: { day: DAY, ids, results: {} } });
    const one = answer(start, "a-1", true, DAY);
    const two = answer(one, "a-2", false, DAY);
    expect(mergeProgress(two, one)).toEqual(two);
  });
});

describe("forAccount", () => {
  it("leaves out what is on screen, and typed text", () => {
    const p = forAccount({ ...phone, session: { ...phone.session!, open: { id: "a-3", text: "private words" } } }, T);
    expect(JSON.stringify(p)).not.toContain("private");
    expect(p.session).toEqual(phone.session);
  });

  it("pulls back times from a clock that runs ahead", () => {
    const wrong = { ...recordAnswer(emptyProgress(), "a-1", true, "2031-01-01", T * 2), streak: { count: 9, lastDay: "2031-01-01" }, history: { "2031-01-01": { correct: 1, total: 5 } }, session: { day: "2031-01-01", ids, results: {} } };
    const p = forAccount(wrong, T);
    expect(p).toMatchObject({ history: {}, session: null, streak: { count: 0 } });
    expect(p.attempts["a-1"]!.at).toBe(T);
    expect(p.attempts["a-1"]!.due <= addDays(DAY, 32)).toBe(true);
  });

  it("drops ids that no question could have", () => {
    expect(forAccount(at({ attempts: { ["x".repeat(500)]: { box: 0, due: DAY, lastCorrect: true }, "<b>": { box: 0, due: DAY, lastCorrect: true } } }), T).attempts).toEqual({});
  });

  it("gives the same text each time, so that nothing is saved twice", () => {
    const once = forAccount(mergeProgress(phone, laptop), T);
    expect(JSON.stringify(forAccount(mergeProgress(once, forAccount(laptop, T)), T))).toBe(JSON.stringify(once));
  });
});
