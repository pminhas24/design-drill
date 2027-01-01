import { Inline } from "./Blocks.js";
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { COURSES } from "../content/courses/catalog.js";
import { QUESTIONS } from "../content/questions.js";
import { topicLabel } from "../content/types.js";
import type { DayKey, Progress } from "../shared/daily.js";
import { practiceId, REVIEW, reviewIds, weakUnits } from "../shared/course.js";
import { BANK, drillPlan, startedCourses } from "../shared/drill.js";
import { pastDays, reviews, topicResults } from "../shared/stats.js";
import { exportProgress, importProgress, type ImportResult } from "../shared/transfer.js";
import type { Sync } from "./useSync.js";
import { topicStyle, unitStyle } from "./topicColors.js";
import { loadedCourses, useCourses } from "./useCourse.js";
import type { Route } from "./useRoute.js";
import { useFocusOnMount } from "./useFocusOnMount.js";

const DAYS_SHOWN = 30;

type Props = {
  progress: Progress;
  today: DayKey;
  /** Adds a file's progress to what is here. Returns false if the browser could not save it. */
  onImport: (p: Progress) => boolean;
  sync: Sync;
  go: (to: Route) => void;
};

export function ProgressScreen({ progress, today, onImport, sync, go }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const days = pastDays(progress);
  const { due, upcoming } = reviews(QUESTIONS, progress, today);
  const courses = COURSES.map(({ id, title }) => ({ id, title, count: reviewIds(progress, id, today).length })).filter((c) => c.count > 0);

  return (
    <div className="column body">
      <section aria-labelledby="due-heading">
        <h2 id="due-heading" ref={heading} tabIndex={-1}>
          Due for review
        </h2>
        {courses.length > 0 && (
          <ul className="rows">
            {courses.map(({ id, title, count }) => (
              <li key={id}>
                <div>
                  <strong>{title}</strong>
                  <p className="muted">{`${count} ${count === 1 ? "question" : "questions"}`}</p>
                </div>
                <button aria-label={`Review ${title}`} onClick={() => go({ screen: "item", course: id, item: REVIEW })}>
                  Review
                </button>
              </li>
            ))}
          </ul>
        )}
        {due.length === 0 && courses.length === 0 && <p>Nothing is due today.</p>}
        {due.length > 0 && (
          <>
            {courses.length > 0 && <h3>System design drill</h3>}
            <p>{drillPlan(progress).subjects.includes(BANK) ? "Your daily drill brings these back, a few at a time." : "These are from the system design drill, which is not among your drill's subjects."}</p>
            <ul>
              {due.map(({ question }) => (
                <li key={question.id}><Inline text={question.prompt} /></li>
              ))}
            </ul>
          </>
        )}
        {upcoming.length > 0 && (
          <p className="muted">
            {upcoming.length} more scheduled, the next on {formatDay(upcoming[0]!.due)}.
          </p>
        )}
      </section>

      <WeakSpots progress={progress} go={go} />

      <section aria-labelledby="topics-heading">
        <h2 id="topics-heading">{startedCourses(progress).length > 0 ? "System design drill by topic" : "Results by topic"}</h2>
        <table className="results">
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Answered</th>
              <th scope="col">Right last time</th>
            </tr>
          </thead>
          <tbody>
            {topicResults(QUESTIONS, progress).map((t) => (
              <tr key={t.topic} style={topicStyle(t.topic)}>
                <th scope="row">
                  <span className="swatch" />
                  {topicLabel(t.topic)}
                </th>
                <td>{`${t.answered} of ${t.total}`}</td>
                <td>{t.answered === 0 ? "-" : `${t.right} of ${t.answered}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="days-heading">
        <h2 id="days-heading">Past days</h2>
        {days.length === 0 ? (
          <p>No finished days yet.</p>
        ) : (
          <ul className="plain">
            {days.slice(0, DAYS_SHOWN).map((d) => (
              <li key={d.day}>
                <span>{formatDay(d.day)}</span>
                <span>{`${d.correct} of ${d.total}`}</span>
              </li>
            ))}
          </ul>
        )}
        {days.length > DAYS_SHOWN && (
          <p className="muted">
            Showing the last {DAYS_SHOWN} of {days.length} days.
          </p>
        )}
      </section>

      {sync.on && <SavedProgress sync={sync} />}
      <Transfer progress={progress} today={today} onImport={onImport} sync={sync} />
    </div>
  );
}

/** The weakest units of each course the person has started. */
function WeakSpots({ progress, go }: Pick<Props, "progress" | "go">) {
  const started = startedCourses(progress);
  const { ready, failed } = useCourses(started);
  if (started.length === 0) return null;
  return (
    <section aria-labelledby="weak-heading">
      <h2 id="weak-heading">Weak spots</h2>
      {!ready ? (
        <p role="status">{failed ? "Your courses did not load. Check your connection." : "Opening your courses…"}</p>
      ) : (
        <>
          <p>The units with the largest share of missed questions. A question leaves this count once you get it right on a later day.</p>
          {started.map((id) => {
            const course = loadedCourses([id])!.get(id)!;
            const weak = weakUnits(course, progress);
            return (
              <div key={id} className="weak">
                <h3>{course.title}</h3>
                {weak.length === 0 ? (
                  <p className="muted">No weak units so far.</p>
                ) : (
                  <ul className="rows">
                    {weak.map(({ unit, index, answered, missed }) => (
                      <li key={unit.id} style={unitStyle(index)}>
                        <span className="tile">{index + 1}</span>
                        <div>
                          <strong>{unit.title}</strong>
                          <p className="muted">{`${missed} of ${answered} answered questions missed`}</p>
                        </div>
                        <button aria-label={`Practice ${unit.title}`} onClick={() => go({ screen: "item", course: id, item: practiceId(unit.id) })}>
                          Practice
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

function SavedProgress({ sync }: { sync: Sync }) {
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<"deleted" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <section aria-labelledby="saved-heading">
      <h2 id="saved-heading" ref={heading} tabIndex={-1}>Saved to your account</h2>
      <p>Your answers, results and streak are saved to your publik account on Design Drill's server, so your phone and laptop match.</p>
      <p className="muted" role="status">
        {sync.state === "failed"
          ? "Could not reach your account just now. Your progress is safe in this browser, and Design Drill will try again."
          : sync.state === "saved"
            ? "Everything is saved."
            : "Saves while you practice."}
      </p>
      {!asking && (
        <div className="row">
          {sync.state !== "saved" && <button onClick={() => void sync.now()}>Save now</button>}
          <button
            onClick={() => {
              setDone(null);
              setAsking(true);
            }}
          >
            Delete my progress
          </button>
        </div>
      )}
      {asking && (
        <div className="confirm" role="group" aria-label="Confirm delete">
          <FocusedText>
            This deletes your answers, results, streak and course progress from your account and this browser, and from your other
            devices when they next open Design Drill. It cannot be undone. Export first if you want to keep a copy.
          </FocusedText>
          <div className="row">
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await sync.remove();
                setBusy(false);
                setAsking(false);
                setDone(ok ? "deleted" : "failed");
              }}
            >
              Delete everywhere
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                setAsking(false);
                heading.current?.focus();
              }}
            >
              Keep my progress
            </button>
          </div>
        </div>
      )}
      {done === "deleted" && <FocusedText>Your progress has been deleted.</FocusedText>}
      {done === "failed" && <FocusedText>Could not reach your account, so nothing was deleted. Try again in a minute.</FocusedText>}
    </section>
  );
}

function Transfer({ progress, today, onImport, sync }: Omit<Props, "go">) {
  const [result, setResult] = useState<ImportResult | null>(null);
  const [imported, setImported] = useState<"saved" | "unsaved" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportProgress(progress)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `design-drill-progress-${today}.json`;
    link.click();
    // Some browsers read the file after click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setImported(null);
    try {
      setResult(importProgress(await readText(file), today));
    } catch {
      setResult({ ok: false, error: "Design Drill could not read this file." });
    }
    // Lets the same file be chosen again.
    input.value = "";
  };

  return (
    <section aria-labelledby="transfer-heading">
      <h2 id="transfer-heading" ref={heading} tabIndex={-1}>Move your progress</h2>
      <p>
        {sync.on
          ? "Export a file to keep a copy of your own."
          : "Progress is saved only in this browser. Export a file to keep a copy or to move it to another device."}
      </p>
      <div className="row">
        <button onClick={download}>Export progress</button>
        <label className="file">
          Import progress
          <input type="file" accept=".json,application/json" onChange={choose} />
        </label>
      </div>
      {result && !result.ok && (
        <p role="alert" className="error">
          {result.error}
        </p>
      )}
      {result?.ok && (
        <div className="confirm" role="group" aria-label="Confirm import">
          <FocusedText>
            {`This file has ${count(Object.keys(result.progress.attempts).length, "answered question")} and ${count(pastDays(result.progress).length, "finished day")}. `}
            It will be added to the progress you have. Where both have the same question, the newest answer counts.
          </FocusedText>
          <div className="row">
            <button
              className="primary"
              onClick={() => {
                setImported(onImport(result.progress) ? "saved" : "unsaved");
                setResult(null);
              }}
            >
              Add to my progress
            </button>
            <button
              onClick={() => {
                setResult(null);
                heading.current?.focus();
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {imported === "saved" && <FocusedText>Progress imported.</FocusedText>}
      {imported === "unsaved" && (
        <FocusedText>
          Progress imported for now, but this browser could not save it. It will be gone when you close the page.
        </FocusedText>
      )}
    </section>
  );
}

/** Text that takes focus when it appears, so the next step is read out and Tab carries on from here. */
function FocusedText({ children }: { children: ReactNode }) {
  const ref = useFocusOnMount<HTMLParagraphElement>();
  return (
    <p ref={ref} tabIndex={-1}>
      {children}
    </p>
  );
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function formatDay(day: DayKey): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
