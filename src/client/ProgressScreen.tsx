import { useState, type ChangeEvent } from "react";
import { QUESTIONS } from "../content/questions.js";
import type { DayKey, Progress } from "../shared/daily.js";
import { pastDays, reviews, topicResults } from "../shared/stats.js";
import { exportProgress, importProgress, type ImportResult } from "../shared/transfer.js";
import { useFocusOnMount } from "./useFocusOnMount.js";

const DAYS_SHOWN = 30;

type Props = { progress: Progress; today: DayKey; onImport: (p: Progress) => void };

export function ProgressScreen({ progress, today, onImport }: Props) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const days = pastDays(progress);
  const { due, upcoming } = reviews(QUESTIONS, progress, today);

  return (
    <div className="stack">
      <section className="card" aria-labelledby="due-heading">
        <h2 id="due-heading" ref={heading} tabIndex={-1}>
          Due for review
        </h2>
        {due.length === 0 ? (
          <p>Nothing is due today.</p>
        ) : (
          <>
            <p>Each daily drill brings back up to two of these.</p>
            <ul>
              {due.map(({ question }) => (
                <li key={question.id}>{question.prompt}</li>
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

      <section className="card" aria-labelledby="topics-heading">
        <h2 id="topics-heading">Results by topic</h2>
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
              <tr key={t.topic}>
                <th scope="row" className="topic">
                  {t.topic.replaceAll("-", " ")}
                </th>
                <td>{`${t.answered} of ${t.total}`}</td>
                <td>{t.answered === 0 ? "-" : `${t.right} of ${t.answered}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card" aria-labelledby="days-heading">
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

      <Transfer progress={progress} today={today} onImport={onImport} />
    </div>
  );
}

function Transfer({ progress, today, onImport }: Props) {
  const [result, setResult] = useState<ImportResult | null>(null);
  const [imported, setImported] = useState(false);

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
    setImported(false);
    try {
      setResult(importProgress(await readText(file)));
    } catch {
      setResult({ ok: false, error: "Design Drill could not read this file." });
    }
    // Lets the same file be chosen again.
    input.value = "";
  };

  return (
    <section className="card" aria-labelledby="transfer-heading">
      <h2 id="transfer-heading">Move your progress</h2>
      <p>Progress is saved only in this browser. Export a file to keep a copy or to move it to another device.</p>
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
        <div className="feedback" role="group" aria-label="Confirm import">
          <p>
            {`This file has ${count(Object.keys(result.progress.attempts).length, "answered question")} and ${count(pastDays(result.progress).length, "finished day")}. `}
            It will replace all the progress in this browser. Export first if you want to keep a copy.
          </p>
          <div className="row">
            <button
              className="primary"
              onClick={() => {
                onImport(result.progress);
                setResult(null);
                setImported(true);
              }}
            >
              Replace my progress
            </button>
            <button onClick={() => setResult(null)}>Cancel</button>
          </div>
        </div>
      )}
      {imported && <p role="status">Progress imported.</p>}
    </section>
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
