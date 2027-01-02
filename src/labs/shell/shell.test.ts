import { describe, expect, it } from "vitest";
import { Machine } from "./machine.js";
import { run } from "./run.js";
import { comparable, normal, type Real } from "./testing/normal.js";
import real from "./testing/real.json";
import { worlds } from "./testing/worlds.js";

describe("the practice terminal prints what Ubuntu 24.04 prints", () => {
  for (const [name, { spec, cases }] of Object.entries(worlds)) {
    it.each(cases.map((lines, i) => [lines[0]!, i] as const))(`${name}: %s (%i)`, (_, i) => {
      const expected = (real as Real)[name]?.[i];
      expect(expected?.map((e) => e.line), "run src/labs/shell/testing/real.ts again").toEqual(cases[i]);
      const m = new Machine(spec);
      const ours = cases[i]!.map((line) => {
        const { out, status } = run(m, line, { tty: false });
        return { line, out: comparable(line, normal(out)), status };
      });
      expect(ours).toEqual(expected!.map((e) => ({ ...e, out: comparable(e.line, e.out) })));
    });
  }
});
