import { describe, expect, it } from "vitest";
import { labs as securityLabs } from "../content/courses/cyber-security/labs/index.js";
import { labs as networkLabs } from "../content/courses/networks/labs/index.js";
import { asWork, boardState, choose, settingsOf, startOf } from "./board.js";
import { goalsOf } from "./goals.js";
import type { BoardLab } from "./types.js";

const boards = [...securityLabs, ...networkLabs].filter((l): l is BoardLab => l.kind === "board");

describe.each(boards.map((l) => [l.id, l] as const))("%s", (_, lab) => {
  const done = lab.goals.map(() => null);
  const solved = Object.assign({}, ...lab.solution.map((s) => s.set));
  it("starts with no goal set by accident", () => expect(goalsOf(lab, []).filter((x) => x === null).length).toBeLessThan(lab.goals.length));
  it("is done after the solution", () => expect(goalsOf(lab, asWork(solved))).toEqual(done));
  it.each(lab.otherWays.map((w, i) => [i + 1, w] as const))("accepts another way (%i)", (_, way) => expect(goalsOf(lab, asWork(way))).toEqual(done));
  it("only sets fields that exist, to values they can have", () => {
    for (const set of [solved, ...lab.otherWays]) expect(settingsOf(lab, asWork(set))).toEqual({ ...startOf(lab), ...set });
  });
  it("shows nothing wrong for good answers, and something at the start", () => {
    if (!lab.preview) return;
    for (const set of [solved, ...lab.otherWays]) expect(lab.preview.run(boardState(settingsOf(lab, asWork(set)))).filter((r) => !r.good)).toEqual([]);
    expect(lab.preview.run(boardState(startOf(lab))).some((r) => !r.good)).toBe(true);
  });
  it("has a goal and a preview for every single choice", () => {
    for (const part of lab.parts) {
      const choices = part.kind === "choose" ? part.fields.flatMap((f) => f.options.map((o) => [f.id, o.id])) : part.kind === "table" ? part.rows.flatMap((r) => part.columns.flatMap((c) => part.options.map((o) => [`${r.id}.${c.id}`, o.id]))) : [];
      for (const [field, value] of choices) {
        const state = { ...startOf(lab), ...solved, [field!]: value! };
        expect(goalsOf(lab, asWork(state)).every((g) => g === null || g.length > 10)).toBe(true);
        expect(new Set(lab.preview?.run(boardState(state)).map((r) => r.text)).size).toBe(lab.preview?.run(boardState(state)).length ?? 0);
      }
    }
  });
});

describe("saved choices", () => {
  const lab = boards[0]!;
  it("keep the last one of each field", () => expect(choose(choose(["a=1"], "b", "2"), "a", "3")).toEqual(["b=2", "a=3"]));
  it("that no longer exist are left out", () => expect(settingsOf(lab, ["gone=1", "length=99", "=", "", "length=8"])).toEqual({ ...startOf(lab), length: "8" }));
});
