import { useState, type ReactNode } from "react";
import { Inline } from "./Blocks.js";
import { Mark } from "./Mark.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { useKeys } from "./useKeys.js";
import type { ChoiceBody, QuestionBody, ShortBody } from "../content/types.js";
import { displayChoices, shownChoices, type Attempt, type OpenQuestion, type Picked } from "../shared/daily.js";

type Props = {
  question: QuestionBody;
  /** The day this set of questions was begun. With `last` it decides the order of the choices. */
  day: string;
  /** The last answer to this question, if it was asked before. */
  last?: Attempt;
  /** Which question this is, in words. */
  where: string;
  /** Saved state of this question, if the person has picked, typed or revealed anything. */
  open?: OpenQuestion;
  onAnswer: (id: string, correct: boolean, pick?: Picked) => void;
  onOpen: (open: OpenQuestion | undefined) => void;
  /** Shown above the question, on its color. */
  children?: ReactNode;
  /** Shown between the question and its answers. */
  aside?: ReactNode;
};

export function QuestionCard({ question, day, last, where, open, onAnswer, onOpen, children, aside }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <section>
      <div className="band">
        <div className="column">
          {children}
          <p className="where">{where}</p>
          <h2 className="prompt" ref={heading} tabIndex={-1}><Inline text={question.prompt} /></h2>
        </div>
      </div>
      <div className="column body">
        {aside}
        {question.kind === "choice" ? (
          <Choice question={question} day={day} last={last} open={open} onAnswer={onAnswer} onOpen={onOpen} />
        ) : (
          <Short question={question} open={open} onAnswer={onAnswer} onOpen={onOpen} />
        )}
      </div>
    </section>
  );
}

function Choice({
  question,
  day,
  last,
  open,
  onAnswer,
  onOpen,
}: Pick<Props, "day" | "last" | "open" | "onAnswer" | "onOpen"> & { question: ChoiceBody }) {
  // Fixed while the question is on screen: answering it changes `last`.
  const [fresh] = useState(() => displayChoices(question, day, last));
  const shown = open?.picked === undefined ? fresh : shownChoices(question, day, open.order);
  const picked = open?.picked === undefined ? null : shown.order.indexOf(open.picked);
  const pick = (i: number) => onAnswer(question.id, i === shown.answer, { picked: shown.order[i]!, order: shown.order, spot: shown.answer });
  const next = () => onOpen(undefined);

  useKeys((key) => {
    if (picked !== null) {
      if (key === "Enter") next();
    } else if (/^[1-9]$/.test(key) && Number(key) <= shown.choices.length) {
      pick(Number(key) - 1);
    }
  });

  return (
    <>
      <ol className="choices">
        {shown.choices.map((c, i) => {
          const state =
            picked === null ? "" : i === shown.answer ? "right" : i === picked ? "wrong" : "dim";
          return (
            <li key={c}>
              <button className={`choice ${state}`} disabled={picked !== null} onClick={() => pick(i)}>
                <span className="tile">{state === "right" || state === "wrong" ? <Mark right={state === "right"} /> : i + 1}</span>
                <span className="text"><Inline text={c} /></span>
                {state === "right" && <span className="verdict">Right answer</span>}
                {state === "wrong" && <span className="verdict">Your pick</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {picked === null && <p className="keys">Keys: 1-{shown.choices.length} to pick, Enter for next</p>}
      {picked !== null && (
        <Feedback
          title={picked === shown.answer ? "Correct" : "Not quite"}
          explanation={question.explanation}
          onNext={next}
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
}: Pick<Props, "open" | "onAnswer" | "onOpen"> & { question: ShortBody }) {
  const text = open?.text ?? "";
  const revealed = open?.revealed ?? false;
  const reveal = () => onOpen({ id: question.id, text, revealed: true });

  useKeys((key) => {
    if (revealed && key === "1") onAnswer(question.id, true);
    if (revealed && key === "2") onAnswer(question.id, false);
  });

  return (
    <>
      <textarea
        className="short"
        aria-label="Your answer"
        rows={5}
        placeholder="Write your answer in a few sentences."
        value={text}
        disabled={revealed}
        onChange={(e) => onOpen({ id: question.id, text: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) reveal();
        }}
      />
      {!revealed ? (
        <>
          <button className="primary" onClick={reveal}>
            Check my answer
          </button>
          <p className="keys">Keys: Ctrl+Enter to check</p>
        </>
      ) : (
        <div className="feedback">
          <RevealHeading />
          <ul>
            {question.keyPoints.map((k) => (
              <li key={k}><Inline text={k} /></li>
            ))}
          </ul>
          <h3>Sample answer</h3>
          <p><Inline text={question.sampleAnswer} /></p>
          <p className="muted"><Inline text={question.explanation} /></p>
          <p>Did your answer cover the main points?</p>
          <div className="row">
            <button className="primary" onClick={() => onAnswer(question.id, true)}>
              Yes, mostly
            </button>
            <button onClick={() => onAnswer(question.id, false)}>No, review it again</button>
          </div>
          <p className="keys">Keys: 1 for yes, 2 for no</p>
        </div>
      )}
    </>
  );
}

function RevealHeading() {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <h3 ref={heading} tabIndex={-1}>
      A strong answer covers
    </h3>
  );
}

function Feedback({ title, explanation, onNext }: { title: string; explanation: string; onNext: () => void }) {
  const button = useFocusOnMount<HTMLButtonElement>();
  return (
    <div className="feedback">
      {/* Focus moves to Next, so its description is what a screen reader reads out. */}
      <div id="feedback-text">
        <h3>{title}</h3>
        <p><Inline text={explanation} /></p>
      </div>
      <button ref={button} className="primary" aria-describedby="feedback-text" onClick={onNext}>
        Next
        <span className="hint" aria-hidden="true">Enter</span>
      </button>
    </div>
  );
}
