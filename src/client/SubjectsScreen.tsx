import { useState } from "react";
import { BANK, drillPlan, SUBJECTS } from "../shared/drill.js";
import { isFinished, type DayKey, type Progress } from "../shared/daily.js";
import { subjectTitle } from "./drillItems.js";
import { useLook } from "./look.js";
import { useFocusOnMount } from "./useFocusOnMount.js";

type Props = { progress: Progress; today: DayKey; onChange: (edit: (p: Progress) => Progress) => void; onDone: () => void };

/** What the daily drill asks about. Each change is saved at once. */
export function SubjectsScreen({ progress, today, onChange, onDone }: Props) {
  useLook("subjects");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  const plan = drillPlan(progress);
  const [choosing, setChoosing] = useState(plan.chosen);
  const save = (subjects: string[] | null) => onChange((p) => ({ ...p, drill: { subjects, at: Date.now() } }));
  const session = progress.session;
  const begun = session?.day === today && Object.keys(session.results).length > 0;

  return (
    <section className="column body page">
      <h2 ref={heading} tabIndex={-1}>
        Subjects in your drill
      </h2>
      <p>The drill asks about lessons you have finished. What you missed comes first, then what is due for review, then a mix.</p>
      <fieldset className="subject-list">
        <legend className="sr-only">Who chooses the subjects</legend>
        <label className="check">
          <input
            type="radio"
            name="mode"
            checked={!choosing}
            onChange={() => {
              setChoosing(false);
              save(null);
            }}
          />
          <span>
            <strong>Choose for me</strong>
            <span className="muted">The courses you have started, and system design drill questions that are due again. Until you start a course, five system design questions.</span>
          </span>
        </label>
        <label className="check">
          <input
            type="radio"
            name="mode"
            checked={choosing}
            onChange={() => {
              setChoosing(true);
              // What comes back from the system design drill on its own is not the same as asking for more of it.
              const courses = plan.subjects.filter((s) => s !== BANK);
              save(courses.length > 0 ? courses : plan.subjects);
            }}
          />
          <span>
            <strong>Let me choose</strong>
            <span className="muted">A course you have not started yet begins with questions from its first unit.</span>
          </span>
        </label>
      </fieldset>
      {choosing && (
        <fieldset className="subject-list">
          <legend>Ask me about</legend>
          {SUBJECTS.map((s) => {
            const on = plan.subjects.includes(s);
            return (
              <label key={s} className="check">
                <input
                  type="checkbox"
                  checked={on}
                  // One subject has to stay.
                  disabled={on && plan.subjects.length === 1}
                  onChange={() => save(SUBJECTS.filter((x) => (x === s ? !on : plan.subjects.includes(x))))}
                />
                <span>
                  {subjectTitle(s)}
                  {s === BANK && <span className="muted">Interview questions on 12 topics, also without the course.</span>}
                </span>
              </label>
            );
          })}
          {plan.subjects.length === 1 && <p className="muted">Pick another subject before you remove this one.</p>}
        </fieldset>
      )}
      {begun && <p role="status">{`Today's drill ${isFinished(session) ? "is done" : "stays as it is"}. Your choice counts from the next one.`}</p>}
      <div className="row">
        <button className="primary" onClick={onDone}>
          Back to the drill
        </button>
      </div>
    </section>
  );
}
