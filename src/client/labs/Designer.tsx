import { useRef, useState } from "react";
import { BREAKABLE, costOf, type Design, designOf, designWork, type End, endsOf, type Kind, KINDS, type Link, linkOf, oneOf, PARTS, percent, RULES, simulate } from "../../labs/design.js";
import type { DesignLab } from "../../labs/types.js";
import { Blocks } from "../Blocks.js";
import { Preview } from "./Board.js";

const nameOf = (e: End) => (e === "users" ? "Visitors" : PARTS[e].name);
const placeOf = (e: End): [number, number] => (e === "users" ? [2, 1] : PARTS[e].at);
/** These two would run behind another part, so they go around it. In hundredths of a column and of a row. */
const AROUND: Partial<Record<Link, string>> = { "users>storage": "100,130 100,180", "server>replica": "200,320 200,450" };
const number = (n: number) => Math.round(n).toLocaleString("en-US");

/** A lab of parts to choose and connect, with a small model that shows what happens under load and when a part fails. */
export function Designer({ lab, work, onWork }: { lab: DesignLab; work: string[]; onWork: (work: string[]) => void }) {
  const design = designOf(lab, work);
  const [picked, setPicked] = useState<End | null>(null);
  const [times, setTimes] = useState(1);
  const [chosen, setFailed] = useState<Kind | null>(null);
  const drawing = useRef<HTMLDivElement>(null);
  const failed = chosen && design.parts[chosen] ? chosen : null;
  const now = simulate(design, lab.traffic, times, failed);

  const save = (next: Design) => onWork(designWork(next));
  const setCount = (kind: Kind, count: number) => {
    const parts = { ...design.parts, [kind]: count };
    save({ parts, links: count === 0 ? design.links.filter((l) => !endsOf(l).includes(kind)) : design.links });
  };
  const press = (end: End) => {
    if (end !== "users" && !design.parts[end]) setCount(end, 1);
    setPicked(end);
  };
  const remove = (kind: Kind) => {
    setCount(kind, 0);
    setPicked(null);
    drawing.current?.querySelector<HTMLButtonElement>(`[data-part="${kind}"]`)?.focus();
  };
  const toggle = (link: Link) => save({ ...design, links: design.links.includes(link) ? design.links.filter((l) => l !== link) : [...design.links, link] });

  return (
    <div className="designer">
      <div className="part">
        <h4>Your design</h4>
        <p className="muted">Press a dashed part to add it. Press any other part to connect it, or to change how many there are.</p>
        <div className="drawing" ref={drawing} role="group" aria-label="Your design">
          <svg viewBox="0 0 300 500" preserveAspectRatio="none" aria-hidden="true">
            {design.links.map((l) => {
              const [a, b] = endsOf(l).map((e) => placeOf(e).map((n) => n * 100 - 50).join());
              return <polyline key={l} points={`${a} ${AROUND[l] ?? ""} ${b}`} className={picked && endsOf(l).includes(picked) ? "on" : undefined} />;
            })}
          </svg>
          {(["users", ...KINDS] as End[]).map((end) => {
            const count = end === "users" ? 1 : (design.parts[end] ?? 0);
            const busy = end === "users" ? undefined : now.busy[end];
            const down = failed === end && count === 1;
            // Jobs wait in the queue, so busy workers are no failure.
            const over = end !== "worker" && busy !== undefined && busy > 1.0005;
            const [column, row] = placeOf(end);
            return (
              <button
                key={end}
                type="button"
                data-part={end}
                className={[count === 0 ? "absent" : "", over || down ? "over" : ""].join(" ").trim() || undefined}
                style={{ gridColumn: column, gridRow: row }}
                aria-pressed={count === 0 ? undefined : picked === end}
                onClick={() => press(end)}
              >
                <span>
                  {count === 0 && <span className="sr-only">Add: </span>}
                  {count === 0 && <span aria-hidden="true">+ </span>}
                  {nameOf(end)}
                  {count > 1 && ` ×${count}`}
                </span>
                {end === "users" && <small>{number((lab.traffic.reads + lab.traffic.writes + lab.traffic.files) * times)} a second</small>}
                {count > 0 && (down ? <small>has failed</small> : busy !== undefined && <small>{end === "worker" && busy > 1 ? "always busy" : `${Math.ceil(busy * 100 - 0.05)}% busy`}</small>)}
              </button>
            );
          })}
        </div>
        {picked && (picked === "users" || design.parts[picked]) ? (
          <Details end={picked} design={design} onCount={setCount} onRemove={remove} onLink={toggle} />
        ) : (
          <p className="muted nothing">No part is selected.</p>
        )}
      </div>

      <div className="part">
        <h4>Try it under load</h4>
        <label className="traffic">
          <span>{`Traffic: ${times === 1 ? "as usual" : `${times} times the usual`}${times === lab.peak ? ", the peak" : times > lab.peak ? ", more than expected" : ""}`}</span>
          <input type="range" min={1} max={Math.ceil(lab.peak * 1.5)} step={lab.peak > 5 ? 1 : 0.5} value={times} onChange={(e) => setTimes(Number(e.target.value))} aria-valuetext={`${times} times the usual`} />
        </label>
        <div className="row">
          <button type="button" aria-pressed={times === 1} onClick={() => setTimes(1)}>Usual traffic</button>
          <button type="button" aria-pressed={times === lab.peak} onClick={() => setTimes(lab.peak)}>{`Peak (${lab.peak} times)`}</button>
        </div>
        <label className="setting">
          <span>Let a part fail</span>
          <select value={failed ?? ""} onChange={(e) => setFailed((e.target.value || null) as Kind | null)}>
            <option value="">Nothing fails</option>
            {BREAKABLE.filter((k) => design.parts[k]).map((k) => (
              <option key={k} value={k}>
                {oneOf(k, design.parts[k]!)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Preview title="What happens" rows={happens(lab, design, times, failed)} />
      <details className="rules">
        <summary>The rules of this model</summary>
        <Blocks blocks={RULES} />
      </details>
    </div>
  );
}

function Details({ end, design, onCount, onRemove, onLink }: { end: End; design: Design; onCount: (k: Kind, n: number) => void; onRemove: (k: Kind) => void; onLink: (l: Link) => void }) {
  const others = (["users", ...KINDS] as End[]).flatMap((other) => {
    const link = linkOf(end, other);
    return link ? [{ other, link, there: other === "users" || !!design.parts[other] }] : [];
  });
  const there = others.filter((o) => o.there);
  const missing = others.filter((o) => !o.there).map((o) => nameOf(o.other));
  const info = end === "users" ? null : PARTS[end];
  const count = end === "users" ? 1 : design.parts[end]!;
  return (
    <div className="details" role="group" aria-label={nameOf(end)}>
      <h5>{nameOf(end)}</h5>
      <p>{info ? `${info.says} ${info.cost === 1 ? "1 coin" : `${info.cost} coins`} a month${info.max > 1 ? " each" : ""}.` : "Everyone who uses the site."}</p>
      {info && end !== "users" && (
        <div className="row count">
          {info.max > 1 && (
            <>
              <button type="button" aria-label="One less" aria-disabled={count === 1} onClick={() => count > 1 && onCount(end, count - 1)}>−</button>
              <output aria-label="How many">{count}</output>
              <button type="button" aria-label="One more" aria-disabled={count === info.max} onClick={() => count < info.max && onCount(end, count + 1)}>+</button>
            </>
          )}
          <button type="button" onClick={() => onRemove(end)}>{count > 1 ? "Remove all" : "Remove"}</button>
        </div>
      )}
      <fieldset className="links">
        <legend>Connected to</legend>
        {there.map(({ other, link }) => (
          <label key={other}>
            <input type="checkbox" checked={design.links.includes(link)} onChange={() => onLink(link)} />
            <span>{nameOf(other)}</span>
          </label>
        ))}
        {there.length === 0 && <p className="muted">Nothing here that it could be connected to yet.</p>}
      </fieldset>
      {missing.length > 0 && <p className="muted">{`Could also be connected to: ${missing.join(", ")}. Add it to the drawing first.`}</p>}
    </div>
  );
}

/** The result in words. */
function happens(lab: DesignLab, design: Design, times: number, failed: Kind | null): { text: string; good: boolean }[] {
  const r = simulate(design, lab.traffic, times, failed);
  const line = (what: string, asked: number, ok: number, ms: number) => ({
    text: `**${what}:** ${ok === 0 ? "none" : ok >= 0.999 ? "all" : `only ${percent(ok)}`} of ${number(asked * times)} a second are answered${ok === 0 ? "" : `, in ${number(ms)} milliseconds`}.`,
    good: ok >= 0.999,
  });
  const rows = [line("Pages", lab.traffic.reads, r.reads, r.pageMs), line("Changes, such as orders", lab.traffic.writes, r.writes, r.writeMs)];
  if (lab.traffic.files) rows.push(line("Pictures and other files", lab.traffic.files, r.files, r.fileMs));
  if (lab.traffic.jobs) {
    const { asked, can } = r.jobs;
    const name = `**Slow jobs (${lab.jobName}):**`;
    rows.push(
      !design.links.includes("server>queue") ? { text: `${name} the web servers do them while people wait.`, good: false }
      : can === 0 ? { text: `${name} nobody does them.`, good: false }
      : can >= asked ? { text: `${name} ${number(asked)} a second, and the workers keep up.`, good: true }
      : { text: `${name} ${number(asked)} a second arrive, and ${number(can)} get done. The rest waits in the queue${times === 1 ? ", which grows for good" : " until it gets quieter"}.`, good: times > 1 },
    );
  }
  const cost = costOf(design);
  rows.push({ text: `**Cost:** ${cost} of ${lab.budget} coins a month.`, good: cost <= lab.budget });
  return rows;
}

/** A design in words, for the solution. */
export function DesignInWords({ design }: { design: Design }) {
  return (
    <div className="in-words">
      <p><strong>Parts:</strong> {KINDS.filter((k) => design.parts[k]).map((k) => (design.parts[k]! > 1 ? `${design.parts[k]} ${PARTS[k].many!.toLowerCase()}` : k === "cdn" ? "CDN" : PARTS[k].name.toLowerCase())).join(", ")}.</p>
      <p><strong>Connections:</strong></p>
      <ul>
        {design.links.map((l) => (
          <li key={l}>{endsOf(l).map(nameOf).join(" – ")}</li>
        ))}
      </ul>
    </div>
  );
}
