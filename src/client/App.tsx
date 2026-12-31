import { useEffect, useMemo, useRef, useState } from "react";
import { QUESTIONS } from "../content/questions.js";
import { topicLabel, type Question } from "../content/types.js";
import { answer, currentStreak, dayKeyOf, sessionFor, setOpen, type OpenQuestion, type Progress } from "../shared/daily.js";
import { loadProgress, onProgressChange, saveProgress } from "./storage.js";
import { BugButton } from "./BugButton.js";
import { AccountPanel } from "./AccountPanel.js";
import { useAccount } from "./useAccount.js";
import { useToday } from "./useToday.js";
import { ProgressScreen } from "./ProgressScreen.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { Mark } from "./Mark.js";
import { QuestionCard } from "./QuestionCard.js";
import { topicStyle } from "./topicColors.js";

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function App() {
  const today = useToday();
  const [progress, setProgress] = useState<Progress>(() => sessionFor(loadProgress(), QUESTIONS, today));
  // Go straight back to a question that was on screen when the page was closed.
  const [started, setStarted] = useState(() => Boolean(progress.session!.open));

  // Progress just read from storage is not written back, so two open tabs cannot undo each other.
  const loaded = useRef<Progress | null>(null);
  const [view, setView] = useState<"drill" | "progress">("drill");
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

  const onAnswer = (id: string, correct: boolean, picked?: number) =>
    setProgress((p) => answer(p, id, correct, dayKeyOf(new Date()), picked));
  const onOpen = (next: OpenQuestion | undefined) => setProgress((p) => setOpen(p, next));
  const importProgress = (imported: Progress) => {
    const next = sessionFor(imported, QUESTIONS, today);
    setProgress(next);
    setStarted(Boolean(next.session!.open));
    return saveProgress(next);
  };
  const startToday = () => {
    setProgress((p) => sessionFor(p, QUESTIONS, today));
    setStarted(true);
  };

  const account = useAccount();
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

  // The header stays one element on every screen, so its button keeps focus. The screen's class colors it.
  const screen = view === "progress" ? "progress" : done ? "finished" : started ? "question" : "start";
  return (
    <main className={`shell ${screen}`} style={screen === "question" ? topicStyle(current!.topic) : undefined}>
      <header className="top">
        <h1>Design Drill</h1>
        <span className="streak">{streak} day streak</span>
        <BugButton screen={screen} />
        <button className="nav" onClick={() => setView(view === "drill" ? "progress" : "drill")}>
          {view === "drill" ? "Progress" : "Back to drill"}
        </button>
      </header>

      {view === "progress" && <ProgressScreen progress={progress} today={today} onImport={importProgress} />}

      {view === "drill" && !started && !done && (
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

      {view === "drill" && started && current && (
        <QuestionCard
          key={current.id}
          question={current}
          day={session.day}
          position={questions.indexOf(current) + 1}
          total={questions.length}
          open={open}
          onAnswer={onAnswer}
          onOpen={onOpen}
        >
          <Steps questions={questions} results={session.results} current={current} />
        </QuestionCard>
      )}

      {view === "drill" && done && <Summary progress={progress} questions={questions} today={today} onStartToday={startToday} />}
      <AccountPanel account={account} />
    </main>
  );
}

type StepsProps = { questions: Question[]; results: Record<string, boolean>; current: Question };

/** One bar per question. The question on screen counts as current until the person moves on. */
function Steps({ questions, results, current }: StepsProps) {
  return (
    <ol className="steps" aria-label="Progress in this drill">
      {questions.map((q) => {
        const [state, label] =
          q === current
            ? ["current", "current"]
            : results[q.id] === undefined
              ? ["ahead", "to come"]
              : results[q.id]
                ? ["right", "right"]
                : ["wrong", "missed"];
        return (
          <li key={q.id} className={state}>
            <span className="sr-only">{`${topicLabel(q.topic)}, ${label}`}</span>
          </li>
        );
      })}
    </ol>
  );
}

type SummaryProps = { progress: Progress; questions: Question[]; today: string; onStartToday: () => void };

function Summary({ progress, questions, today, onStartToday }: SummaryProps) {
  const { results, day } = progress.session!;
  const newDay = day !== today;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const right = questions.filter((q) => results[q.id]).length;
  const missed = questions.filter((q) => results[q.id] === false);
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
          {newDay && (
            <button className="primary" onClick={onStartToday}>
              Start today's drill
            </button>
          )}
        </div>
      </div>
      <div className="column body">
        {missed.length > 0 ? (
          <>
            <p>{newDay ? "These come back for review:" : "These come back for review tomorrow:"}</p>
            <ul className="missed">
              {missed.map((q) => (
                <li key={q.id} style={topicStyle(q.topic)}>
                  <span className="tile">{questions.indexOf(q) + 1}</span>
                  <div>
                    <p className="muted">{topicLabel(q.topic)}</p>
                    <p>{q.prompt}</p>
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
