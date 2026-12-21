import { useEffect, useMemo, useState } from "react";
import { QUESTIONS } from "../content/questions.js";
import type { Question } from "../content/types.js";
import { answer, currentStreak, dayKeyOf, sessionFor, type Progress } from "../shared/daily.js";
import { loadProgress, saveProgress } from "./storage.js";
import { QuestionCard } from "./QuestionCard.js";

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function App() {
  const today = dayKeyOf(new Date());
  const [progress, setProgress] = useState<Progress>(() => sessionFor(loadProgress(), QUESTIONS, today));
  const [started, setStarted] = useState(false);

  useEffect(() => saveProgress(progress), [progress]);

  const session = progress.session!;
  const questions = useMemo(
    () => session.ids.map((id) => byId.get(id)).filter((q): q is Question => Boolean(q)),
    [session.ids],
  );
  const answered = Object.keys(session.results).length;
  const done = answered >= questions.length;
  const current = questions.find((q) => !(q.id in session.results));
  const streak = currentStreak(progress, today);

  const onAnswer = (id: string, correct: boolean) =>
    setProgress((p) => answer(p, id, correct, today));

  return (
    <main className="shell">
      <header className="top">
        <h1>Design Drill</h1>
        <span className="streak" aria-label={`Streak: ${streak} days`}>
          {streak} day streak
        </span>
      </header>

      {!started && !done && (
        <section className="card">
          <p className="tagline">Five system design questions a day, each with a short explanation.</p>
          <p className="muted">
            {answered === 0 ? "Today's drill is ready." : `You've answered ${answered} of ${questions.length} today.`}
          </p>
          <button className="primary" onClick={() => setStarted(true)}>
            {answered === 0 ? "Start today's drill" : "Keep going"}
          </button>
        </section>
      )}

      {started && current && (
        <QuestionCard
          key={current.id}
          question={current}
          day={today}
          position={answered + 1}
          total={questions.length}
          onAnswer={onAnswer}
        />
      )}

      {done && <Summary progress={progress} questions={questions} today={today} />}
    </main>
  );
}

function Summary({ progress, questions, today }: { progress: Progress; questions: Question[]; today: string }) {
  const results = progress.session!.results;
  const right = questions.filter((q) => results[q.id]).length;
  const missed = questions.filter((q) => results[q.id] === false);
  return (
    <section className="card">
      <h2>
        Done for today: {right} of {questions.length}
      </h2>
      {missed.length > 0 ? (
        <>
          <p>These come back for review tomorrow:</p>
          <ul>
            {missed.map((q) => (
              <li key={q.id}>{q.prompt}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>Clean sweep. The questions you got right come back later, spaced further apart.</p>
      )}
      <p className="muted">Streak: {currentStreak(progress, today)} days. A new drill is ready tomorrow.</p>
    </section>
  );
}
