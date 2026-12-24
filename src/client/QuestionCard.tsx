import { useMemo } from "react";
import type { Question } from "../content/types.js";
import { displayChoices, type OpenQuestion } from "../shared/daily.js";

type Props = {
  question: Question;
  day: string;
  position: number;
  total: number;
  /** Saved state of this question, if the person has picked, typed or revealed anything. */
  open?: OpenQuestion;
  onAnswer: (id: string, correct: boolean, picked?: number) => void;
  onOpen: (open: OpenQuestion | undefined) => void;
};

export function QuestionCard({ question, day, position, total, open, onAnswer, onOpen }: Props) {
  return (
    <section className="card">
      <p className="muted">{`Question ${position} of ${total} · ${question.topic.replaceAll("-", " ")}`}</p>
      <h2 className="prompt">{question.prompt}</h2>
      {question.kind === "choice" ? (
        <Choice question={question} day={day} open={open} onAnswer={onAnswer} onOpen={onOpen} />
      ) : (
        <Short question={question} open={open} onAnswer={onAnswer} onOpen={onOpen} />
      )}
    </section>
  );
}

function Choice({
  question,
  day,
  open,
  onAnswer,
  onOpen,
}: Pick<Props, "day" | "open" | "onAnswer" | "onOpen"> & { question: Extract<Question, { kind: "choice" }> }) {
  const shown = useMemo(() => displayChoices(question, day), [question, day]);
  const picked = open?.picked === undefined ? null : shown.order.indexOf(open.picked);
  const pick = (i: number) => onAnswer(question.id, i === shown.answer, shown.order[i]);

  return (
    <>
      <ol className="choices">
        {shown.choices.map((c, i) => {
          const state =
            picked === null ? "" : i === shown.answer ? "right" : i === picked ? "wrong" : "dim";
          return (
            <li key={c}>
              <button className={`choice ${state}`} disabled={picked !== null} onClick={() => pick(i)}>
                {c}
              </button>
            </li>
          );
        })}
      </ol>
      {picked !== null && (
        <Feedback
          title={picked === shown.answer ? "Correct" : "Not quite"}
          explanation={question.explanation}
          onNext={() => onOpen(undefined)}
        />
      )}
    </>
  );
}

function Short({
  question,
  open,
  onAnswer,
  onOpen,
}: Pick<Props, "open" | "onAnswer" | "onOpen"> & { question: Extract<Question, { kind: "short" }> }) {
  const text = open?.text ?? "";
  const revealed = open?.revealed ?? false;

  return (
    <>
      <textarea
        className="short"
        rows={5}
        placeholder="Write your answer in a few sentences."
        value={text}
        disabled={revealed}
        onChange={(e) => onOpen({ id: question.id, text: e.target.value })}
      />
      {!revealed ? (
        <button className="primary" onClick={() => onOpen({ id: question.id, text, revealed: true })}>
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
