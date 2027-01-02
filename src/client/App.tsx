import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { COURSES } from "../content/courses/catalog.js";
import { COMPLETED, REVIEW, reviewIds } from "../shared/course.js";
import { mergeProgress } from "../shared/merge.js";
import { drillCourses, drillKey } from "../shared/drill.js";
import { answer, currentStreak, dayKeyOf, setOpen, type DayKey, type OpenQuestion, type Picked, type Progress } from "../shared/daily.js";
import { loadProgress, onProgressChange, saveProgress } from "./storage.js";
import { Inline } from "./Blocks.js";
import { BugButton } from "./BugButton.js";
import { AiContext } from "./AiHelp.js";
import { AccountPanel } from "./AccountPanel.js";
import { useAccount } from "./useAccount.js";
import { useSync } from "./useSync.js";
import { useToday } from "./useToday.js";
import { ProgressScreen } from "./ProgressScreen.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { CoursesScreen } from "./CoursesScreen.js";
import { CourseScreen } from "./CourseScreen.js";
import { GlossaryScreen } from "./GlossaryScreen.js";
import { HomeScreen } from "./HomeScreen.js";
import { ItemScreen } from "./ItemScreen.js";
import { LookContext, useLook, type Look } from "./look.js";
import { Mark } from "./Mark.js";
import { PracticeScreen } from "./PracticeScreen.js";
import { QuestionCard } from "./QuestionCard.js";
import { Steps } from "./Steps.js";
import { drillItem, listed, withDrill, type DrillItem } from "./drillItems.js";
import { SubjectsScreen } from "./SubjectsScreen.js";
import { useCourse, useCourses } from "./useCourse.js";
import { useRoute, type Route } from "./useRoute.js";

