import { describe, expect, it } from "vitest";
import { labs } from "../content/courses/linux/labs/index.js";
import { run } from "./shell/run.js";
import { replay, terminalState } from "./terminal.js";
import type { TerminalLab } from "./types.js";

const missing = (lab: TerminalLab, work: string[]) => {
  const { m, entries } = replay(lab, work);
  return { left: lab.goals.map((g) => g.check(terminalState(lab, m))), entries };
};

describe.each(labs.filter((l): l is TerminalLab => l.kind === "terminal").map((l) => [l.id, l] as const))("%s", (_, lab) => {
  it("is not done at the start", () => expect(missing(lab, []).left.some((x) => x !== null)).toBe(true));
  it("is done after the solution", () => {
    const { left, entries } = missing(lab, lab.solution.map((s) => s.run));
    expect(left).toEqual(lab.goals.map(() => null));
    expect(entries.filter((e) => e.result.out.includes("Not in this terminal") || /command not found/.test(e.result.out))).toEqual([]);
  });
  it.each(lab.otherWays.map((w, i) => [i + 1, w] as const))("accepts another way (%i)", (_, way) => {
    const { left, entries } = missing(lab, way);
    expect({ left, said: entries.map((e) => e.result.out).filter((o) => o.includes("Not in this")) }).toEqual({ left: lab.goals.map(() => null), said: [] });
  });
});

describe("a line that could stop the page", () => {
  const { m } = replay(labs[0] as TerminalLab, []);
  it.each(["echo {1..999}{1..999}{1..999}", "echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | grep -E '(a+)+b'", "echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | sed -E 's/(a|a)*b//'", "nano a.sh\n#!/bin/bash\n" + "bash a.sh\n".repeat(20), "bash a.sh", "printf '%999999999d' 1", "truncate -s 99999999999 big", "sudo rm -rf /*", "ls"])("%s", (line) => {
    const start = performance.now();
    expect(typeof run(m, line).out).toBe("string");
    expect(performance.now() - start).toBeLessThan(2000);
  });
  it("leaves useful patterns alone", () => {
    const { m } = replay(labs[0] as TerminalLab, []);
    expect(run(m, "echo 192.0.2.14 | grep -oE '([0-9]{1,3}\\.){3}[0-9]{1,3}'").out).toBe("192.0.2.14\n");
    expect(run(m, "echo anaben | grep -oE '(ana|ben)+'").out).toBe("anaben\n");
  });
});
