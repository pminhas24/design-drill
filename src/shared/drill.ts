import { COURSES } from "../content/courses/catalog.js";
import { itemsOf, type Course } from "../content/courses/types.js";
import { QUESTIONS } from "../content/questions.js";
import type { QuestionBody } from "../content/types.js";
import { courseProgress, isDone, isStarted } from "./course.js";
import { DAILY_SIZE, dayKeyOf, pickDaily, seededRandom, shuffle, type DayKey, type Progress } from "./daily.js";

/** The subject of the original system design questions, which belong to no course. Courses go by their own id. */
export const BANK = "drill";
export const SUBJECTS: string[] = [...COURSES.map((c) => c.id), BANK];

export type DrillPlan = {
  subjects: string[];
  /** Chosen by the person, rather than worked out from the courses they have started. */
  chosen: boolean;
  /** The course among the subjects that was used last. A short drill is filled up from its first unit. */
  current: string | null;
};

/** When a question of the course was last answered, in milliseconds. */
const lastUsed = (p: Progress, course: string) =>
  Object.entries(p.attempts).reduce((latest, [id, a]) => (id.startsWith(`${course}/`) ? Math.max(latest, a.at ?? 0) : latest), 0);

/** The courses a person has started, the one used last first. */
export function startedCourses(p: Progress): string[] {
  return COURSES.map((c) => c.id)
    .filter((id) => isStarted(courseProgress(p, id)))
    .map((id) => [id, lastUsed(p, id)] as const)
    .sort(([, a], [, b]) => b - a)
    .map(([id]) => id);
}

/** What the daily drill asks about: what the person chose, else the courses they have started, else system design. */
export function drillPlan(p: Progress): DrillPlan {
  const started = startedCourses(p);
  const picked = p.drill?.subjects?.filter((s) => SUBJECTS.includes(s)) ?? [];
  const subjects = picked.length > 0 ? picked : started.length > 0 ? [...started, BANK] : [BANK];
  return {
    subjects,
    chosen: picked.length > 0,
    current: started.find((id) => subjects.includes(id)) ?? subjects.find((s) => s !== BANK) ?? null,
  };
}

/**
 * Says what a drill was drawn from, so that one nobody has begun can follow a newly finished lesson or another choice of
 * subjects. Undefined for the drill of people who take no course, as in progress saved before this existed.
 */
export function drillKey(p: Progress): string | undefined {
  const plan = drillPlan(p);
  if (plan.current === null) return undefined;
  const parts = plan.subjects.map((s) => {
    const c = courseProgress(p, s);
    return `${s}:${Object.keys(c.lessons).length + Object.keys(c.tests).length}`;
  });
  return `${plan.chosen ? "chosen" : "auto"} ${parts.sort().join(" ")}`;
}

/** The courses that must be loaded to choose the drill, and to show the one under way. */
export function drillCourses(p: Progress): string[] {
  const inSession = (p.session?.ids ?? []).filter((id) => id.includes("/")).map((id) => id.split("/")[0]!);
  return COURSES.map((c) => c.id).filter((id) => drillPlan(p).subjects.includes(id) || inSession.includes(id));
}

/**
 * The day's questions. From the finished lessons and tests of each subject: first what was missed, then what is due, then a
 * mix, with the subjects taking turns. If that is not enough, the first unit of the current course fills it up. Old system
 * design questions come back when they are due; new ones come only to people who chose that subject or take no course.
 * The same day and progress always give the same set.
 */
export function pickDrill(p: Progress, courses: ReadonlyMap<string, Course>, day: DayKey, size = DAILY_SIZE): string[] {
  const plan = drillPlan(p);
  if (plan.current === null) return pickDaily(QUESTIONS, p, day, size).map((q) => q.id);
  const rand = seededRandom(`drill:${day}`);
  const answeredToday = (id: string) => {
    const at = p.attempts[id]?.at;
    return at !== undefined && dayKeyOf(new Date(at)) === day;
  };
  const lists = shuffle(plan.subjects, rand).map((subject) => {
    const all = subject === BANK ? QUESTIONS : finishedQuestions(p, courses.get(subject)!);
    // Mixed first, so that questions with the same date do not always start with the earliest unit.
    const seen = shuffle(all, rand).flatMap((q) => (p.attempts[q.id] ? [{ id: q.id, ...p.attempts[q.id]! }] : []));
    const soonest = (a: { due: DayKey }, b: { due: DayKey }) => a.due.localeCompare(b.due);
    const missed = seen.filter((a) => !a.lastCorrect).sort(soonest).map((a) => a.id);
    const due = seen.filter((a) => a.lastCorrect && a.due <= day).sort(soonest).map((a) => a.id);
    const rank = (q: QuestionBody) => (subject === BANK ? (p.attempts[q.id] ? 9 : q.difficulty) : answeredToday(q.id) ? 1 : 0);
    const mix = subject === BANK && !plan.chosen ? [] : shuffle(all, rand).sort((a, b) => rank(a) - rank(b)).map((q) => q.id);
    return { missed, due, mix };
  });
  const firstUnit = courses.get(plan.current)!.units[0]!.lessons.flatMap((l) => l.questions.map((q) => q.id));
  const line = [...inTurn(lists.map((l) => l.missed)), ...inTurn(lists.map((l) => l.due)), ...inTurn(lists.map((l) => l.mix)), ...firstUnit];
  return [...new Set(line)].slice(0, size);
}

/** Questions of finished lessons and tests. A test whose questions need its own text beside them, such as a capstone, is left out. */
function finishedQuestions(p: Progress, course: Course): QuestionBody[] {
  const c = courseProgress(p, course.id);
  return itemsOf(course).filter((i) => isDone(c, i.id) && !("keepText" in i && i.keepText)).flatMap((i) => i.questions);
}

/** The first of each list, then the second of each, and so on. */
function inTurn<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat();
}
