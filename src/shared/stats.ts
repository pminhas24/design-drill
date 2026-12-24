import { TOPICS, type Question, type Topic } from "../content/types.js";
import type { DayKey, Progress } from "./daily.js";

export type TopicResult = { topic: Topic; total: number; answered: number; right: number };

/** For each topic: how many questions have been answered, and how many of those were right the last time. */
export function topicResults(questions: Question[], p: Progress): TopicResult[] {
  return TOPICS.map((topic) => {
    const inTopic = questions.filter((q) => q.topic === topic);
    const attempts = inTopic.flatMap((q) => p.attempts[q.id] ?? []);
    return {
      topic,
      total: inTopic.length,
      answered: attempts.length,
      right: attempts.filter((a) => a.lastCorrect).length,
    };
  });
}

/** Finished days, newest first. */
export function pastDays(p: Progress): { day: DayKey; correct: number; total: number }[] {
  return Object.entries(p.history)
    .map(([day, r]) => ({ day, ...r }))
    .sort((a, b) => (a.day < b.day ? 1 : -1));
}

export type Review = { question: Question; due: DayKey };

/** Answered questions by review date, soonest first, split into due by `today` and later. */
export function reviews(questions: Question[], p: Progress, today: DayKey): { due: Review[]; upcoming: Review[] } {
  const all = questions
    .flatMap((question) => {
      const attempt = p.attempts[question.id];
      return attempt ? [{ question, due: attempt.due }] : [];
    })
    .sort((a, b) => a.due.localeCompare(b.due));
  return { due: all.filter((r) => r.due <= today), upcoming: all.filter((r) => r.due > today) };
}
