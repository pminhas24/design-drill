import { problemsInMarks } from "./marks.js";
import { positionsIn } from "./positions.js";
import { readCommand } from "../shared/command.js";
import { TOPICS, type Question, type QuestionBody } from "./types.js";

export type Problem = { id: string; message: string };

/** Checks the daily question bank for mistakes that would break the quiz. Returns [] when all is well. */
export function validateQuestions(questions: Question[]): Problem[] {
  const problems = validateBodies(questions);
  for (const q of questions) {
    if (!(TOPICS as readonly string[]).includes(q.topic)) problems.push({ id: q.id, message: `unknown topic ${q.topic}` });
    if (!new RegExp(`^${q.topic}-\\d+$`).test(q.id)) problems.push({ id: q.id, message: "id must be <topic>-<number>" });
  }
  return problems;
}

/** The checks that hold for every question, in the daily bank and in courses. */
export function validateBodies(questions: QuestionBody[]): Problem[] {
  const problems: Problem[] = [];
  const seen = new Set<string>();
  const add = (id: string, message: string) => problems.push({ id, message });

  for (const q of questions) {
    if (seen.has(q.id)) add(q.id, "duplicate id");
    seen.add(q.id);

    if (![1, 2, 3].includes(q.difficulty)) add(q.id, "difficulty must be 1, 2 or 3");
    if (q.prompt.trim().length < 15) add(q.id, "prompt is too short");
    if (q.explanation.trim().length < 30) add(q.id, "explanation is too short");

    for (const words of positionsIn(q.explanation)) add(q.id, `the choices are mixed each time, so name the answer instead of "${words}"`);

    const texts = [q.prompt, q.explanation, ...(q.kind === "choice" ? q.choices : q.kind === "short" ? [...q.keyPoints, q.sampleAnswer] : [])];
    for (const text of texts) for (const message of problemsInMarks(text)) add(q.id, `${message}: ${text.slice(0, 40)}`);

    if (q.kind === "choice") {
      if (q.choices.length < 2 || q.choices.length > 6) add(q.id, "needs 2 to 6 choices");
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) {
        add(q.id, "answer index is out of range");
      }
      const normalized = q.choices.map((c) => c.trim().toLowerCase());
      if (new Set(normalized).size !== normalized.length) add(q.id, "duplicate choices");
      if (normalized.some((c) => c.length === 0)) add(q.id, "empty choice");
    } else if (q.kind === "command") {
      if (q.accept.length === 0) add(q.id, "needs a command to accept");
      const keys = q.accept.map((c) => {
        const read = readCommand(c);
        if (!read.ok) add(q.id, `${read.problem} ${c}`);
        return read.ok ? read.key : c;
      });
      const twice = q.accept.find((_, i) => keys.indexOf(keys[i]!) !== i);
      if (twice !== undefined) add(q.id, `already accepted in another form: ${twice}`);
      if (q.output !== q.output.trimEnd()) add(q.id, "the output ends with spaces or an empty line");
    } else {
      if (q.keyPoints.length < 2) add(q.id, "short answers need at least 2 key points");
      if (q.sampleAnswer.trim().length < 30) add(q.id, "sample answer is too short");
    }
  }
  return problems;
}
