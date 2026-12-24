import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../content/questions.js";
import { TOPICS, topicLabel } from "../content/types.js";
import { emptyProgress, recordAnswer, type Progress } from "./daily.js";
import { pastDays, reviews, topicResults } from "./stats.js";

const DAY = "2027-01-05";
const progress = (): Progress => {
  let p = recordAnswer(emptyProgress(), "caching-1", true, "2027-01-01");
  p = recordAnswer(p, "caching-2", false, "2027-01-04");
  p = recordAnswer(p, "storage-1", true, DAY);
  return recordAnswer(p, "gone-1", false, "2027-01-01");
};

describe("topicLabel", () => {
  it("reads naturally", () => {
    expect(topicLabel("load-balancing")).toBe("Load balancing");
    expect(topicLabel("api-design")).toBe("API design");
  });
});

describe("topicResults", () => {
  it("counts answered questions and those right last time, for every topic", () => {
    const rows = topicResults(QUESTIONS, progress());
    expect(rows.map((r) => r.topic)).toEqual([...TOPICS]);
    const total = QUESTIONS.filter((q) => q.topic === "caching").length;
    expect(rows.find((r) => r.topic === "caching")).toEqual({ topic: "caching", total, answered: 2, right: 1 });
    expect(rows.find((r) => r.topic === "messaging")).toMatchObject({ answered: 0, right: 0 });
  });
});

describe("pastDays", () => {
  it("lists finished days, newest first", () => {
    const p = { ...emptyProgress(), history: { "2026-12-31": { correct: 3, total: 5 }, "2027-01-02": { correct: 5, total: 5 } } };
    expect(pastDays(p)).toEqual([
      { day: "2027-01-02", correct: 5, total: 5 },
      { day: "2026-12-31", correct: 3, total: 5 },
    ]);
  });
});

describe("reviews", () => {
  it("splits questions into due now and coming up, skipping ones no longer in the bank", () => {
    const { due, upcoming } = reviews(QUESTIONS, progress(), DAY);
    expect(due.map((r) => [r.question.id, r.due])).toEqual([
      ["caching-1", "2027-01-02"],
      ["caching-2", "2027-01-05"],
    ]);
    expect(upcoming.map((r) => [r.question.id, r.due])).toEqual([["storage-1", "2027-01-06"]]);
  });
});
