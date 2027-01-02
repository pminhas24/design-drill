import { replay, terminalState } from "./terminal.js";
import type { Lab } from "./types.js";

/** For each goal: null when it is reached, or what is still missing. */
export function goalsOf(lab: Lab, work: readonly string[]): (string | null)[] {
  const state = terminalState(lab, replay(lab, work).m);
  return lab.goals.map((g) => g.check(state));
}
