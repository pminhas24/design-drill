import { describe, expect, it } from "vitest";
import { QUESTIONS } from "./questions.js";
import { validateQuestions } from "./validate.js";
import { TOPICS, type Question } from "./types.js";

describe("question bank", () => {
  it("has no validation problems", () => {
    expect(validateQuestions(QUESTIONS)).toEqual([]);
  });

  it("covers every topic", () => {
    const covered = new Set(QUESTIONS.map((q) => q.topic));
    for (const t of TOPICS) expect(covered.has(t), `missing topic ${t}`).toBe(true);
  });

  it("has enough questions for a week of daily drills", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(35);
  });

  it("has at least 120 questions, spread evenly over topics and levels", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(120);
    for (const t of TOPICS) {
      const inTopic = QUESTIONS.filter((q) => q.topic === t);
      expect(inTopic.length, t).toBeGreaterThanOrEqual(8);
      expect(new Set(inTopic.map((q) => q.difficulty)).size, `levels in ${t}`).toBe(3);
    }
  });

  it("has about one short answer in five", () => {
    const share = QUESTIONS.filter((q) => q.kind === "short").length / QUESTIONS.length;
    expect(share).toBeGreaterThan(0.17);
    expect(share).toBeLessThan(0.23);
  });

  it("does not repeat a prompt", () => {
    expect(new Set(QUESTIONS.map((q) => q.prompt)).size).toBe(QUESTIONS.length);
  });
});

describe("validateQuestions", () => {
  const good: Question = {
    id: "caching-99",
    topic: "caching",
    difficulty: 1,
    kind: "choice",
    prompt: "A sample prompt that is long enough",
    choices: ["one", "two"],
    answer: 1,
    explanation: "An explanation that is long enough to pass the check.",
  };

  it("accepts a valid question", () => {
    expect(validateQuestions([good])).toEqual([]);
  });

  it("catches duplicate ids and a bad answer index", () => {
    const bad = { ...good, answer: 5 };
    const messages = validateQuestions([good, bad]).map((p) => p.message);
    expect(messages).toContain("duplicate id");
    expect(messages).toContain("answer index is out of range");
  });

  it("catches an id that does not match the topic", () => {
    const bad = { ...good, id: "storage-1" };
    expect(validateQuestions([bad]).map((p) => p.message)).toContain("id must be <topic>-<number>");
  });
});
