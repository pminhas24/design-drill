import { TOPICS, type Question } from "./types.js";

export type Problem = { id: string; message: string };

/** Checks the question bank for mistakes that would break the quiz. Returns [] when all is well. */
export function validateQuestions(questions: Question[]): Problem[] {
  const problems: Problem[] = [];
  const seen = new Set<string>();
  const add = (id: string, message: string) => problems.push({ id, message });

  for (const q of questions) {
    if (seen.has(q.id)) add(q.id, "duplicate id");
    seen.add(q.id);

    if (!(TOPICS as readonly string[]).includes(q.topic)) add(q.id, `unknown topic ${q.topic}`);
    if (!new RegExp(`^${q.topic}-\\d+$`).test(q.id)) add(q.id, "id must be <topic>-<number>");
    if (![1, 2, 3].includes(q.difficulty)) add(q.id, "difficulty must be 1, 2 or 3");
    if (q.prompt.trim().length < 15) add(q.id, "prompt is too short");
    if (q.explanation.trim().length < 30) add(q.id, "explanation is too short");

    if (q.kind === "choice") {
      if (q.choices.length < 2 || q.choices.length > 6) add(q.id, "needs 2 to 6 choices");
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) {
        add(q.id, "answer index is out of range");
      }
      const normalized = q.choices.map((c) => c.trim().toLowerCase());
      if (new Set(normalized).size !== normalized.length) add(q.id, "duplicate choices");
      if (normalized.some((c) => c.length === 0)) add(q.id, "empty choice");
    } else {
      if (q.keyPoints.length < 2) add(q.id, "short answers need at least 2 key points");
      if (q.sampleAnswer.trim().length < 30) add(q.id, "sample answer is too short");
    }
  }
  return problems;
}
