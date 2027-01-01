import type { CSSProperties } from "react";
import { COURSES } from "../content/courses/catalog.js";
import type { Course } from "../content/courses/types.js";
import { QUESTIONS } from "../content/questions.js";
import { topicLabel, type QuestionBody } from "../content/types.js";
import { BANK, drillCourses, drillKey, pickDrill } from "../shared/drill.js";
import { sessionFor, type DayKey, type Progress } from "../shared/daily.js";
import { topicStyle, unitStyle } from "./topicColors.js";
import { loadedCourses } from "./useCourse.js";

/** A question of the daily drill, with where it comes from. */
export type DrillItem = { question: QuestionBody; label: string; /** Null for the system design drill. */ course: string | null; style: CSSProperties };

const bank = new Map<string, DrillItem>(QUESTIONS.map((q) => [q.id, { question: q, label: topicLabel(q.topic), course: null, style: topicStyle(q.topic) }]));

/** Each course's questions, worked out once. */
const known = new WeakMap<Course, Map<string, DrillItem>>();
function itemsIn(course: Course): Map<string, DrillItem> {
  const found = known.get(course);
  if (found) return found;
  const items = new Map<string, DrillItem>();
  const add = (questions: QuestionBody[], label: string, unit: number) => {
    for (const question of questions) items.set(question.id, { question, label, course: course.title, style: unitStyle(unit) });
  };
  course.units.forEach((u, i) => {
    for (const l of u.lessons) add(l.questions, l.title, i);
    add(u.quiz.questions, u.title, i);
  });
  for (const t of course.finals) add(t.questions, t.title, course.units.length);
  known.set(course, items);
  return items;
}

/** The question with this id, if its course has been loaded. */
export function drillItem(id: string): DrillItem | undefined {
  if (!id.includes("/")) return bank.get(id);
  const course = loadedCourses([id.split("/")[0]!])?.get(id.split("/")[0]!);
  return course && itemsIn(course).get(id);
}

/** Progress with the day's drill in it. While a course it needs is still loading, it is left as it is. */
export function withDrill(p: Progress, day: DayKey, hold = false): Progress {
  const courses = loadedCourses(drillCourses(p));
  if (!courses) return p;
  const questions = [...bank.values(), ...drillCourses(p).flatMap((id) => [...itemsIn(courses.get(id)!).values()])].map((i) => i.question);
  return sessionFor(p, questions, day, { pick: (q) => pickDrill(q, courses, day), from: drillKey(p), hold });
}

export const subjectTitle = (subject: string) => (subject === BANK ? "System design drill" : COURSES.find((c) => c.id === subject)!.title);

/** "A", "A and B" or "A, B and C". */
export const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
