import type { Block, Source } from "../content/courses/types.js";
import type { Machine, MachineSpec } from "./shell/machine.js";

/** Something a lab asks for. `check` says null when it is done, and otherwise what is still missing, without giving the way away. */
export type Goal<State> = { text: string; check: (state: State) => string | null };

type LabText = {
  /** "lab-<words>", never reused or renamed, because progress is stored by it. */
  id: string;
  title: string;
  /** The unit it goes with. */
  unit: string;
  /** About how long it takes. */
  minutes: number;
  /** The situation and the task. */
  task: Block[];
  /** From a first nudge to nearly the answer. They open one at a time. */
  hints: string[];
  /** What to remember, shown once the lab is done. */
  recap: Block[];
  sources?: Source[];
};

/** `fresh` builds the same state once more, for a check that has to try something out. */
export type TerminalState = { m: Machine; fresh: () => Machine };
export type TerminalLab = LabText & {
  kind: "terminal";
  machine: MachineSpec;
  goals: Goal<TerminalState>[];
  /** One way to do it. `run` is a line for the terminal, and `say` explains it. */
  solution: { run: string; say: string }[];
  /** Other ways that must be accepted. Only the tests use them. */
  otherWays: string[][];
};

export type Lab = TerminalLab;
