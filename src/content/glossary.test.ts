import { describe, expect, it } from "vitest";
import { COURSES } from "./courses/catalog.js";
import { findTerms, TERMS } from "./glossary.js";
import { problemsInMarks } from "./marks.js";

describe("glossary", () => {
  it.each(COURSES)("links each term of $id to a lesson that uses it", async (info) => {
    const lessons = new Map((await info.load()).units.flatMap((u) => u.lessons.map((l) => [l.id, `${l.title} ${l.body.join(" ")}`.toLowerCase()] as const)));
    const terms = TERMS.filter((t) => t.course === info.id);
    expect(terms.length).toBeGreaterThan(5 * info.units);
    const wrong = terms.filter((t) => ![t.term, ...t.also].some((name) => lessons.get(t.lesson)?.includes(name.toLowerCase())));
    expect(wrong.map((t) => `${t.term} in ${t.lesson}`)).toEqual([]);
  });

  it("explains each term once per course, in one to three short sentences", () => {
    const names = TERMS.map((t) => `${t.course}: ${t.term.toLowerCase()}`);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    for (const t of TERMS) {
      expect(problemsInMarks(t.meaning), t.term).toEqual([]);
      expect(t.meaning, t.term).toMatch(/^[A-Z`0-9].{14,220}[.?]$/);
      expect(COURSES.some((c) => c.id === t.course), t.term).toBe(true);
    }
  });

  it("finds terms by their start, a part, another name and their meaning, in this order", () => {
    const found = (typed: string) => findTerms(TERMS, typed).map((t) => t.term);
    expect(found("cache")[0]).toBe("Cache");
    expect(found("XSS")).toContain("Cross-site scripting");
    expect(found("Content Delivery")).toContain("CDN");
    expect(found("  safe to REPEAT ")).toContain("Idempotent");
    expect(found("zzz")).toEqual([]);
    expect(found(" ")).toHaveLength(TERMS.length);
  });
});
