import { glossary as cyberSecurity } from "./courses/cyber-security/glossary.js";
import { glossary as linux } from "./courses/linux/glossary.js";
import { glossary as networking } from "./courses/networks/glossary.js";
import { glossary as systemDesign } from "./courses/system-design/glossary.js";

/** A term, what it means in plain words, the lesson that explains it, and other words the lesson uses for it. */
export type Entry = [term: string, meaning: string, lesson: string, also?: string[]];

export type Term = { term: string; meaning: string; course: string; lesson: string; also: string[] };

/** The terms of each course, by course id. Loaded only when someone opens the glossary. */
const BY_COURSE: Record<string, Entry[]> = { "cyber-security": cyberSecurity, "system-design": systemDesign, linux, networks: networking };

/** All terms from A to Z. */
export const TERMS: Term[] = Object.entries(BY_COURSE)
  .flatMap(([course, entries]) => entries.map(([term, meaning, lesson, also = []]) => ({ term, meaning, course, lesson, also })))
  .sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" }) || a.course.localeCompare(b.course));

const simple = (text: string) => text.toLowerCase().replace(/[^a-z0-9&+./~$-]+/g, " ").trim();

/** The terms that fit what was typed: those that start with it, then those that contain it, then those that explain it. */
export function findTerms(terms: Term[], typed: string): Term[] {
  const words = simple(typed);
  if (words === "") return terms;
  const rank = ({ term, also, meaning }: Term) => {
    const names = [term, ...also].map(simple);
    if (names.some((n) => n.startsWith(words))) return 0;
    if (names.some((n) => n.includes(words))) return 1;
    const text = simple(`${names.join(" ")} ${meaning}`);
    return words.split(" ").every((w) => text.includes(w)) ? 2 : 3;
  };
  return terms.map((t) => [rank(t), t] as const).filter(([r]) => r < 3).sort(([a], [b]) => a - b).map(([, t]) => t);
}