export function App() {
  const today = useToday();
  const [progress, setProgress] = useState<Progress>(() => withDrill(loadProgress(), today));
  // Go straight back to a question that was on screen when the page was closed.
  const [started, setStarted] = useState(() => Boolean(progress.session?.open));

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
        setProgress(withDrill(loaded.current, dayKeyOf(new Date())));
      }),
    [],
  );

  // The questions of a course come with the course, so a drill that asks any waits until it has loaded.
  const { ready, failed } = useCourses(drillCourses(progress));
  const session = ready ? progress.session : null;
  const items = useMemo(() => (session?.ids ?? []).map(drillItem).filter((i) => i !== undefined), [session?.ids]);
  const open = items.some((i) => i.question.id === session?.open?.id) ? session?.open : undefined;
  const current = items.find(({ question: { id } }) => (open ? id === open.id : !(id in session!.results)));
  const answered = items.filter((i) => i.question.id in session!.results).length;
  const done = session !== null && !current;
  const streak = currentStreak(progress, today);

  // At midnight, a drill nobody has started gives way to the new day's. One on screen stays until it is finished.
  // One nobody has started also follows what it is drawn from, such as a newly finished lesson.
  const from = drillKey(progress);
  useLayoutEffect(() => {
    if (ready && !done) setProgress((p) => withDrill(p, today, started));
  }, [ready, from, today, started, done]);

  const onAnswer = (id: string, correct: boolean, pick?: Picked) =>
    setProgress((p) => answer(p, id, correct, dayKeyOf(new Date()), pick));
  const onOpen = (next: OpenQuestion | undefined) => setProgress((p) => setOpen(p, next));
  const importProgress = (imported: Progress) => {
    const next = withDrill(mergeProgress(imported, progress), today, started);
    setProgress(next);
    return saveProgress(next);
  };
  const startToday = () => {
    setProgress((p) => withDrill(p, today));
    setStarted(true);
  };

  /** From the home screen straight to the question: that of today's drill, or of one left unfinished. */
  const openDrill = () => {
    if (done && session.day !== today) startToday();
    else if (session && !done) setStarted(true);
    go({ screen: "drill" });
  };

  const account = useAccount();
  const sync = useSync(account.syncs, progress, (next) => setProgress(withDrill(next, dayKeyOf(new Date()), started)));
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
  const drillLook: Look = done ? { screen: "finished" } : !current ? { screen: "courses" } : started ? { screen: "question", style: current.style } : { screen: "start" };
  const subjects = [...new Set(items.map((i) => i.course))];
  const look = drill ? drillLook : route.screen === "progress" ? { screen: route.screen } : reported;
  const tab = route.screen === "home" ? "home" : drill || route.screen === "practice" || route.screen === "subjects" ? "drill" : route.screen === "progress" ? "progress" : "courses";

  // The header stays one element on every screen, so its buttons keep focus. The screen's class colors it.
  return (
    <AiContext value={account.signedIn}>
      <main className={`shell ${look.screen}`} style={look.style}>
        <header className="top">
          <h1>Design Drill</h1>
          <span className="streak">{streak} day streak</span>
          <BugButton screen={look.name ?? look.screen} />
          <nav aria-label="Screens">
            {(["home", "drill", "courses", "progress"] as const).map((screen) => (
              <button key={screen} aria-current={tab === screen ? "page" : undefined} onClick={() => go({ screen })}>
                {screen[0]!.toUpperCase() + screen.slice(1)}
              </button>
            ))}
          </nav>
        </header>

        <LookContext value={setLook}>
          {route.screen === "home" && (
            <HomeScreen
              progress={progress}
              today={today}
              drill={{
                answered: !session ? null : done && session.day !== today ? 0 : answered,
                total: items.length,
                right: items.filter((i) => session!.results[i.question.id]).length,
                done: done && session.day === today,
                yesterday: session !== null && !done && session.day !== today,
              }}
              onDrill={openDrill}
              go={go}
            />
          )}
          {route.screen === "progress" && <ProgressScreen progress={progress} today={today} onImport={importProgress} sync={sync} go={go} />}
          {route.screen === "practice" && <PracticeScreen progress={progress} onChange={setProgress} onLeave={() => go({ screen: "drill" })} />}
          {route.screen === "subjects" && <SubjectsScreen progress={progress} today={today} onChange={setProgress} onDone={() => go({ screen: "drill" })} />}
          {route.screen === "courses" && <CoursesScreen progress={progress} today={today} go={go} />}
          {route.screen === "glossary" && <GlossaryScreen go={go} />}
          {(route.screen === "course" || route.screen === "item") && (
            <CourseArea key={route.course} route={route} progress={progress} today={today} onChange={setProgress} go={go} />
          )}
        </LookContext>

        {drill && !session && <DrillWaiting failed={failed} />}
        {drill && session && !started && !done && (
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
                <p className="tagline">
                  {subjects.every((s) => s === null)
                    ? "Five system design questions a day, each with a short explanation."
                    : `Five questions a day from your courses, each with a short explanation. Today: ${listed(subjects.map((s) => s ?? "the system design drill"))}.`}
                </p>
                {answered > 0 && (
                  <p>
                    {session.day !== today
                      ? `You've answered ${answered} of ${items.length} in yesterday's drill. Finish it, then start today's.`
                      : `You've answered ${answered} of ${items.length} today.`}
                  </p>
                )}
              </div>
              <button className="primary" onClick={() => setStarted(true)}>
                {answered === 0 ? "Start today's drill" : "Keep going"}
              </button>
              <button className="link choose" onClick={() => go({ screen: "subjects" })}>
                Choose subjects
              </button>
            </div>
            <ol className="topics" aria-label="Topics in this drill">
              {items.map(({ question, label, style }, i) => {
                const result = session.results[question.id];
                return (
                  <li key={question.id} style={style}>
                    <span className="tile">{i + 1}</span>
                    <span className="name">{label}</span>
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

        {drill && session && started && current && (
          <QuestionCard
            key={current.question.id}
            question={current.question}
            day={session.day}
            last={progress.attempts[current.question.id]}
            where={`Question ${items.indexOf(current) + 1} of ${items.length}, ${current.label}`}
            open={open}
            onAnswer={onAnswer}
            onOpen={onOpen}
          >
            <Steps steps={items.map((i) => ({ id: i.question.id, label: i.label }))} results={session.results} current={current.question.id} />
          </QuestionCard>
        )}

        {drill && done && <Summary progress={progress} items={items} today={today} onStartToday={startToday} go={go} />}
        <AccountPanel account={account} />
      </main>
    </AiContext>
  );
}

function DrillWaiting({ failed }: { failed: boolean }) {
  return (
    <div className="column body page">
      {failed ? (
        <>
          <p role="alert">Your drill did not load. Check your connection.</p>
          <button onClick={() => location.reload()}>Retry</button>
        </>
      ) : (
        <p role="status">Opening your drill…</p>
      )}
    </div>
  );
}

/** The labs bring a pretend computer with them, which only loads when one is opened. */
const LabScreen = lazy(() => import("./labs/LabScreen.js"));
const CompletedScreen = lazy(() => import("./CompletedScreen.js"));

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
  const lab = route.screen === "item" ? course?.labs?.find((l) => l.id === route.item) : undefined;
  if (course && lab) {
    return (
      <Suspense fallback={<Opening what="lab" />}>
        <LabScreen key={lab.id} course={course} lab={lab} progress={rest.progress} onChange={rest.onChange} go={rest.go} />
      </Suspense>
    );
  }
  if (course && route.screen === "item" && route.item === COMPLETED) {
    return (
      <Suspense fallback={<Opening what="page" />}>
        <CompletedScreen course={course} progress={rest.progress} go={rest.go} />
      </Suspense>
    );
  }
  if (course && route.screen === "item") return <ItemScreen key={route.item} course={course} itemId={route.item} {...rest} />;
  if (course) return <CourseScreen course={course} {...rest} />;
  return <Waiting failed={failed} known={COURSES.some((c) => c.id === route.course)} go={rest.go} />;
}

const Opening = ({ what }: { what: string }) => (
  <p className="column body" role="status">{`Opening the ${what}…`}</p>
);

function Waiting({ failed, known, go }: { failed: boolean; known: boolean; go: (to: Route) => void }) {
  useLook("courses");
  if (!failed) return <Opening what="course" />;
  return (
    <div className="column body page">
      <p role="alert">{known ? "The course did not load. Check your connection." : "There is no such course."}</p>
      {/* A new version may have replaced the course's file, so this loads the whole page again. */}
      <button onClick={() => (known ? location.reload() : go({ screen: "courses" }))}>{known ? "Retry" : "See all courses"}</button>
    </div>
  );
}

type SummaryProps = { progress: Progress; items: DrillItem[]; today: string; onStartToday: () => void; go: (to: Route) => void };

function Summary({ progress, items, today, onStartToday, go }: SummaryProps) {
  const { results, day } = progress.session!;
  const newDay = day !== today;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const right = items.filter((i) => results[i.question.id]).length;
  const missed = items.filter((i) => results[i.question.id] === false);
  const courses = COURSES.map(({ id, title }) => ({ id, title, due: reviewIds(progress, id, today).length })).filter((c) => c.due > 0);
  return (
    <section>
      <div className="panel">
        <div className="column">
          <h2 ref={heading} tabIndex={-1}>
            <span className="lead">{newDay ? "Drill finished" : "Done for today"}: </span>
            <span className="score">{`${right} of ${items.length}`}</span>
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
            <button onClick={() => go({ screen: "subjects" })}>Choose subjects</button>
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
              {missed.map((i) => (
                <li key={i.question.id} style={i.style}>
                  <span className="tile">{items.indexOf(i) + 1}</span>
                  <div>
                    <p className="muted">{i.label}</p>
                    <p><Inline text={i.question.prompt} /></p>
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
