import { useEffect, useReducer, useState } from "react";
import { COURSES } from "../content/courses/catalog.js";
import type { Course } from "../content/courses/types.js";

/** Courses opened since the page loaded. */
const loaded = new Map<string, Course>();

async function load(id: string): Promise<Course> {
  const info = COURSES.find((c) => c.id === id);
  if (!info) throw new Error(`no course ${id}`);
  const course = loaded.get(id) ?? (await info.load());
  loaded.set(id, course);
  return course;
}

/** These courses, if all of them have been loaded. */
export const loadedCourses = (ids: string[]): ReadonlyMap<string, Course> | null => (ids.every((id) => loaded.has(id)) ? loaded : null);

/** Loads several courses. `ready` once all are there. */
export function useCourses(ids: string[]): { ready: boolean; failed: boolean } {
  const [failed, setFailed] = useState(false);
  const [, show] = useReducer((n: number) => n + 1, 0);
  const wanted = ids.join();
  useEffect(() => {
    setFailed(false);
    if (loadedCourses(ids)) return;
    let current = true;
    Promise.all(ids.map(load)).then(
      () => current && show(),
      () => current && setFailed(true),
    );
    return () => void (current = false);
  }, [wanted]);
  return { ready: loadedCourses(ids) !== null, failed };
}

export type CourseState = { course: Course | null; failed: boolean };

/** Loads a course the first time it is opened. */
export function useCourse(id: string): CourseState {
  const [state, setState] = useState<{ id: string } & CourseState>({ id, course: null, failed: false });
  useEffect(() => {
    if (loaded.has(id)) return;
    let current = true;
    const show = (course: Course | null) => current && setState({ id, course, failed: course === null });
    load(id).then(show, () => show(null));
    return () => void (current = false);
  }, [id]);
  const known = loaded.get(id);
  if (known) return { course: known, failed: false };
  return state.id === id ? state : { course: null, failed: false };
}
