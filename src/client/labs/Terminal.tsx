import { useLayoutEffect, useRef, useState } from "react";
import type { Machine } from "../../labs/shell/machine.js";
import { complete, type Edit, opensEditor, run } from "../../labs/shell/run.js";
import { replay, step, type Entry } from "../../labs/terminal.js";
import type { TerminalLab } from "../../labs/types.js";
import { MAX_STEPS } from "../../shared/labs.js";

const SIGNS = ["-", "/", ".", "~", "|", ">", "*", "$", "'", '"'];

type Props = { lab: TerminalLab; work: string[]; onWork: (work: string[]) => void };
type Shown = { work: readonly string[]; m: Machine; entries: Entry[] };

/** Where someone is, as the prompt shows it. */
const placeOf = (m: Machine, cwd: string) => (cwd === m.user.home ? "~" : cwd.startsWith(`${m.user.home}/`) ? `~${cwd.slice(m.user.home.length)}` : cwd);

/** A pretend terminal. All its files and programs are data in this page, and nothing runs on a real computer. */
export function Terminal({ lab, work, onWork }: Props) {
  const shown = useRef<Shown | null>(null);
  const old = shown.current;
  // The state is never saved, only the lines. New ones go on from what is there, and anything else starts from the beginning.
  if (old && work.length >= old.work.length && old.work.every((l, i) => l === work[i])) {
    for (const line of work.slice(old.work.length)) old.entries.push(step(old.m, line));
    old.work = work;
  } else shown.current = { work, ...replay(lab, work) };
  const { m, entries } = shown.current!;

  const [text, setText] = useState("");
  const [back, setBack] = useState(0);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [options, setOptions] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const cursor = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight;
  }, [entries.length, options, edit]);
  useLayoutEffect(() => {
    if (cursor.current !== null) input.current?.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  });

  const full = work.length >= MAX_STEPS;
  const write = (value: string) => {
    setText(value);
    setOptions([]);
    setBack(0);
  };
  const enter = () => {
    const line = text.trim();
    write("");
    if (line === "" || full) return;
    // The editor opens on the page, and only what is saved in it becomes part of the work.
    if (opensEditor(line)) {
      const opened = run(m, line);
      if (opened.edit) return setEdit(opened.edit);
      // The line has run already, so the whole is played again to keep it from counting twice.
      shown.current = null;
    }
    onWork([...work, line]);
  };
  const recall = (to: number) => {
    const lines = work.map((l) => l.split("\n")[0]!);
    const next = Math.max(0, Math.min(lines.length, to));
    const line = next === 0 ? "" : lines[lines.length - next]!;
    setOptions([]);
    setBack(next);
    setText(line);
    cursor.current = line.length;
  };
  const tab = () => {
    const at = input.current?.selectionStart ?? text.length;
    const done = complete(m, text.slice(0, at));
    setText(done.line + text.slice(at));
    cursor.current = done.line.length;
    setOptions(done.options.length > 1 ? done.options : []);
    return done.options.length > 0;
  };
  const insert = (sign: string) => {
    const at = input.current!;
    const [from, to] = [at.selectionStart ?? text.length, at.selectionEnd ?? text.length];
    write(text.slice(0, from) + sign + text.slice(to));
    cursor.current = from + sign.length;
    at.focus();
  };

  // What came before "clear" is off the screen.
  const from = entries.reduce((last, e, i) => (e.result.clear ? i + 1 : last), 0);
  const prompt = (cwd: string) => `${m.user.name}@${m.host}:${placeOf(m, cwd)}$`;

  if (edit) {
    return (
      <Editor
        edit={edit}
        onClose={() => {
          // Looking into a file is not part of the work.
          shown.current = null;
          setEdit(null);
        }}
        onSave={(saved) => {
          shown.current = null;
          setEdit(null);
          onWork([...work, `${edit.line}\n${saved}`]);
        }}
      />
    );
  }

  return (
    <>
      <div className="terminal">
        <div className="scroll" ref={screen} role="log" aria-label="Terminal" tabIndex={0}>
          {from === 0 && <p className="muted">A practice computer. Nothing you type here runs on a real one. <code>help</code> lists the commands.</p>}
          {entries.slice(from).map((e, i) => (
            <div key={from + i} className={e.result.status === 0 ? undefined : "failed"}>
              <p className="line">
                <span className="at">{prompt(e.cwd)}</span> {e.line.split("\n")[0]}
              </p>
              {e.line.includes("\n") && e.result.status === 0 && <pre>{`[ Wrote ${e.line.split("\n").slice(1).join("\n").trimEnd().split("\n").length} lines ]`}</pre>}
              {e.result.out !== "" && <pre>{e.result.out.replace(/\n$/, "")}</pre>}
            </div>
          ))}
          {options.length > 0 && <pre>{options.slice(0, 40).join("  ")}</pre>}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enter();
          }}
        >
          <label htmlFor="lab-line" className="at">
            {prompt(m.cwd)}
          </label>
          <input
            id="lab-line"
            ref={input}
            type="text"
            inputMode="text"
            enterKeyHint="go"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            data-gramm="false"
            disabled={full}
            value={text}
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.ctrlKey || e.altKey || e.metaKey) return;
              // With nothing typed, and with Shift, Tab goes on through the page as everywhere.
              if (e.key === "Tab" && !e.shiftKey && text.trim() !== "") {
                if (tab()) e.preventDefault();
              } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                recall(back + (e.key === "ArrowUp" ? 1 : -1));
              }
            }}
          />
        </form>
      </div>
      <div className="signs many" role="group" aria-label="Keys a phone lacks">
        {/* Keeps the keyboard of a phone open. */}
        <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => tab()} aria-label="Tab: complete the name">Tab</button>
        <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => recall(back + 1)} aria-label="The command before">↑</button>
        {SIGNS.map((sign) => (
          <button key={sign} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => insert(sign)}>
            {sign}
          </button>
        ))}
      </div>
      {full && <p role="alert">{`This terminal keeps ${MAX_STEPS} commands. Start over to go on.`}</p>}
    </>
  );
}

function Editor({ edit, onSave, onClose }: { edit: Edit; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(edit.text);
  return (
    <div className="editor">
      <label htmlFor="lab-editor">{`${edit.isNew ? "New file" : "File"}: ${edit.path}`}</label>
      <textarea
        id="lab-editor"
        autoFocus
        rows={Math.min(16, Math.max(8, edit.text.split("\n").length + 2))}
        wrap="off"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        data-gramm="false"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {edit.locked && <p className="problem" role="alert">{`You may not change this file: ${edit.locked}. Close it, and open it with sudo nano.`}</p>}
      <div className="row">
        <button type="button" className="primary" disabled={edit.locked !== null} onClick={() => onSave(text)}>
          Save and close
        </button>
        <button type="button" onClick={onClose}>
          Close without saving
        </button>
      </div>
    </div>
  );
}
