import { useLayoutEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { COURSES } from "../content/courses/catalog.js";
import { itemsOf, type Course, type Lesson, type Related, type Test, type Unit } from "../content/courses/types.js";
import type { QuestionBody } from "../content/types.js";
import {
  answerRun, COMPLETED, courseProgress, finishedAt, isTestedOut, lessonsToTake, needed, nextItem, openInRun, passes, practiceId, practiceIds, REVIEW, REVIEW_SIZE, reviewIds, runOf, startRun,
  testOutId, testOutIds,
} from "../shared/course.js";
import { dayKeyOf, isFinished, isOver, rightIn, type DayKey, type Progress, type Session } from "../shared/daily.js";
import { Blocks, Inline } from "./Blocks.js";
import { useLook } from "./look.js";
import { QuestionCard } from "./QuestionCard.js";
import { Steps } from "./Steps.js";
import { unitStyle } from "./topicColors.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { hrefOf, type Route } from "./useRoute.js";

type Props = {
  course: Course;
  itemId: string;
  progress: Progress;
  today: DayKey;
  onChange: (edit: (p: Progress) => Progress) => void;
  go: (to: Route) => void;
};

/** One lesson, quiz or test, the review, or a unit's "Test out" quiz or practice: its text, then its questions, then the result. */
export function ItemScreen({ course, itemId, progress, today, onChange, go }: Props) {
  const c = courseProgress(progress, course.id);
  const items = useMemo(() => itemsOf(course), [course]);
  const questions = useMemo(() => new Map(items.flatMap((i) => i.questions.map((q) => [q.id, q] as const))), [items]);
  const item = items.find((i) => i.id === itemId);
  const review = itemId === REVIEW;
  const run = runOf(c, itemId, questions);
  // Goes straight back to a question that was on screen when the page was closed.
  const [asking, setAsking] = useState(() => Boolean(run?.open));
  // Counts the questions gone through. A missed one can follow itself, and is then a new question on the screen.
  const [turn, setTurn] = useState(0);

  const unitIndex = course.units.findIndex((u) => [testOutId(u.id), practiceId(u.id), u.quiz.id, ...u.lessons.map((l) => l.id)].includes(itemId));
  const unit = course.units[unitIndex];
  const testOut = unit !== undefined && itemId === testOutId(unit.id);
  const practice = unit !== undefined && itemId === practiceId(unit.id);
  const color = unitStyle(unitIndex === -1 ? course.units.length : unitIndex);
  const isLesson = course.units.some((u) => u.lessons.some((l) => l.id === itemId));
  const name = isLesson ? "lesson" : "test";

  const back = () => go({ screen: "course", course: course.id });
  const pick = (seed: number) =>
    review
      ? reviewIds(progress, course.id, today).filter((id) => questions.has(id)).slice(0, REVIEW_SIZE)
      : testOut
        ? testOutIds(unit, seed)
        : practice
          ? practiceIds(progress, course.id, unit)
          : (item?.questions.map((q) => q.id) ?? []);
  const ids = pick(0);
  const start = () => {
    // Each try at testing out asks other questions.
    onChange((p) => startRun(p, course.id, itemId, pick(Date.now()), dayKeyOf(new Date())));
    setAsking(true);
  };

  const open = run?.open;
  const currentId = open?.id ?? run?.ids.find((id) => !(id in run.results)) ?? run?.again?.[0];
  const current = currentId === undefined ? undefined : questions.get(currentId)!;
  const returned = open?.picked === undefined ? currentId !== undefined && currentId in run!.results : open.retry === true;
  const title = review ? "Review" : testOut ? `Test out: ${unit.title}` : practice ? `Practice: ${unit.title}` : (item?.title ?? "");

  if (!review && !testOut && !practice && !item) {
    return (
      <Plain title="This lesson does not exist" color={color}>
        <button onClick={back}>Back to {course.title}</button>
      </Plain>
    );
  }

  if (asking && run && current) {
    const text = item && "keepText" in item && item.keepText ? item.body : null;
    return (
      <Colored color={color} name={name}>
        <QuestionCard
          key={`${turn}:${current.id}`}
          question={current}
          day={run.day}
          last={progress.attempts[current.id]}
          where={returned ? `${title}, a question you missed` : `${title}, question ${run.ids.indexOf(current.id) + 1} of ${run.ids.length}`}
          open={open}
          onAnswer={(id, correct, pick) => {
            onChange((p) => answerRun(p, course, itemId, id, correct, dayKeyOf(new Date()), pick));
            if (!pick) setTurn(turn + 1);
          }}
          onOpen={(next) => {
            onChange((p) => openInRun(p, course.id, itemId, next));
            if (!next) setTurn(turn + 1);
          }}
          aside={
            text && (
              <details className="again">
                <summary>Read the system again</summary>
                <Blocks blocks={text} />
              </details>
            )
          }
        >
          <Steps steps={run.ids.map((id, i) => ({ id, label: `Question ${i + 1}` }))} results={run.results} current={current.id} />
        </QuestionCard>
      </Colored>
    );
  }

  if (asking && run && isOver(run)) {
    const more = review ? ids.length : 0;
    if (testOut && !passes({ correct: rightIn(run), total: run.ids.length })) {
      const lessons = lessonsToTake(unit, run);
      return (
        <Result run={run} questions={questions} review={false} lesson={false} title={title} note={<NotYet run={run} unit={unit} course={course.id} lessons={lessons} still={isTestedOut(c, unit.id)} go={go} />}>
          <button className="primary" onClick={() => go({ screen: "item", course: course.id, item: lessons[0]!.id })}>
            {`Take: ${lessons[0]!.title}`}
          </button>
          <button onClick={start}>Try again</button>
          <button onClick={back}>Back to {course.title}</button>
        </Result>
      );
    }
    const next = practice ? null : nextItem(course, c, testOut ? unit.quiz.id : itemId);
    return (
      <Result run={run} questions={questions} review={review} lesson={isLesson} title={title} note={testOut && <p>{`You have tested out of ${unit.title}. The unit counts as done, and its questions can come up in your drill.`}</p>}>
        {next && !review && (
          <button className="primary" onClick={() => go({ screen: "item", course: course.id, item: next.id })}>
            {`Next: ${next.title}`}
          </button>
        )}
        {!next && !review && !practice && finishedAt(course, c) !== null && (
          <button className="primary" onClick={() => go({ screen: "item", course: course.id, item: COMPLETED })}>
            You finished the course. See what you learned
          </button>
        )}
        {more > 0 && (
          <button className="primary" onClick={start}>
            Review again
          </button>
        )}
        <button onClick={back}>Back to {course.title}</button>
        {practice && <button onClick={start}>Practice again</button>}
        {!isLesson && !review && !testOut && !practice && <button onClick={start}>Take it again</button>}
      </Result>
    );
  }

  const underway = run !== null && !isOver(run);
  const toRetry = run && isFinished(run) ? (run.again?.length ?? 0) : 0;
  const answered = underway ? Object.keys(run.results).length : 0;
  const count = underway ? run.ids.length : ids.length;
  const place = !unit ? course.title : isLesson ? `${unit.title}, lesson ${unit.lessons.findIndex((l) => l.id === itemId) + 1} of ${unit.lessons.length}` : unit.title;
  const best = c.tests[itemId];

  return (
    <Colored color={color} name={name}>
      <article>
        <div className="band">
          <div className="column">
            <p className="where">{place}</p>
            <ScreenHeading>{title}</ScreenHeading>
          </div>
        </div>
        <div className="column body">
          {review ? (
            <p>{count === 0 ? "Nothing to review now. Questions you miss show up here, and others come back after a while." : "What you missed comes first, then what is due again."}</p>
          ) : testOut ? (
            <>
              <p>{`${ids.length} questions from the ${unit.lessons.length} lessons of this unit. Get ${needed(ids.length)} or more right, and the whole unit counts as done. If not, you see which lessons to take.`}</p>
              {isTestedOut(c, unit.id) && <p>You have tested out of this unit.</p>}
            </>
          ) : practice ? (
            <p>{count === 0 ? "You have not answered any questions of this unit yet. Take one of its lessons first." : "What you missed in this unit comes first. A question counts as learned once you get it right on a later day."}</p>
          ) : (
            <Blocks blocks={item!.body} />
          )}
          {best && <p className="muted">{`Your best result: ${best.correct} of ${best.total}.`}</p>}
          <div className="row">
            {count > 0 && (
              <button className="primary" onClick={underway ? () => setAsking(true) : start}>
                {toRetry > 0 ? `Try ${toRetry === 1 ? "the missed question" : `${toRetry} missed questions`} again` : answered > 0 ? `Keep going: ${answered} of ${count} answered` : count === 1 ? "Answer 1 question" : `Answer ${count} questions`}
              </button>
            )}
            <button onClick={back}>Back to {course.title}</button>
          </div>
          {item && "related" in item && item.related && <RelatedLessons related={item.related} go={go} />}
          {item?.sources && item.sources.length > 0 && <Sources item={item} />}
        </div>
      </article>
    </Colored>
  );
}

type NotYetProps = { run: Session; unit: Unit; course: string; lessons: Lesson[]; still: boolean; go: (to: Route) => void };

/** After a "Test out" quiz that was not passed: what to take instead of the whole unit. */
function NotYet({ run, unit, course, lessons, still, go }: NotYetProps) {
  return (
    <>
      <p>{`Testing out of ${unit.title} takes ${needed(run.ids.length)} of ${run.ids.length}. ${still ? "You did it before, and that still counts. " : ""}${lessons.length === 1 ? "This lesson covers" : "These lessons cover"} what you missed:`}</p>
      <ul className="items take">
        {lessons.map((l) => (
          <li key={l.id}>
            <a
              href={hrefOf({ screen: "item", course, item: l.id })}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                go({ screen: "item", course, item: l.id });
              }}
            >
              <span className="name">{l.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function RelatedLessons({ related, go }: { related: Related[]; go: (to: Route) => void }) {
  return (
    <section className="sources" aria-labelledby="related-heading">
      <h3 id="related-heading">In other courses</h3>
      <ul>
        {related.map(({ course, lesson, title }) => {
          const to: Route = { screen: "item", course, item: lesson };
          return (
            <li key={`${course}/${lesson}`}>
              <a
                href={hrefOf(to)}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  go(to);
                }}
              >
                {title} <span className="muted">{`(${COURSES.find((c) => c.id === course)?.title})`}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Sources({ item }: { item: Lesson | Test }) {
  return (
    <section className="sources" aria-labelledby="sources-heading">
      <h3 id="sources-heading">Sources and further reading</h3>
      <ul>
        {item.sources!.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ScreenHeading({ children }: { children: string }) {
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  return (
    <h2 className="prompt" ref={heading} tabIndex={-1}>
      {children}
    </h2>
  );
}

type ColoredProps = { color: CSSProperties; name: "lesson" | "test"; children: ReactNode };
function Colored({ color, name, children }: ColoredProps) {
  useLook("question", name, color);
  return children;
}

function Plain({ title, color, children }: { title: string; color: CSSProperties; children: ReactNode }) {
  return (
    <Colored color={color} name="lesson">
      <div className="band">
        <div className="column">
          <ScreenHeading>{title}</ScreenHeading>
        </div>
      </div>
      <div className="column body">{children}</div>
    </Colored>
  );
}

type ResultProps = { run: Session; questions: Map<string, QuestionBody>; review: boolean; lesson: boolean; title: string; /** Shown before the missed questions. */ note?: ReactNode; children: ReactNode };

function Result({ run, questions, review, lesson, title, note, children }: ResultProps) {
  useLook("finished", "test");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  // Newer browsers return a promise from scrollTo, which React would take for a cleanup function.
  useLayoutEffect(() => void window.scrollTo(0, 0), []);
  const missed = run.ids.filter((id) => run.results[id] === false);
  return (
    <section>
      <div className="panel">
        <div className="column">
          <h2 ref={heading} tabIndex={-1}>
            <span className="lead">{title.includes(":") ? `${title} ` : `${title}: `}</span>
            <span className="score">{`${rightIn(run)} of ${run.ids.length}`}</span>
          </h2>
          <div className="row">{children}</div>
        </div>
      </div>
      <div className="column body">
        {note}
        {missed.length > 0 ? (
          <>
            <p className="after-note">{review ? "Still to learn:" : lesson ? "You missed these at first. They come back in this course's review:" : "These are in this course's review until you get them right:"}</p>
            <ul className="missed">
              {missed.map((id) => (
                <li key={id}>
                  <p><Inline text={questions.get(id)!.prompt} /></p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="after-note">All right. These come back for review after a while, so that you keep them.</p>
        )}
      </div>
    </section>
  );
}
