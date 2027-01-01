import type { ReactNode } from "react";
import { COURSES } from "../content/courses/catalog.js";
import { QUESTIONS } from "../content/questions.js";
import { continueItem, courseProgress, doneCount, REVIEW, reviewIds } from "../shared/course.js";
import { currentStreak, type DayKey, type Progress } from "../shared/daily.js";
import { BANK, drillPlan, startedCourses } from "../shared/drill.js";
import { reviews } from "../shared/stats.js";
import { CourseCards } from "./CourseCards.js";
import { useLook } from "./look.js";
import { Meter } from "./Meter.js";
import { useCourse } from "./useCourse.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import type { Route } from "./useRoute.js";

/** What Design Drill is, in one sentence. Also on the sign-in screen. */
export const WHAT = "Design Drill teaches tech subjects from zero in short lessons, and keeps them fresh with five questions a day.";

/** Where today's drill stands. `answered` is null while it is still loading. */
export type DrillState = { answered: number | null; total: number; right: number; done: boolean; yesterday: boolean };

type Props = { progress: Progress; today: DayKey; drill: DrillState; onDrill: () => void; go: (to: Route) => void };

export function HomeScreen(props: Props) {
  useLook("home");
  const { progress } = props;
  const [course] = startedCourses(progress);
  if (course) return <Returning {...props} course={course} />;
  const used = Object.keys(progress.attempts).length > 0 || Object.keys(progress.history).length > 0 || (props.drill.answered ?? 0) > 0;
  return used ? <DrillOnly {...props} /> : <Welcome {...props} />;
}

/** Someone who has not done anything yet. */
function Welcome({ progress, today, onDrill, go }: Props) {
  return (
    <section>
      <Panel title="Pick a course to start">
        <p>{WHAT}</p>
      </Panel>
      <div className="column body">
        <CourseCards progress={progress} today={today} go={go} />
        <ul className="rows">
          <Row title="Not sure yet?" text="Try the daily drill: five system design questions, each with a short explanation." action="Try today's drill" onAction={onDrill} />
        </ul>
      </div>
    </section>
  );
}

/** Someone who uses the drill and has not started a course. */
function DrillOnly({ progress, today, drill, onDrill, go }: Props) {
  const { title, text, action } = drillWords(drill);
  return (
    <section>
      <Panel title={title}>
        <p>{text}</p>
        <button className="primary" onClick={onDrill}>
          {action}
        </button>
      </Panel>
      <div className="column body">
        <ul className="rows">
          <Reviews progress={progress} today={today} drill={drill} go={go} />
          <Streak progress={progress} today={today} drill={drill} />
        </ul>
        <h3 className="next-up">Learn a subject from the start</h3>
        <CourseCards progress={progress} today={today} go={go} />
      </div>
    </section>
  );
}

/** Someone who has started a course. The one used last is at the top. */
function Returning({ progress, today, drill, onDrill, go, course: id }: Props & { course: string }) {
  const info = COURSES.find((c) => c.id === id)!;
  const { course } = useCourse(id);
  const c = courseProgress(progress, id);
  const next = course && continueItem(course, c);
  const { title, text, action } = drillWords(drill);
  const open = () => go({ screen: "course", course: id });
  return (
    <section>
      <Panel title={info.title}>
        <Meter done={doneCount(c, info.sizes)} total={info.items} />
        {course && !next ? (
          <>
            <p>You have finished every lesson and test.</p>
            <button className="primary" onClick={open}>
              Open course
            </button>
          </>
        ) : (
          <>
            <button className="primary" aria-describedby="next-item" onClick={() => (next ? go({ screen: "item", course: id, item: next.id }) : open())}>
              Continue
            </button>
            <p id="next-item">{next ? `Next: ${next.title}` : "\u00a0"}</p>
          </>
        )}
      </Panel>
      <div className="column body">
        <ul className="rows">
          <Row title={title} text={text} action={action} strong={!drill.done} onAction={onDrill} />
          <Reviews progress={progress} today={today} drill={drill} go={go} />
          <Streak progress={progress} today={today} drill={drill} />
        </ul>
        <button className="all-courses" onClick={() => go({ screen: "courses" })}>
          All courses
        </button>
      </div>
    </section>
  );
}

function drillWords({ answered, total, right, done, yesterday }: DrillState): { title: string; text: string; action: string } {
  if (answered === null) return { title: "Today's drill", text: "Five questions, a few minutes.", action: "Open the drill" };
  if (done) return { title: "Today's drill is done", text: `${right} of ${total} right. A new one is ready tomorrow.`, action: "See the result" };
  if (yesterday) return { title: "Your last drill isn't finished", text: `You've answered ${answered} of ${total}. Finish it, then start today's.`, action: "Keep going" };
  if (answered > 0) return { title: "Today's drill is under way", text: `You've answered ${answered} of ${total}.`, action: "Keep going" };
  return { title: "Today's drill is ready", text: "Five questions, a few minutes.", action: "Start today's drill" };
}

function Reviews({ progress, today, drill, go }: Pick<Props, "progress" | "today" | "drill" | "go">) {
  const courses = COURSES.map(({ id, title }) => ({ id, title, due: reviewIds(progress, id, today).length })).filter((c) => c.due > 0);
  const bank = drillPlan(progress).subjects.includes(BANK) ? reviews(QUESTIONS, progress, today).due.length : 0;
  if (courses.length === 0 && bank === 0) return <Row title="Nothing to review" text="Questions you miss show up here, and others come back after a while." />;
  return (
    <>
      {courses.map(({ id, title, due }) => (
        <Row key={id} title={`${due} to review`} text={title} action="Review" label={`Review ${title}`} onAction={() => go({ screen: "item", course: id, item: REVIEW })} />
      ))}
      {bank > 0 && (
        <Row
          title={`${bank} to review`}
          text={drill.done ? "System design drill" : "System design drill. They come back in your daily drill."}
          {...(drill.done && { action: "Practice", onAction: () => go({ screen: "practice" }) })}
        />
      )}
    </>
  );
}

function Streak({ progress, today, drill }: Pick<Props, "progress" | "today" | "drill">) {
  const days = currentStreak(progress, today);
  const text = drill.done ? "Safe for today." : days === 0 ? "Finish a drill to start one." : progress.streak.lastDay === today ? "Safe for today." : "Finish today's drill to keep it going.";
  return <Row title={days === 0 ? "No streak yet" : `${days} day streak`} text={text} />;
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  return (
    <div className="panel">
      <div className="column">
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

type RowProps = { title: string; text: string; action?: string; label?: string; strong?: boolean; onAction?: () => void };
function Row({ title, text, action, label, strong, onAction }: RowProps) {
  return (
    <li>
      <div>
        <strong>{title}</strong>
        <p className="muted">{text}</p>
      </div>
      {action && (
        <button className={strong ? "primary" : undefined} aria-label={label} onClick={onAction}>
          {action}
        </button>
      )}
    </li>
  );
}
