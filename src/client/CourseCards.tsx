import { COURSES } from "../content/courses/catalog.js";
import { courseProgress, doneCount, isStarted, reviewIds } from "../shared/course.js";
import type { DayKey, Progress } from "../shared/daily.js";
import { Meter } from "./Meter.js";
import { unitStyle } from "./topicColors.js";
import type { Route } from "./useRoute.js";

/** All courses, each with a button that opens it. */
export function CourseCards({ progress, today, go }: { progress: Progress; today: DayKey; go: (to: Route) => void }) {
  return (
    <ul className="cards">
      {COURSES.map((course, i) => {
        const c = courseProgress(progress, course.id);
        const due = reviewIds(progress, course.id, today).length;
        const started = isStarted(c);
        return (
          <li key={course.id} style={unitStyle(i)}>
            <h3>{course.title}</h3>
            <p>{course.summary}</p>
            <p className="muted">{`${course.levels}. ${course.units} ${course.units === 1 ? "unit" : "units"}, ${course.questions} questions${course.labs > 0 ? `, ${course.labs} labs` : ""}.`}</p>
            {started && <Meter done={doneCount(c, course.sizes)} total={course.items} />}
            {due > 0 && <p>{`${due} to review.`}</p>}
            <button className="primary" aria-label={`${started ? "Open" : "Start"} ${course.title}`} onClick={() => go({ screen: "course", course: course.id })}>
              {started ? "Open course" : "Start course"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
