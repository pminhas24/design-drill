import { useState } from "react";
import type { Question } from "../content/types.js";
import { displayChoices } from "../shared/daily.js";

type Props = {
  question: Question;
  day: string;
  position: number;
  total: number;
  onAnswer: (id: string, correct: boolean) => void;
};

export function QuestionCard({ question, day, position, total, onAnswer }: Props) {
  return (
    <section className="card">
      <p className="muted">{`Question ${position} of ${total} · ${question.topic.replaceAll("-", " ")}`}</p>
      <h2 className="prompt">{question.prompt}</h2>
      {question.kind === "choice" ? (
        <Choice question={question} day={day} onAnswer={onAnswer} />
      ) : (
        <Short question={question} onAnswer={onAnswer} />
      )}
    </section>
  );
}

function Choice({
  question,
  day,
  onAnswer,
}: {
  question: Extract<Question, { kind: "choice" }>;
  day: string;
  onAnswer: Props["onAnswer"];
}) {
  const [shown] = useState(() => displayChoices(question, day));
  const [picked, setPicked] = useState<number | null>(null);
  const correct = picked === shown.answer;

  return (
    <>
      <ol className="choices">
        {shown.choices.map((c, i) => {
          const state =
            picked === null ? "" : i === shown.answer ? "right" : i === picked ? "wrong" : "dim";
          return (
            <li key={c}>
              <button className={`choice ${state}`} disabled={picked !== null} onClick={() => setPicked(i)}>
                {c}
              </button>
            </li>
          );
        })}
      </ol>
      {picked !== null && (
        <Feedback
          title={correct ? "Correct" : "Not quite"}
          explanation={question.explanation}
          onNext={() => onAnswer(question.id, correct)}
        />
      )}
    </>
  );
}

function Short({
  question,
  onAnswer,
}: {
  question: Extract<Question, { kind: "short" }>;
  onAnswer: Props["onAnswer"];
}) {
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState(false);

  return (
    <>
      <textarea
        className="short"
        rows={5}
        placeholder="Write your answer in a few sentences."
        value={text}
        disabled={revealed}
        onChange={(e) => setText(e.target.value)}
      />
      {!revealed ? (
        <button className="primary" onClick={() => setRevealed(true)}>
          Check my answer
        </button>
      ) : (
        <div className="feedback">
          <h3>A strong answer covers</h3>
          <ul>
            {question.keyPoints.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
          <h3>Sample answer</h3>
          <p>{question.sampleAnswer}</p>
          <p className="muted">{question.explanation}</p>
          <p>Did your answer cover the main points?</p>
          <div className="row">
            <button className="primary" onClick={() => onAnswer(question.id, true)}>
              Yes, mostly
            </button>
            <button onClick={() => onAnswer(question.id, false)}>No, review it again</button>
          </div>
        </div>
      )}
    </>
  );
}

function Feedback({ title, explanation, onNext }: { title: string; explanation: string; onNext: () => void }) {
  return (
    <div className="feedback">
      <h3>{title}</h3>
      <p>{explanation}</p>
      <button className="primary" onClick={onNext}>
        Next
      </button>
    </div>
  );
}
