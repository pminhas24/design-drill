import { useState, type ReactNode } from "react";
import type { Course } from "../../content/courses/types.js";
import { goalsOf } from "../../labs/goals.js";
import { plan } from "../../labs/design.js";
import type { Lab } from "../../labs/types.js";
import { courseProgress } from "../../shared/course.js";
import type { Progress } from "../../shared/daily.js";
import { finishLab, labState, openHint, restartLab, setWork, showSolution } from "../../shared/labs.js";
import { Blocks, Inline } from "../Blocks.js";
import { useLook } from "../look.js";
import { Mark } from "../Mark.js";
import { unitStyle } from "../topicColors.js";
import { useFocusOnMount } from "../useFocusOnMount.js";
import type { Route } from "../useRoute.js";
import { Board } from "./Board.js";
import { DesignInWords, Designer } from "./Designer.js";
import { Terminal } from "./Terminal.js";

type Props = { course: Course; lab: Lab; progress: Progress; onChange: (edit: (p: Progress) => Progress) => void; go: (to: Route) => void };

/** A lab: the task, something to try it out in, a check of the result, hints, a solution, and what to remember. */
export default function LabScreen({ course, lab, progress, onChange, go }: Props) {
  const unitIndex = course.units.findIndex((u) => u.id === lab.unit);
  useLook("question", "lesson", unitStyle(unitIndex));
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  const state = labState(courseProgress(progress, course.id), lab.id);
  // What the last check found. It goes away with the next change, as it may no longer be true.
  const [found, setFound] = useState<(string | null)[] | null>(null);
  const [finished, setFinished] = useState(state.done !== undefined && state.done >= state.at);
  const [asking, setAsking] = useState(false);

  const change = (work: string[]) => {
    setFound(null);
    onChange((p) => setWork(p, course.id, lab.id, work));
  };
  const check = () => {
    const next = goalsOf(lab, state.work);
    setFound(next);
    if (next.some((x) => x !== null)) return;
    onChange((p) => finishLab(p, course.id, lab.id));
    setFinished(true);
  };
  const restart = () => {
    setFound(null);
    setFinished(false);
    setAsking(false);
    onChange((p) => restartLab(p, course.id, lab.id));
  };
  const met = found?.filter((x) => x === null).length ?? 0;
  const hintsLeft = lab.hints.length - Math.min(state.hints, lab.hints.length);

  return (
    <article className="lab">
      <div className="band">
        <div className="column">
          <p className="where">{`${course.units[unitIndex]!.title}, lab`}</p>
          <h2 className="prompt" ref={heading} tabIndex={-1}>
            {lab.title}
          </h2>
        </div>
      </div>
      <div className="column body">
        <p className="muted">{`About ${lab.minutes} minutes. Labs are optional, and there is more than one right way. What you do here is saved with your progress.`}</p>
        <Blocks blocks={lab.task} />

        <section className="bench" aria-labelledby="bench-heading">
          <h3 id="bench-heading">Try it</h3>
          {lab.kind === "terminal" ? <Terminal lab={lab} work={state.work} onWork={change} /> : lab.kind === "board" ? <Board lab={lab} work={state.work} onWork={change} /> : <Designer lab={lab} work={state.work} onWork={change} />}
        </section>

        <section aria-labelledby="goals-heading">
          <h3 id="goals-heading">What counts</h3>
          <ul className="goals">
            {lab.goals.map((goal, i) => {
              const said = found?.[i];
              return (
                <li key={goal.text} className={said === null ? "right" : said === undefined ? undefined : "wrong"}>
                  <span className="sign">{said === undefined ? null : <Mark right={said === null} />}</span>
                  <div>
                    <p>
                      {said !== undefined && <span className="sr-only">{said === null ? "Done: " : "Not yet: "}</span>}
                      <Inline text={goal.text} />
                    </p>
                    {said && <p className="said"><Inline text={said} /></p>}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="checked" role="status">
            {found && (met === found.length ? "All done. Well solved!" : `${met} of ${found.length} done.`)}
          </p>
          <button className="primary" onClick={check}>
            Check my work
          </button>
        </section>

        {finished && <Recap lab={lab} />}

        <section aria-labelledby="help-heading">
          <h3 id="help-heading">Stuck?</h3>
          {state.hints > 0 && (
            <ol className="hints">
              {lab.hints.slice(0, state.hints).map((hint, i) => (
                <Opened key={hint} now={i === state.hints - 1}>
                  <Inline text={hint} />
                </Opened>
              ))}
            </ol>
          )}
          <div className="row">
            {hintsLeft > 0 && (
              <button onClick={() => onChange((p) => openHint(p, course.id, lab.id))}>{state.hints === 0 ? "Show a hint" : `Show another hint (${hintsLeft} left)`}</button>
            )}
            {!state.solution && <button onClick={() => onChange((p) => showSolution(p, course.id, lab.id))}>Show solution</button>}
          </div>
          {state.solution && <Solution lab={lab} />}
        </section>

        <section className="end">
          {asking ? (
            <div className="confirm">
              <p>Start over? What you did in this lab is cleared. {state.done !== undefined && "It still counts as done."}</p>
              <div className="row">
                <button onClick={restart}>Start over</button>
                <button onClick={() => setAsking(false)}>Keep my work</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button onClick={() => go({ screen: "course", course: course.id })}>Back to {course.title}</button>
              {(state.work.length > 0 || state.hints > 0 || state.solution) && <button onClick={() => setAsking(true)}>Start over</button>}
            </div>
          )}
        </section>

        {lab.sources && (
          <section className="sources" aria-labelledby="sources-heading">
            <h3 id="sources-heading">Sources and further reading</h3>
            <ul>
              {lab.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}

/** A hint. The newest one is read out. */
function Opened({ now, children }: { now: boolean; children: ReactNode }) {
  return <li role={now ? "status" : undefined}>{children}</li>;
}

function Recap({ lab }: { lab: Lab }) {
  return (
    <section className="recap" aria-labelledby="recap-heading">
      <h3 id="recap-heading">What to remember</h3>
      <Blocks blocks={lab.recap} />
    </section>
  );
}

function Solution({ lab }: { lab: Lab }) {
  if (lab.kind !== "terminal") {
    const design = lab.kind === "design" ? lab.solution.filter((s) => s.design).at(-1)?.design : undefined;
    return (
      <div className="solution">
        <h4>One way to do it</h4>
        <ol>
          {lab.solution.map(({ say }) => (
            <li key={say}><Inline text={say} /></li>
          ))}
        </ol>
        {design && <DesignInWords design={plan(design)} />}
      </div>
    );
  }
  return (
    <div className="solution">
      <h4>One way to do it</h4>
      <ol>
        {lab.solution.map(({ run, say }, i) => {
          const [line, ...text] = run.split("\n");
          return (
            <li key={i}>
              <pre tabIndex={0}>
                <code>{line}</code>
              </pre>
              {text.length > 0 && (
                <pre tabIndex={0} aria-label="The text to save">
                  <code>{text.join("\n").trimEnd()}</code>
                </pre>
              )}
              <p><Inline text={say} /></p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
