import { useLayoutEffect, useRef, useState } from "react";
import type { CommandBody } from "../content/types.js";
import { checkCommand, readCommand } from "../shared/command.js";
import { AiHelp } from "./AiHelp.js";
import { Inline } from "./Blocks.js";
import { Feedback } from "./Feedback.js";
import type { Props } from "./QuestionCard.js";
import { useKeys } from "./useKeys.js";

/** Signs that take two or three taps on a phone keyboard. */
const SIGNS = ["-", "/", ".", "~", "|", ">", "*", "$", "'", '"'];

/** A command to type. It is compared with the accepted ones in the browser, and never run. */
export function Command({ question, open, onAnswer, onOpen }: Pick<Props, "open" | "onAnswer" | "onOpen"> & { question: CommandBody }) {
  const input = useRef<HTMLInputElement>(null);
  const cursor = useRef<number | null>(null);
  const [problem, setProblem] = useState("");
  const text = open?.text ?? "";
  const checked = open?.picked !== undefined;
  const next = () => onOpen(undefined);

  useKeys((key) => {
    if (checked && key === "Enter") next();
  });
  // After a sign was put in, typing goes on right behind it.
  useLayoutEffect(() => {
    if (cursor.current !== null) input.current?.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  });

  const type = (value: string) => {
    setProblem("");
    onOpen({ id: question.id, text: value });
  };
  const insert = (sign: string) => {
    const at = input.current!;
    const [from, to] = [at.selectionStart ?? text.length, at.selectionEnd ?? text.length];
    cursor.current = from + sign.length;
    type(text.slice(0, from) + sign + text.slice(to));
    at.focus();
  };
  const check = () => {
    const read = readCommand(text);
    if (read.ok) onAnswer(question.id, checkCommand(text, question.accept, question.home).correct, { picked: 0, text });
    else {
      setProblem(read.problem);
      input.current?.focus();
    }
  };

  if (checked) {
    const { correct, hint } = checkCommand(text, question.accept, question.home);
    const shown = question.accept[0]!;
    return (
      <>
        <p className={`typed ${correct ? "right" : "wrong"}`}>
          <span className="sr-only">You typed: </span>
          <code>{text}</code>
        </p>
        <Feedback title={correct ? "Correct" : "Not quite"} explanation={question.explanation} onNext={next} help={<AiHelp question={question} />}>
          {hint && <p><Inline text={hint} /></p>}
          {text.trim() !== shown && <Sample label={correct ? "Another way to write it" : "This works"} text={shown} wrap />}
          {question.output ? <Sample label="Sample output" text={question.output} /> : <div className="sample"><p className="muted">It prints nothing when it works.</p></div>}
        </Feedback>
      </>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        check();
      }}
    >
      <div className="command">
        <span aria-hidden="true">$</span>
        <input
          ref={input}
          aria-label="Your command"
          aria-describedby={problem ? "command-problem" : undefined}
          type="text"
          inputMode="text"
          enterKeyHint="go"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          data-gramm="false"
          value={text}
          onChange={(e) => type(e.target.value)}
        />
      </div>
      <div className="signs" role="group" aria-label="Put in a sign">
        {SIGNS.map((sign) => (
          // Keeps the keyboard of a phone open.
          <button key={sign} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => insert(sign)}>
            {sign}
          </button>
        ))}
      </div>
      <p id="command-problem" className="problem" role="alert">{problem}</p>
      <button className="primary" type="submit">
        Check my command
      </button>
      <p className="muted">Your command is only compared, never run.</p>
    </form>
  );
}

function Sample({ label, text, wrap }: { label: string; text: string; wrap?: boolean }) {
  return (
    <div className={wrap ? "sample wrap" : "sample"}>
      <p className="muted">{label}</p>
      <pre tabIndex={0}>
        <code>{text}</code>
      </pre>
    </div>
  );
}
