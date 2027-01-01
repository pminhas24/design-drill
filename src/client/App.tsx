import { useEffect, useMemo, useRef, useState } from "react";
import { COURSES } from "../content/courses/catalog.js";
import { QUESTIONS } from "../content/questions.js";
import { topicLabel, type Question } from "../content/types.js";
import { REVIEW, reviewIds } from "../shared/course.js";
import { mergeProgress } from "../shared/merge.js";
import { answer, currentStreak, dayKeyOf, sessionFor, setOpen, type DayKey, type OpenQuestion, type Picked, type Progress } from "../shared/daily.js";
import { loadProgress, onProgressChange, saveProgress } from "./storage.js";
import { Inline } from "./Blocks.js";
import { BugButton } from "./BugButton.js";
import { AccountPanel } from "./AccountPanel.js";
import { useAccount } from "./useAccount.js";
import { useSync } from "./useSync.js";
import { useToday } from "./useToday.js";
import { ProgressScreen } from "./ProgressScreen.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { CoursesScreen } from "./CoursesScreen.js";
import { CourseScreen } from "./CourseScreen.js";
import { GlossaryScreen } from "./GlossaryScreen.js";
import { ItemScreen } from "./ItemScreen.js";
import { LookContext, useLook, type Look } from "./look.js";
import { Mark } from "./Mark.js";
import { PracticeScreen } from "./PracticeScreen.js";
import { QuestionCard } from "./QuestionCard.js";
import { Steps } from "./Steps.js";
import { topicStyle } from "./topicColors.js";
import { useCourse } from "./useCourse.js";
import { useRoute, type Route } from "./useRoute.js";

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function App() {
  const today = useToday();
  const [progress, setProgress] = useState<Progress>(() => sessionFor(loadProgress(), QUESTIONS, today));
  // Go straight back to a question that was on screen when the page was closed.
  const [started, setStarted] = useState(() => Boolean(progress.session!.open));

  // Progress just read from storage is not written back, so two open tabs cannot undo each other.
  const loaded = useRef<Progress | null>(null);
  const [address, go] = useRoute();
  // What the practice and course screens report about themselves.
  const [reported, setLook] = useState<Look>({ screen: "courses" });
  useEffect(() => {
    if (progress !== loaded.current) saveProgress(progress);
  }, [progress]);
  useEffect(
    () =>
      onProgressChange(() => {
        loaded.current = loadProgress();
        setProgress(sessionFor(loaded.current, QUESTIONS, dayKeyOf(new Date())));
      }),
    [],
  );

  const session = progress.session!;
  const questions = useMemo(
    () => session.ids.map((id) => byId.get(id)).filter((q): q is Question => Boolean(q)),
    [session.ids],
  );
  const open = questions.some((q) => q.id === session.open?.id) ? session.open : undefined;
  const current = questions.find((q) => (open ? q.id === open.id : !(q.id in session.results)));
  const answered = questions.filter((q) => q.id in session.results).length;
  const done = !current;
  const streak = currentStreak(progress, today);

  // At midnight, a drill nobody has started gives way to the new day's. One on screen stays until it is finished.
  useEffect(() => {
    if (!started && !done) setProgress((p) => sessionFor(p, QUESTIONS, today));
  }, [today, started, done]);

  const onAnswer = (id: string, correct: boolean, pick?: Picked) =>
    setProgress((p) => answer(p, id, correct, dayKeyOf(new Date()), pick));
  const onOpen = (next: OpenQuestion | undefined) => setProgress((p) => setOpen(p, next));
  const importProgress = (imported: Progress) => {
    const next = sessionFor(mergeProgress(imported, progress), QUESTIONS, today);
    setProgress(next);
    return saveProgress(next);
  };
  const startToday = () => {
    setProgress((p) => sessionFor(p, QUESTIONS, today));
    setStarted(true);
  };

  const account = useAccount();
  const sync = useSync(account.syncs, progress, (next) => setProgress(sessionFor(next, QUESTIONS, dayKeyOf(new Date()))));
  if (account.locked) {
    return (
      <main className="shell locked">
        <header className="top">
          <h1>Design Drill</h1>
          <BugButton screen="sign-in" />
        </header>
        <AccountPanel account={account} />
      </main>
    );
  }

  // Extra practice opens once the daily drill is done.
  const route: Route = address.screen === "practice" && !done ? { screen: "drill" } : address;
  const drill = route.screen === "drill";
  const drillLook: Look = done ? { screen: "finished" } : started ? { screen: "question", style: topicStyle(current!.topic) } : { screen: "start" };
  const look = drill ? drillLook : route.screen === "progress" ? { screen: route.screen } : reported;
  const tab = drill || route.screen === "practice" ? "drill" : route.screen === "progress" ? "progress" : "courses";

  // The header stays one element on every screen, so its buttons keep focus. The screen's class colors it.
  return (
    <main className={`shell ${look.screen}`} style={look.style}>
      <header className="top">
        <h1>Design Drill</h1>
        <span className="streak">{streak} day streak</span>
        <BugButton screen={look.name ?? look.screen} />
        <nav aria-label="Screens">
          {(["drill", "courses", "progress"] as const).map((screen) => (
            <button key={screen} aria-current={tab === screen ? "page" : undefined} onClick={() => go({ screen })}>
              {screen[0]!.toUpperCase() + screen.slice(1)}
            </button>
          ))}
        </nav>
      </header>

      <LookContext value={setLook}>
        {route.screen === "progress" && <ProgressScreen progress={progress} today={today} onImport={importProgress} sync={sync} />}
        {route.screen === "practice" && <PracticeScreen progress={progress} onChange={setProgress} onLeave={() => go({ screen: "drill" })} />}
        {route.screen === "courses" && <CoursesScreen progress={progress} today={today} go={go} />}
        {route.screen === "glossary" && <GlossaryScreen go={go} />}
        {(route.screen === "course" || route.screen === "item") && (
          <CourseArea key={route.course} route={route} progress={progress} today={today} onChange={setProgress} go={go} />
        )}
      </LookContext>

      {drill && !started && !done && (
        <section className="intro">
          <div className="panel">
            <div className="pitch">
              <h2>
                {session.day !== today
                  ? "Your last drill isn't finished"
                  : answered === 0
                    ? "Today's drill is ready"
                    : "Today's drill is under way"}
              </h2>
              <p className="tagline">Five system design questions a day, each with a short explanation.</p>
              {answered > 0 && (
                <p>
                  {session.day !== today
                    ? `You've answered ${answered} of ${questions.length} in yesterday's drill. Finish it, then start today's.`
                    : `You've answered ${answered} of ${questions.length} today.`}
                </p>
              )}
            </div>
            <button className="primary" onClick={() => setStarted(true)}>
              {answered === 0 ? "Start today's drill" : "Keep going"}
            </button>
          </div>
          <ol className="topics" aria-label="Topics in this drill">
            {questions.map((q, i) => {
              const result = session.results[q.id];
              return (
                <li key={q.id} style={topicStyle(q.topic)}>
                  <span className="tile">{i + 1}</span>
                  <span className="name">{topicLabel(q.topic)}</span>
                  {result !== undefined && (
                    <span className={`result ${result ? "right" : "wrong"}`}>
                      <Mark right={result} />
                      {result ? "Right" : "Missed"}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {drill && started && current && (
        <QuestionCard
          key={current.id}
          question={current}
          day={session.day}
          last={progress.attempts[current.id]}
          where={`Question ${questions.indexOf(current) + 1} of ${questions.length}, ${topicLabel(current.topic)}`}
          open={open}
          onAnswer={onAnswer}
          onOpen={onOpen}
        >
          <Steps steps={questions.map((q) => ({ id: q.id, label: topicLabel(q.topic) }))} results={session.results} current={current.id} />
        </QuestionCard>
      )}

      {drill && done && <Summary progress={progress} questions={questions} today={today} onStartToday={startToday} go={go} />}
      <AccountPanel account={account} />
    </main>
  );
}

type CourseAreaProps = {
  route: Extract<Route, { screen: "course" | "item" }>;
  progress: Progress;
  today: DayKey;
  onChange: (edit: (p: Progress) => Progress) => void;
  go: (to: Route) => void;
};

/** Loads the course in the address, then shows its contents or one of its lessons. */
function CourseArea({ route, ...rest }: CourseAreaProps) {
  const { course, failed } = useCourse(route.course);
  if (course && route.screen === "item") return <ItemScreen key={route.item} course={course} itemId={route.item} {...rest} />;
  if (course) return <CourseScreen course={course} {...rest} />;
  return <Waiting failed={failed} known={COURSES.some((c) => c.id === route.course)} go={rest.go} />;
}

function Waiting({ failed, known, go }: { failed: boolean; known: boolean; go: (to: Route) => void }) {
  useLook("courses");
  if (!failed) {
    return (
      <p className="column body" role="status">
        Opening the course…
      </p>
    );
  }
  return (
    <div className="column body page">
      <p role="alert">{known ? "The course did not load. Check your connection." : "There is no such course."}</p>
      {/* A new version may have replaced the course's file, so this loads the whole page again. */}
      <button onClick={() => (known ? location.reload() : go({ screen: "courses" }))}>{known ? "Retry" : "See all courses"}</button>
    </div>
  );
}

type SummaryProps = { progress: Progress; questions: Question[]; today: string; onStartToday: () => void; go: (to: Route) => void };

function Summary({ progress, questions, today, onStartToday, go }: SummaryProps) {
  const { results, day } = progress.session!;
  const newDay = day !== today;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const right = questions.filter((q) => results[q.id]).length;
  const missed = questions.filter((q) => results[q.id] === false);
  const courses = COURSES.map(({ id, title }) => ({ id, title, due: reviewIds(progress, id, today).length })).filter((c) => c.due > 0);
  return (
    <section>
      <div className="panel">
        <div className="column">
          <h2 ref={heading} tabIndex={-1}>
            <span className="lead">{newDay ? "Drill finished" : "Done for today"}: </span>
            <span className="score">{`${right} of ${questions.length}`}</span>
          </h2>
          <p>
            Streak: {currentStreak(progress, today)} days. {newDay ? "A new drill is ready." : "A new drill is ready tomorrow."}
          </p>
          <div className="row">
            {newDay && (
              <button className="primary" onClick={onStartToday}>
                Start today's drill
              </button>
            )}
            <button className={newDay ? undefined : "primary"} onClick={() => go({ screen: "practice" })}>
              Keep practicing
            </button>
          </div>
        </div>
      </div>
      <div className="column body">
        {courses.map(({ id, title, due }) => (
          <div key={id} className="confirm review">
            <p>{`${title}: ${due} ${due === 1 ? "question" : "questions"} to review.`}</p>
            <button onClick={() => go({ screen: "item", course: id, item: REVIEW })}>Review now</button>
          </div>
        ))}
        {missed.length > 0 ? (
          <>
            <p>{newDay ? "These come back for review:" : "These come back for review tomorrow:"}</p>
            <ul className="missed">
              {missed.map((q) => (
                <li key={q.id} style={topicStyle(q.topic)}>
                  <span className="tile">{questions.indexOf(q) + 1}</span>
                  <div>
                    <p className="muted">{topicLabel(q.topic)}</p>
                    <p><Inline text={q.prompt} /></p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>Clean sweep. The questions you got right come back later, spaced further apart.</p>
        )}
      </div>
    </section>
  );
}
