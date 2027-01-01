import { QUESTIONS } from "../../questions.js";
import type { QuestionBody } from "../../types.js";
import { questionsFor } from "../build.js";
import type { Source } from "../types.js";

const COURSE = "system-design";
export const { pick, write } = questionsFor(COURSE);

/**
 * A question of the daily drill, asked in the course too. Here it gets an id of the course, so the drill's own results and reviews
 * stay as they are. `more` is added to the explanation, such as what is wrong with the other choices.
 */
export function drill(id: string, from: string, more = ""): QuestionBody {
  const found = QUESTIONS.find((q) => q.id === from);
  if (!found) throw new Error(`There is no drill question ${from}`);
  const { topic: _, ...body } = found;
  return { ...body, id: `${COURSE}/${id}`, explanation: `${body.explanation} ${more}`.trim() };
}

export const link = (title: string, url: string): Source => ({ title, url });

/** A page of MDN Web Docs, by its path after /docs/. */
export const mdn = (title: string, path: string): Source => link(`MDN: ${title}`, `https://developer.mozilla.org/en-US/docs/${path}`);

/** An internet standard, by its number. */
export const rfc = (number: number, title: string): Source => link(`RFC ${number}: ${title}`, `https://www.rfc-editor.org/rfc/rfc${number}.html`);
