import { describe, expect, it } from "vitest";
import { TOPICS } from "../types.js";
import { QUESTIONS } from "../questions.js";
import { COURSES } from "./catalog.js";
import { drill } from "./system-design/sources.js";
import { itemsOf, type Course, type CourseInfo } from "./types.js";
import { validateCourse } from "./validate.js";

describe.each(COURSES)("course $id", (info) => {
  it("has no validation problems", async () => {
    expect(validateCourse(await info.load(), info)).toEqual([]);
  });

  it("cannot be confused with a topic of the daily bank", () => {
    expect(TOPICS as readonly string[]).not.toContain(info.id);
    expect(QUESTIONS.filter((q) => q.id.startsWith(`${info.id}/`))).toEqual([]);
  });

  it("points to lessons of other courses that exist, by their right title", async () => {
    const related = (await info.load()).units.flatMap((u) => u.lessons.flatMap((l) => l.related ?? []));
    for (const r of related) {
      expect(r.course).not.toBe(info.id);
      const lessons = (await COURSES.find((c) => c.id === r.course)!.load()).units.flatMap((u) => u.lessons);
      expect(lessons.find((l) => l.id === r.lesson)?.title, `${r.course}/${r.lesson}`).toBe(r.title);
    }
  });

  it("does not repeat a prompt", async () => {
    const prompts = itemsOf(await info.load()).flatMap((i) => i.questions.map((q) => q.prompt));
    expect(prompts.filter((p, i) => prompts.indexOf(p) !== i)).toEqual([]);
  });

  it("does not give the right answer away by its length", async () => {
    const choices = itemsOf(await info.load()).flatMap((i) => i.questions.flatMap((q) => (q.kind === "choice" ? [q] : [])));
    const longest = choices.filter((q) => q.choices.every((c, i) => i === q.answer || c.length < q.choices[q.answer]!.length));
    expect(longest.length / choices.length, longest.map((q) => q.id).join(", ")).toBeLessThan(0.5);
  });
});

describe("a drill question asked in a course", () => {
  it("is the same question under an id of the course, so the drill's results are not touched", () => {
    const bank = structuredClone(QUESTIONS);
    const asked = drill("scale-1/1", "caching-1", "More.");
    const { topic: _, ...original } = QUESTIONS.find((q) => q.id === "caching-1")!;
    expect(asked).toEqual({ ...original, id: "system-design/scale-1/1", explanation: `${original.explanation} More.` });
    expect(QUESTIONS).toEqual(bank);
  });

  it("must exist", () => {
    expect(() => drill("scale-1/1", "caching-999")).toThrow(/caching-999/);
  });
});

describe("validateCourse", () => {
  const info = COURSES[0]!;
  const broken = async (edit: (c: Course) => void, change: Partial<CourseInfo> = {}) => {
    // The checks of labs are functions, which cannot be copied, and nothing here changes them.
    const { labs, ...rest } = await info.load();
    const course: Course = { ...structuredClone(rest), labs };
    edit(course);
    return validateCourse(course, { ...info, ...change }).map((p) => p.message).join("\n");
  };

  it.each<[string, (c: Course) => void, RegExp]>([
    ["a lesson without sources", (c) => void (c.units[0]!.lessons[0]!.sources = []), /needs a source/],
    ["a source that is not https", (c) => void (c.units[0]!.lessons[0]!.sources[0]!.url = "http://example.com"), /not an https address/],
    ["a question with another lesson's id", (c) => void (c.units[0]!.lessons[0]!.questions[0]!.id = "cyber-security/basics-2/9"), /id must be/],
    ["the same lesson twice", (c) => void c.units[0]!.lessons.push(c.units[0]!.lessons[0]!), /duplicate lesson/],
    ["an unknown level", (c) => void ((c.units[0]!.level as string) = "Expert"), /unknown level/],
    ["a level that goes down", (c) => void (c.units = [{ ...c.units[0]!, level: "Advanced" }, { ...c.units[0]!, level: "Beginner" }]), /must not get easier/],
    ["a code sample too wide for a phone", (c) => void c.units[0]!.lessons[0]!.body.push("```\n" + "x".repeat(37) + "\n```"), /wider than 36/],
    ["an unclosed mark in the text", (c) => void c.units[0]!.lessons[0]!.body.push("some `code"), /unclosed `/],
    ["an unclosed mark in a question", (c) => void (c.units[0]!.lessons[0]!.questions[0]!.explanation = "This is *not closed, and it is long enough."), /unclosed \*/],
    ["a list with a missing mark", (c) => void c.units[0]!.lessons[0]!.body.push("- one\ntwo"), /needs its mark/],
    ["a bad answer index", (c) => void Object.assign(c.units[0]!.quiz.questions[0]!, { answer: 9 }), /out of range/],
    ["a short quiz", (c) => void c.units[0]!.quiz.questions.splice(1), /at least 5/],
  ])("catches %s", async (_, edit, message) => {
    expect(await broken(edit)).toMatch(message);
  });

  it("catches a catalog that is out of date", async () => {
    expect(await broken(() => {}, { questions: 1, items: 1, units: 99 })).toMatch(/1 items[\s\S]*1 questions|99 units/);
  });
});
