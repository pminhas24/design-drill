import type { ReactNode } from "react";
import type { Course, Lesson, Test, Unit } from "../content/courses/types.js";
import { itemsOf } from "../content/courses/types.js";
import { COMPLETED, continueItem, courseProgress, finishedAt, isDone, isTestedOut, needed, REVIEW, REVIEW_SIZE, reviewIds, testOutId, testOutIds } from "../shared/course.js";
import type { Lab } from "../labs/types.js";
import { isLabDone, isLabStarted } from "../shared/labs.js";
import type { CourseProgress, DayKey, Progress } from "../shared/daily.js";
import { useLook } from "./look.js";
import { Mark } from "./Mark.js";
import { Meter } from "./Meter.js";
import { unitStyle } from "./topicColors.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { hrefOf, type Route } from "./useRoute.js";

type Props = { course: Course; progress: Progress; today: DayKey; go: (to: Route) => void };

/** A course's contents. Everything is open from the start. */
export function CourseScreen({ course, progress, today, go }: Props) {
  useLook("course");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  const c = courseProgress(progress, course.id);
  const items = itemsOf(course);
  const next = continueItem(course, c);
  const due = reviewIds(progress, course.id, today).length;
  // Opens the unit the person is in, and after Back the one they came from.
  const openUnit = course.units.find((u) => unitItems(u).some((i) => i.id === (next?.id ?? c.last)))?.id;
  const lastUnit = course.units.find((u) => unitItems(u).some((i) => i.id === c.last))?.id;
  const open = (item: string) => go({ screen: "item", course: course.id, item });

  return (
    <section>
      <div className="panel">
        <div className="column">
          <h2 ref={heading} tabIndex={-1}>
            {course.title}
          </h2>
          <Meter done={items.filter((i) => isDone(c, i.id)).length} total={items.length} />
          {next ? (
            <button className="primary" aria-describedby="next-item" onClick={() => open(next.id)}>
              {c.last === null ? "Start" : "Continue"}
            </button>
          ) : (
            <p>You have finished every lesson and test. Come back to keep it fresh.</p>
          )}
          {next && <p id="next-item">{`${c.last === null ? "First" : "Next"}: ${next.title}`}</p>}
          {finishedAt(course, c) !== null && (
            <button className={next ? undefined : "primary"} onClick={() => open(COMPLETED)}>
              See your certificate
            </button>
          )}
        </div>
      </div>
      <div className="column body">
        {due > 0 && (
          <div className="confirm review">
            <p>{`${due} ${due === 1 ? "question" : "questions"} to review: what you missed, and what is due again.`}</p>
            <button onClick={() => open(REVIEW)}>{due > REVIEW_SIZE ? `Review ${REVIEW_SIZE} of them` : "Review now"}</button>
          </div>
        )}
        {course.units.map((unit, i) => (
          <details key={unit.id} className="unit" open={unit.id === openUnit || unit.id === lastUnit} style={unitStyle(i)}>
            <summary>
              <span className="tile">{i + 1}</span>
              <span className="name">
                <strong>{unit.title}</strong>
                <span className="muted">{`${unit.level}, ${isTestedOut(c, unit.id) ? "tested out" : `${unitItems(unit).filter((x) => isDone(c, x.id)).length} of ${unitItems(unit).length} done`}`}</span>
              </span>
            </summary>
            <p>{unit.summary}</p>
            <Items items={unitItems(unit)} course={course.id} c={c} onOpen={open} />
            {!unitItems(unit).every((x) => isDone(c, x.id)) && <TestOut unit={unit} c={c} onOpen={open} />}
          </details>
        ))}
        {course.labs && course.labs.length > 0 && (
          <div className="finals">
            <h3>Labs</h3>
            <p className="muted">Real tasks to try out what you learned. They are optional, and do not change your scores.</p>
            <Labs labs={course.labs} course={course} c={c} onOpen={open} />
          </div>
        )}
        {course.finals.length > 0 && (
          <div className="finals">
            <h3>At the end</h3>
            <Items items={course.finals} course={course.id} c={c} onOpen={open} />
          </div>
        )}
      </div>
    </section>
  );
}

function Labs({ labs, course, c, onOpen }: { labs: Lab[]; course: Course; c: CourseProgress; onOpen: (item: string) => void }) {
  return (
    <ul className="items">
      {labs.map((lab) => (
        <li key={lab.id}>
          <ItemLink course={course.id} item={lab.id} onOpen={onOpen}>
            <span className="name">
              {lab.title}
              <span className="muted">{course.units.find((u) => u.id === lab.unit)!.title}</span>
            </span>
            {isLabDone(c, lab.id) ? <Done /> : isLabStarted(c, lab.id) ? <span className="result muted">Started</span> : null}
          </ItemLink>
        </li>
      ))}
    </ul>
  );
}

const Done = () => (
  <span className="result right">
    <Mark right />
    Done
  </span>
);

function ItemLink({ course, item, onOpen, children }: { course: string; item: string; onOpen: (item: string) => void; children: ReactNode }) {
  return (
    <a
      href={hrefOf({ screen: "item", course, item })}
      onClick={(e) => {
        // Ctrl, Cmd and Shift still open it in a new tab or window.
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen(item);
      }}
    >
      {children}
    </a>
  );
}

/** Offers to skip a unit by showing that one knows it. */
function TestOut({ unit, c, onOpen }: { unit: Unit; c: CourseProgress; onOpen: (item: string) => void }) {
  const total = testOutIds(unit, 0).length;
  const best = c.tests[testOutId(unit.id)];
  return (
    <div className="confirm review test-out">
      <p>{`Know this already? Get ${needed(total)} of ${total} questions right, and the unit counts as done.${best ? ` Your best so far: ${best.correct} of ${best.total}.` : ""}`}</p>
      <button aria-label={`Test out of ${unit.title}`} onClick={() => onOpen(testOutId(unit.id))}>
        Test out
      </button>
    </div>
  );
}

const unitItems = (unit: Unit): (Lesson | Test)[] => [...unit.lessons, unit.quiz];

type ItemsProps = { items: (Lesson | Test)[]; course: string; c: CourseProgress; onOpen: (item: string) => void };

function Items({ items, course, c, onOpen }: ItemsProps) {
  return (
    <ul className="items">
      {items.map((item) => {
        const test = c.tests[item.id];
        return (
          <li key={item.id}>
            <ItemLink course={course} item={item.id} onOpen={onOpen}>
              <span className="name">{item.title}</span>
              {test ? (
                <span className="result">{`Best ${test.correct} of ${test.total}`}</span>
              ) : isDone(c, item.id) && !(item.id in c.lessons) ? (
                <span className="result muted">Tested out</span>
              ) : isDone(c, item.id) ? (
                <Done />
              ) : c.runs[item.id] ? (
                <span className="result muted">Started</span>
              ) : null}
            </ItemLink>
          </li>
        );
      })}
    </ul>
  );
}
