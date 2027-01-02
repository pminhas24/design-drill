import { Machine } from "./shell/machine.js";
import { run, type Result } from "./shell/run.js";
import type { TerminalLab, TerminalState } from "./types.js";

export type Entry = { line: string; result: Result; cwd: string };

/** The machine after these lines, with what each printed. */
export function replay(lab: TerminalLab, work: readonly string[]): { m: Machine; entries: Entry[] } {
  const m = new Machine(lab.machine);
  return { m, entries: work.map((line) => step(m, line)) };
}
export function step(m: Machine, line: string): Entry {
  const { cwd } = m;
  return { line, result: run(m, line), cwd };
}

export const terminalState = (lab: TerminalLab, m: Machine): TerminalState & { work?: readonly string[] } => ({ m, fresh: () => withFiles(lab, m) });

/** A new machine with the same files, for a check that changes something. */
function withFiles(lab: TerminalLab, m: Machine): Machine {
  const next = new Machine(lab.machine);
  next.root = copy(m.root) as Machine["root"];
  return next;
}
type Any = Machine["root"]["kids"] extends Map<string, infer N> ? N : never;
const copy = (n: Any): Any => (n.type === "dir" ? { ...n, kids: new Map([...n.kids].map(([k, v]) => [k, copy(v)])) } : { ...n });
