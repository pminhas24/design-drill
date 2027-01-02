import type { Block, Source } from "../content/courses/types.js";
import type { Design, Kind, Outcome, Traffic } from "./design.js";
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

/** Code in long options and in lines may use the marks of lessons. */
export type Option = { id: string; text: string };
export type Part =
  | { kind: "text"; title: string; blocks: Block[] }
  /** Lines to mark, such as those of a log. `mono` is for code and logs. */
  | { kind: "lines"; id: string; title: string; note?: string; mono?: true; lines: Option[] }
  /** One choice for each field. `long` shows the options below each other, with their marks. */
  | { kind: "choose"; title: string; note?: string; fields: { id: string; label: string; options: Option[]; start: string; long?: true }[] }
  /** The same options in each cell. A cell is the field "<row>.<column>". */
  | { kind: "table"; title: string; note?: string; rows: Option[]; columns: Option[]; options: Option[]; start: Record<string, string> }
  | { kind: "order"; id: string; title: string; note?: string; items: Option[] };

export type BoardState = {
  /** The choice in a field, or the order of a list as ids with commas. */
  get: (field: string) => string;
  /** The ids of the marked lines. */
  marked: (lines: string) => string[];
  /** Whether `a` comes before `b` in a list. */
  before: (order: string, a: string, b: string) => boolean;
};
/** A choice in one field. A marked line is the field "<lines>/<line>" with "1". */
export type Settings = Record<string, string>;
export type BoardLab = LabText & {
  kind: "board";
  parts: Part[];
  /** What happens with the choices as they are now. `good`: as it should be. */
  preview?: { title: string; run: (state: BoardState) => { text: string; good: boolean }[] };
  goals: Goal<BoardState>[];
  solution: { set: Settings; say: string }[];
  otherWays: Settings[];
};

export type DesignState = {
  design: Design;
  cost: number;
  /** What happens at the peak and in normal times, also when one part of a kind has failed. */
  peak: (failed?: Kind | null) => Outcome;
  normal: (failed?: Kind | null) => Outcome;
  /** The parts of this design that can fail. */
  breakable: Kind[];
  /** Minutes until the queue is empty after an hour of peak. */
  catchUp: () => number;
};
/** Parts to choose and connect. Designs are written in short, as `plan` in design.ts reads them. */
export type DesignLab = LabText & {
  kind: "design";
  /** In normal times. */
  traffic: Traffic;
  /** What slow jobs are here, such as "tickets sent". */
  jobName?: string;
  /** How many times the normal traffic the peak is. */
  peak: number;
  budget: number;
  start: string;
  goals: Goal<DesignState>[];
  solution: { design?: string; say: string }[];
  otherWays: string[];
};

export type Lab = TerminalLab | BoardLab | DesignLab;
