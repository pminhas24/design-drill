import type { ChoiceBody, CommandBody, Difficulty, ShortBody } from "../types.js";

/**
 * Short forms for writing a course's questions. `id` is "<lesson or test>/<number>"; the course goes in front.
 * For multiple choice the right answer comes first. The app shuffles the choices.
 */
export function questionsFor(course: string) {
  return {
    pick: (id: string, difficulty: Difficulty, prompt: string, choices: string[], explanation: string): ChoiceBody => ({
      id: `${course}/${id}`,
      difficulty,
      kind: "choice",
      prompt,
      choices,
      answer: 0,
      explanation,
    }),
    write: (id: string, difficulty: Difficulty, prompt: string, keyPoints: string[], sampleAnswer: string, explanation: string): ShortBody => ({
      id: `${course}/${id}`,
      difficulty,
      kind: "short",
      prompt,
      keyPoints,
      sampleAnswer,
      explanation,
    }),
    /** A command to type. The first of `accept` is shown afterwards, with `output` as what it might print. */
    command: (id: string, difficulty: Difficulty, prompt: string, accept: string | string[], output: string, explanation: string, at?: "home"): CommandBody => ({
      id: `${course}/${id}`,
      difficulty,
      kind: "command",
      prompt,
      accept: [accept].flat(),
      output,
      explanation,
      ...(at === "home" && { home: true }),
    }),
  };
}
