import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../content/questions.js";
import { answer, emptyProgress, parseProgress, sessionFor, setOpen, type Progress } from "./daily.js";
import { exportProgress, importProgress } from "./transfer.js";

const DAY = "2027-01-05";
function sample(): Progress {
  let p = sessionFor(emptyProgress(), QUESTIONS, DAY);
  const [a, b] = p.session!.ids as [string, string];
  p = answer(p, a, true, DAY, { picked: 0, order: [2, 0, 1, 3], spot: 1 });
  p = setOpen(p, { id: b, text: "half an answer", revealed: true });
  return { ...p, history: { "2027-01-04": { correct: 4, total: 5 } }, streak: { count: 1, lastDay: "2027-01-04" } };
}
const withCourse = (): Progress => ({
  ...sample(),
  courses: {
    "cyber-security": {
      lessons: { "basics-1": 1_798_000_000_000 },
      tests: { "basics-quiz": { correct: 6, total: 8, at: 1_798_000_000_001 } },
      runs: { "basics-2": { day: DAY, ids: ["a", "b"], results: { a: true }, open: { id: "a", picked: 0 } } },
      last: "basics-2",
    },
  },
});
const file = (progress: unknown) => JSON.stringify({ app: "design-drill", progress });

describe("export and import", () => {
  it("round-trips everything", () => {
    const p = withCourse();
    expect(importProgress(exportProgress(p), DAY)).toEqual({ ok: true, progress: JSON.parse(JSON.stringify(p)) });
  });

  it("reads a file from before courses existed", () => {
    const { courses: _, ...old } = sample();
    expect(importProgress(file(old), DAY)).toEqual({ ok: true, progress: { ...JSON.parse(JSON.stringify(old)), courses: {} } });
  });

  it.each([
    ["not JSON", "hello"],
    ["another app's file", JSON.stringify({ app: "other", progress: sample() })],
    ["no progress", JSON.stringify({ app: "design-drill" })],
    ["null", "null"],
    ["a newer version", file({ ...sample(), version: 2 })],
    ["a bad box", file({ ...sample(), attempts: { "caching-1": { box: 99, due: DAY, lastCorrect: true } } })],
    ["a bad date", file({ ...sample(), history: { "2027-02-31": { correct: 1, total: 5 } } })],
    ["more right than asked", file({ ...sample(), history: { [DAY]: { correct: 6, total: 5 } } })],
    ["a bad streak", file({ ...sample(), streak: { count: "7", lastDay: DAY } })],
    ["a streak from far in the future", file({ ...sample(), streak: { count: 7, lastDay: "2031-01-01" } })],
    ["a broken session", file({ ...sample(), session: { day: DAY, ids: "caching-1", results: {} } })],
    ["a broken course", file({ ...sample(), courses: { "cyber-security": { lessons: { "basics-1": "yes" }, tests: {}, runs: {}, last: null } } })],
    ["a missing section", file({ version: 1, attempts: {}, streak: { count: 0, lastDay: null }, session: null })],
  ])("refuses %s", (_, text) => {
    expect(importProgress(text, DAY)).toMatchObject({ ok: false, error: expect.any(String) });
  });
});

describe("parseProgress with partly damaged data", () => {
  it("keeps the good entries instead of crashing later or losing everything", () => {
    const p = parseProgress(
      JSON.stringify({
        version: 1,
        attempts: { "caching-1": { box: 1, due: DAY, lastCorrect: true }, "caching-2": null },
        streak: { count: 3, lastDay: DAY },
        history: null,
        session: { day: DAY, ids: null, results: {} },
      }),
    );
    expect(p).toEqual({
      ...emptyProgress(),
      attempts: { "caching-1": { box: 1, due: DAY, lastCorrect: true } },
      streak: { count: 3, lastDay: DAY },
    });
  });
});
