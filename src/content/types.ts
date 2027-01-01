export const TOPICS = [
  "caching",
  "load-balancing",
  "databases",
  "replication",
  "partitioning",
  "consistency",
  "messaging",
  "api-design",
  "reliability",
  "estimation",
  "networking",
  "storage",
] as const;

export type Topic = (typeof TOPICS)[number];

/** "load-balancing" becomes "Load balancing". */
export function topicLabel(topic: Topic): string {
  if (topic === "api-design") return "API design";
  const words = topic.replaceAll("-", " ");
  return words[0]!.toUpperCase() + words.slice(1);
}

/** 1 = warm-up, 2 = interview standard, 3 = senior-level nuance */
export type Difficulty = 1 | 2 | 3;

type Base = {
  /** Stable id, never reused. In the daily bank "<topic>-<number>", in a course "<course>/<lesson or test>/<number>". */
  id: string;
  difficulty: Difficulty;
  prompt: string;
  /** Shown after answering. Plain language, 1-4 sentences. */
  explanation: string;
};

export type ChoiceBody = Base & {
  kind: "choice";
  choices: string[];
  /** Index into choices */
  answer: number;
};

export type ShortBody = Base & {
  kind: "short";
  /** Points a good answer covers. Used for self-check now and AI feedback later. */
  keyPoints: string[];
  sampleAnswer: string;
};

/** Everything needed to ask a question, wherever it comes from. */
export type QuestionBody = ChoiceBody | ShortBody;

/** A question in the daily bank. */
export type Question = QuestionBody & { topic: Topic };
