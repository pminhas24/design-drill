import { useLayoutEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { itemsOf, type Course, type Lesson, type Test } from "../content/courses/types.js";
import type { QuestionBody } from "../content/types.js";
import { answerRun, courseProgress, nextItem, openInRun, REVIEW, REVIEW_SIZE, reviewIds, runOf, startRun } from "../shared/course.js";
import { dayKeyOf, isFinished, isOver, rightIn, type DayKey, type Progress, type Session } from "../shared/daily.js";
import { Blocks, Inline } from "./Blocks.js";
import { useLook } from "./look.js";
import { QuestionCard } from "./QuestionCard.js";
import { Steps } from "./Steps.js";
import { unitStyle } from "./topicColors.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import type { Route } from "./useRoute.js";

type Props = {
  course: Course;
  itemId: string;
  progress: Progress;
  today: DayKey;
  onChange: (edit: (p: Progress) => Progress) => void;
  go: (to: Route) => void;
};

/** One lesson, quiz or test, or the review: its text, then its questions, then the result. */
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

  const unitIndex = course.units.findIndex((u) => [...u.lessons, u.quiz].some((i) => i.id === itemId));
  const color = unitStyle(unitIndex === -1 ? course.units.length : unitIndex);
  const isLesson = course.units.some((u) => u.lessons.some((l) => l.id === itemId));
  const name = isLesson ? "lesson" : "test";

  const back = () => go({ screen: "course", course: course.id });
  const ids = review ? reviewIds(progress, course.id, today).filter((id) => questions.has(id)).slice(0, REVIEW_SIZE) : (item?.questions.map((q) => q.id) ?? []);
  const start = () => {
    onChange((p) => startRun(p, course.id, itemId, ids, dayKeyOf(new Date())));
    setAsking(true);
  };

  const open = run?.open;
  const currentId = open?.id ?? run?.ids.find((id) => !(id in run.results)) ?? run?.again?.[0];
  const current = currentId === undefined ? undefined : questions.get(currentId)!;
  const returned = open?.picked === undefined ? currentId !== undefined && currentId in run!.results : open.retry === true;
  const title = review ? "Review" : (item?.title ?? "");

  if (!review && !item) {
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
    const next = nextItem(course, c, itemId);
    const more = review ? ids.length : 0;
    return (
      <Result run={run} questions={questions} review={review} lesson={isLesson} title={title}>
        {next && !review && (
          <button className="primary" onClick={() => go({ screen: "item", course: course.id, item: next.id })}>
            {`Next: ${next.title}`}
          </button>
        )}
        {more > 0 && (
          <button className="primary" onClick={start}>
            Review again
          </button>
        )}
        <button onClick={back}>Back to {course.title}</button>
        {!isLesson && !review && <button onClick={start}>Take it again</button>}
      </Result>
    );
  }

  const underway = run !== null && !isOver(run);
  const toRetry = run && isFinished(run) ? (run.again?.length ?? 0) : 0;
  const answered = underway ? Object.keys(run.results).length : 0;
  const count = underway ? run.ids.length : ids.length;
  const unit = course.units[unitIndex];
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
          {item?.sources && item.sources.length > 0 && <Sources item={item} />}
        </div>
      </article>
    </Colored>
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

type ResultProps = { run: Session; questions: Map<string, QuestionBody>; review: boolean; lesson: boolean; title: string; children: ReactNode };

function Result({ run, questions, review, lesson, title, children }: ResultProps) {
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
            <span className="lead">{title}: </span>
            <span className="score">{`${rightIn(run)} of ${run.ids.length}`}</span>
          </h2>
          <div className="row">{children}</div>
        </div>
      </div>
      <div className="column body">
        {missed.length > 0 ? (
          <>
            <p>{review ? "Still to learn:" : lesson ? "You missed these at first. They come back in this course's review:" : "These are in this course's review until you get them right:"}</p>
            <ul className="missed">
              {missed.map((id) => (
                <li key={id}>
                  <p><Inline text={questions.get(id)!.prompt} /></p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>All right. These come back for review after a while, so that you keep them.</p>
        )}
      </div>
    </section>
  );
}
