import type { DayKey, Progress } from "../shared/daily.js";
import { CourseCards } from "./CourseCards.js";
import { useLook } from "./look.js";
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
      <CourseCards progress={progress} today={today} go={go} />
    </section>
  );
}
