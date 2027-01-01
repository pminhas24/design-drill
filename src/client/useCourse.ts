import { useEffect, useState } from "react";
import { COURSES } from "../content/courses/catalog.js";
import type { Course } from "../content/courses/types.js";

/** Courses opened since the page loaded. */
const loaded = new Map<string, Course>();

export type CourseState = { course: Course | null; failed: boolean };

/** Loads a course the first time it is opened. */
export function useCourse(id: string): CourseState {
  const [state, setState] = useState<{ id: string } & CourseState>({ id, course: null, failed: false });
  useEffect(() => {
    if (loaded.has(id)) return;
    let current = true;
    const show = (course: Course | null) => current && setState({ id, course, failed: course === null });
    const info = COURSES.find((c) => c.id === id);
    if (!info) return void show(null);
    info.load().then(
      (course) => {
        loaded.set(id, course);
        show(course);
      },
      () => show(null),
    );
    return () => void (current = false);
  }, [id]);
  const known = loaded.get(id);
  if (known) return { course: known, failed: false };
  return state.id === id ? state : { course: null, failed: false };
}
