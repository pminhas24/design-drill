import type { Lab } from "../../labs/types.js";
import type { QuestionBody } from "../types.js";

export const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
export type Level = (typeof LEVELS)[number];

export type Source = { title: string; url: string };

/** A lesson of another course that explains more. The title is written out, so that the other course need not be loaded. */
export type Related = { course: string; lesson: string; title: string };

/**
 * One block of a lesson's text. Its first characters say what it is:
 * "## " a heading, "- " a list (one line per item), "1. " numbered steps, "> " a note to remember,
 * "```" a code sample, anything else a paragraph. `code`, **bold** and *emphasis* work in all but code samples, and in questions.
 */
export type Block = string;

export type Lesson = {
  /** "<unit>-<number>", never reused, because progress is stored by it. */
  id: string;
  title: string;
  body: Block[];
  questions: QuestionBody[];
  /** Lessons of other courses to go on with, instead of repeating them here. */
  related?: Related[];
  sources: Source[];
};

/** A unit's quiz ("<unit>-quiz"), the final test or the capstone. */
export type Test = {
  id: string;
  title: string;
  /** Shown before the questions. */
  body: Block[];
  /** True: the text can be opened again next to each question. */
  keepText?: boolean;
  questions: QuestionBody[];
  sources?: Source[];
};

export type Unit = {
  id: string;
  title: string;
  level: Level;
  summary: string;
  lessons: Lesson[];
  quiz: Test;
};

export type Course = {
  id: string;
  title: string;
  units: Unit[];
  /** Tests at the end of the course, such as the final test. */
  finals: Test[];
  /** Optional tasks to try out what was learned. They count for nothing else. */
  labs?: Lab[];
};

/** What the app knows about a course before it is opened. */
export type CourseInfo = {
  id: string;
  title: string;
  summary: string;
  levels: string;
  /** Counted here so that the course itself is not needed. A test checks them. */
  units: number;
  /** Lessons, quizzes and tests. */
  items: number;
  questions: number;
  labs: number;
  /** The number of lessons and tests in each unit, by unit id. */
  sizes: Record<string, number>;
  load: () => Promise<Course>;
};

/** Lessons and tests in the order a person meets them. */
export const itemsOf = (course: Course): (Lesson | Test)[] => [
  ...course.units.flatMap((u) => [...u.lessons, u.quiz]),
  ...course.finals,
];
