import { COURSES } from "../content/courses/catalog.js";
import { courseProgress, doneCount, reviewIds } from "../shared/course.js";
import type { DayKey, Progress } from "../shared/daily.js";
import { useLook } from "./look.js";
import { Meter } from "./Meter.js";
import { unitStyle } from "./topicColors.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import type { Route } from "./useRoute.js";

type Props = { progress: Progress; today: DayKey; go: (to: Route) => void };

export function CoursesScreen({ progress, today, go }: Props) {
  useLook("courses");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  return (
    <section className="column body page">
      <h2 ref={heading} tabIndex={-1}>
        Courses
      </h2>
      <p>Learn a subject from the start, in short lessons with questions. Take them in any order and stop whenever you like.</p>
      <button className="to-glossary" onClick={() => go({ screen: "glossary" })}>
        Look up a term in the glossary
      </button>
      <ul className="cards">
        {COURSES.map((course, i) => {
          const c = courseProgress(progress, course.id);
          const due = reviewIds(progress, course.id, today).length;
          const started = c.last !== null;
          return (
            <li key={course.id} style={unitStyle(i)}>
              <h3>{course.title}</h3>
              <p>{course.summary}</p>
              <p className="muted">{`${course.levels}. ${course.units} ${course.units === 1 ? "unit" : "units"}, ${course.questions} questions.`}</p>
              {started && <Meter done={doneCount(c)} total={course.items} />}
              {due > 0 && <p>{`${due} to review.`}</p>}
              <button className="primary" aria-label={`${started ? "Open" : "Start"} ${course.title}`} onClick={() => go({ screen: "course", course: course.id })}>
                {started ? "Open course" : "Start course"}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
