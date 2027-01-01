import type { ReactNode } from "react";
import { Inline } from "./Blocks.js";
import { useFocusOnMount } from "./useFocusOnMount.js";

type Props = { title: string; explanation: string; onNext: () => void; children?: ReactNode; /** Shown after the way on. */ help?: ReactNode };

/** Whether an answer was right, why, and the way on. */
export function Feedback({ title, explanation, onNext, children, help }: Props) {
  const button = useFocusOnMount<HTMLButtonElement>();
  return (
    <div className="feedback">
      {/* Focus moves to Next, so its description is what a screen reader reads out. */}
      <div id="feedback-text">
        <h3>{title}</h3>
        {children}
        <p><Inline text={explanation} /></p>
      </div>
      <button ref={button} className="primary" aria-describedby="feedback-text" onClick={onNext}>
        Next
        <span className="hint" aria-hidden="true">Enter</span>
      </button>
      {help}
    </div>
  );
}
