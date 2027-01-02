import { problemsInMarks } from "../marks.js";
import { validateBodies, type Problem } from "../validate.js";
import type { Lab } from "../../labs/types.js";
import { itemsOf, LEVELS, type Block, type Course, type CourseInfo } from "./types.js";

/** What fits on a phone without scrolling sideways. */
const MAX_CODE_WIDTH = 36;

/** Checks a course for mistakes that would break it or lose someone's place. Returns [] when all is well. */
export function validateCourse(course: Course, info: CourseInfo): Problem[] {
  const items = itemsOf(course);
  const questions = items.flatMap((i) => i.questions);
  const problems = validateBodies(questions);
  const add = (id: string, message: string) => problems.push({ id, message });

  if (!/^[a-z]+(-[a-z]+)*$/.test(course.id)) add(course.id, "course id must be lowercase words joined by hyphens");
  if (info.id !== course.id || info.title !== course.title) add(course.id, "id and title must match the catalog");
  if (info.units !== course.units.length) add(course.id, `the catalog says ${info.units} units, the course has ${course.units.length}`);
  if (info.items !== items.length) add(course.id, `the catalog says ${info.items} items, the course has ${items.length}`);
  if (info.questions !== questions.length) add(course.id, `the catalog says ${info.questions} questions, the course has ${questions.length}`);

  const labs = course.labs ?? [];
  if (info.labs !== labs.length) add(course.id, `the catalog says ${info.labs} labs, the course has ${labs.length}`);
  for (const lab of labs) for (const message of problemsInLab(lab, course)) add(lab.id, message);
  for (const id of labs.map((l) => l.id).filter((x, i, all) => all.indexOf(x) !== i)) add(id, "duplicate lab id");
  if (course.units.some((u) => u.id === "lab")) add("lab", "this id is taken by the labs");

  const sizes = Object.fromEntries(course.units.map((u) => [u.id, u.lessons.length + 1]));
  if (JSON.stringify(info.sizes) !== JSON.stringify(sizes)) add(course.id, `the catalog needs the sizes ${JSON.stringify(sizes)}`);

  const ids = items.map((i) => i.id);
  for (const id of ids.filter((x, i) => ids.indexOf(x) !== i)) add(id, "duplicate lesson or test id");
  if (ids.includes("review")) add("review", "this id is taken by the review");
  if (ids.includes("completed")) add("completed", "this id is taken by the page for a finished course");

  let level = 0;
  for (const unit of course.units) {
    const at = (LEVELS as readonly string[]).indexOf(unit.level);
    if (at === -1) add(unit.id, `unknown level ${String(unit.level)}`);
    else if (at < level) add(unit.id, "units must not get easier");
    level = Math.max(level, at);
    if (unit.summary.trim().length < 20) add(unit.id, "summary is too short");
    if (unit.lessons.length === 0) add(unit.id, "needs at least 1 lesson");
    if (unit.quiz.id !== `${unit.id}-quiz`) add(unit.quiz.id, "quiz id must be <unit>-quiz");
    if (unit.quiz.questions.length < 5) add(unit.quiz.id, "needs at least 5 questions");
    for (const lesson of unit.lessons) {
      if (!new RegExp(`^${unit.id}-\\d+$`).test(lesson.id)) add(lesson.id, "lesson id must be <unit>-<number>");
      if (lesson.questions.length < 2) add(lesson.id, "needs at least 2 questions");
      else if (lesson.questions.filter((q) => q.kind !== "short").length < 2) add(lesson.id, "needs 2 questions that are not short answers, for the Test out quiz");
      if (lesson.sources.length === 0) add(lesson.id, "needs a source");
      const words = lesson.body.join(" ").split(/\s+/).length;
      if (words < 120 || words > 700) add(lesson.id, `has ${words} words, and a short lesson has 120 to 700`);
    }
  }

  for (const item of items) {
    if (item.title.trim().length < 3) add(item.id, "title is too short");
    for (const q of item.questions) {
      if (!new RegExp(`^${course.id}/${item.id}/\\d+$`).test(q.id)) add(q.id, `id must be ${course.id}/${item.id}/<number>`);
    }
    for (const block of item.body) for (const message of problemsIn(block)) add(item.id, `${message}: ${block.slice(0, 40)}`);
    for (const s of item.sources ?? []) {
      if (!URL.canParse(s.url) || new URL(s.url).protocol !== "https:") add(item.id, `source is not an https address: ${s.url}`);
      if (s.title.trim().length < 5) add(item.id, `source needs a title: ${s.url}`);
    }
  }
  return problems;
}

function problemsInLab(lab: Lab, course: Course): string[] {
  const out: string[] = [];
  if (!/^lab(-[a-z]+)+$/.test(lab.id)) out.push("lab id must be lab-<words>");
  if (!course.units.some((u) => u.id === lab.unit)) out.push(`there is no unit ${lab.unit}`);
  if (lab.title.trim().length < 3) out.push("title is too short");
  if (lab.goals.length < 2) out.push("needs at least 2 goals");
  if (lab.hints.length < 3) out.push("needs at least 3 hints");
  if (lab.solution.length === 0 || lab.otherWays.length === 0) out.push("needs a solution and another way that is accepted");
  for (const block of [...lab.task, ...lab.recap]) out.push(...problemsIn(block).map((m) => `${m}: ${block.slice(0, 40)}`));
  for (const text of [...lab.hints, ...lab.goals.map((g) => g.text), ...lab.solution.map((s) => s.say)]) out.push(...problemsInMarks(text).map((m) => `${m}: ${text.slice(0, 40)}`));
  for (const s of lab.sources ?? []) if (!URL.canParse(s.url) || new URL(s.url).protocol !== "https:") out.push(`source is not an https address: ${s.url}`);
  return out;
}

/** Mistakes in the small text format of a block, which would show up as stray marks on the page. */
function problemsIn(block: Block): string[] {
  if (block.startsWith("```")) {
    if (!/^```\n[\s\S]+\n```$/.test(block)) return ["code sample must start and end with ``` on lines of their own"];
    return block.split("\n").some((line) => line.length > MAX_CODE_WIDTH) ? [`code sample is wider than ${MAX_CODE_WIDTH} characters, and would scroll on a phone`] : [];
  }
  const out: string[] = [];
  if (block.trim() === "" || block !== block.trim()) out.push("empty block, or spaces around it");
  for (const line of block.split("\n")) out.push(...problemsInMarks(line.replace(/^- /, "")));
  const mark = ["- ", "1. "].find((m) => block.startsWith(m));
  if (mark && !block.split("\n").every((line) => (mark === "- " ? line.startsWith("- ") : /^\d+\. /.test(line)))) out.push("every line of a list needs its mark");
  if (!mark && block.includes("\n")) out.push("line break outside a list");
  return out;
}
