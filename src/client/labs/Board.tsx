import { useLayoutEffect, useRef, useState } from "react";
import { boardState, choose, settingsOf } from "../../labs/board.js";
import type { BoardLab, Option, Part, Settings } from "../../labs/types.js";
import { Blocks, Inline } from "../Blocks.js";
import { Mark } from "../Mark.js";

type Set = (field: string, value: string) => void;

/** A lab of choices: lines to mark, settings, tables and steps to put in order. Below them, what happens with them. */
export function Board({ lab, work, onWork }: { lab: BoardLab; work: string[]; onWork: (work: string[]) => void }) {
  const settings = settingsOf(lab, work);
  const set: Set = (field, value) => onWork(choose(work, field, value));
  return (
    <div className="board">
      {lab.parts.map((part, i) => (
        <PartView key={i} part={part} settings={settings} set={set} />
      ))}
      {lab.preview && <Preview title={lab.preview.title} rows={lab.preview.run(boardState(settings))} />}
    </div>
  );
}

function PartView({ part, settings, set }: { part: Part; settings: Settings; set: Set }) {
  if (part.kind === "text") {
    return (
      <div className="part">
        <h4>{part.title}</h4>
        <Blocks blocks={part.blocks} />
      </div>
    );
  }
  return (
    <div className="part" role="group" aria-label={part.title}>
      <h4>{part.title}</h4>
      {part.note && <p className="muted"><Inline text={part.note} /></p>}
      {part.kind === "lines" && (
        <ul className={part.mono ? "markable mono" : "markable"}>
          {part.lines.map((line) => {
            const field = `${part.id}/${line.id}`;
            return (
              <li key={line.id}>
                <label>
                  <input type="checkbox" checked={settings[field] === "1"} onChange={(e) => set(field, e.target.checked ? "1" : "")} />
                  <span>{part.mono ? line.text : <Inline text={line.text} />}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {part.kind === "choose" && part.fields.map((f) => (f.long ? <Radios key={f.id} field={f.id} label={f.label} options={f.options} value={settings[f.id]!} set={set} /> : (
        <label key={f.id} className="setting">
          <span>{f.label}</span>
          <Select options={f.options} value={settings[f.id]!} onPick={(v) => set(f.id, v)} />
        </label>
      )))}
      {part.kind === "table" && part.rows.map((row) => (
        <fieldset key={row.id} className="cells">
          <legend>{row.text}</legend>
          {part.columns.map((col) => (
            <label key={col.id} className="setting">
              <span>{col.text}</span>
              <Select options={part.options} value={settings[`${row.id}.${col.id}`]!} onPick={(v) => set(`${row.id}.${col.id}`, v)} />
            </label>
          ))}
        </fieldset>
      ))}
      {part.kind === "order" && <Order field={part.id} items={part.items} value={settings[part.id]!} set={set} />}
    </div>
  );
}

const Select = ({ options, value, onPick }: { options: Option[]; value: string; onPick: (v: string) => void }) => (
  <select value={value} onChange={(e) => onPick(e.target.value)}>
    {options.map((o) => (
      <option key={o.id} value={o.id}>
        {o.text}
      </option>
    ))}
  </select>
);

function Radios({ field, label, options, value, set }: { field: string; label: string; options: Option[]; value: string; set: Set }) {
  return (
    <fieldset className="radios">
      <legend>{label}</legend>
      {options.map((o) => (
        <label key={o.id}>
          <input type="radio" name={`lab-${field}`} checked={o.id === value} onChange={() => set(field, o.id)} />
          <span><Inline text={o.text} /></span>
        </label>
      ))}
    </fieldset>
  );
}

function Order({ field, items, value, set }: { field: string; items: Option[]; value: string; set: Set }) {
  const list = value.split(",");
  const [said, setSaid] = useState("");
  const moved = useRef<HTMLButtonElement | null>(null);
  // Moving a row in the page takes the focus off its button.
  useLayoutEffect(() => {
    moved.current?.focus();
    moved.current = null;
  }, [value]);
  const move = (id: string, by: number, button: HTMLButtonElement) => {
    const from = list.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    [next[from], next[to]] = [next[to]!, next[from]!];
    moved.current = button;
    setSaid(`Now step ${to + 1} of ${list.length}.`);
    set(field, next.join());
  };
  return (
    <>
      <ol className="steps-list">
        {list.map((id, i) => {
          const { text } = items.find((x) => x.id === id)!;
          return (
            <li key={id}>
              <span className="tile">{i + 1}</span>
              <span className="name"><Inline text={text} /></span>
              <button type="button" aria-label={`Move up: ${text}`} aria-disabled={i === 0} onClick={(e) => move(id, -1, e.currentTarget)}>
                ↑
              </button>
              <button type="button" aria-label={`Move down: ${text}`} aria-disabled={i === list.length - 1} onClick={(e) => move(id, 1, e.currentTarget)}>
                ↓
              </button>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status">{said}</p>
    </>
  );
}

export function Preview({ title, rows }: { title: string; rows: { text: string; good: boolean }[] }) {
  return (
    <div className="part preview">
      <h4>{title}</h4>
      <p className="sr-only" role="status">{`${rows.filter((r) => r.good).length} of ${rows.length} as they should be.`}</p>
      <ul className="goals">
        {rows.map((r) => (
          <li key={r.text} className={r.good ? "right" : "wrong"}>
            <span className="sign"><Mark right={r.good} /></span>
            <p>
              <span className="sr-only">{r.good ? "Good: " : "Problem: "}</span>
              <Inline text={r.text} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
