import { describe, expect, it } from "vitest";
import { boardState, startOf } from "../../../../labs/board.js";
import type { BoardLab, Settings } from "../../../../labs/types.js";
import { labs } from "./index.js";

const boards = labs as BoardLab[];
const lab = (id: string) => boards.find((l) => l.id === id)!;
const isDone = (l: BoardLab, s: Settings) => l.goals.every((g) => g.check(boardState(s)) === null);
const looksGood = (l: BoardLab, s: Settings) => l.preview!.run(boardState(s)).every((r) => r.good);

const orders = (items: string[]): string[][] => (items.length < 2 ? [items] : items.flatMap((x, i) => orders(items.filter((_, j) => j !== i)).map((rest) => [x, ...rest])));
/** Every setting of the choices and orders. Marked lines stay as the solution has them. */
function everySetting(l: BoardLab): Settings[] {
  let all: Settings[] = [{ ...startOf(l), ...Object.assign({}, ...l.solution.map((s) => s.set)) }];
  for (const part of l.parts) {
    if (part.kind === "choose") for (const f of part.fields) all = all.flatMap((s) => f.options.map((o) => ({ ...s, [f.id]: o.id })));
    if (part.kind === "order") all = all.flatMap((s) => orders(part.items.map((i) => i.id)).map((o) => ({ ...s, [part.id]: o.join() })));
  }
  return all;
}

describe("the labs of the Networking course", () => {
  const small = boards.filter((l) => l.preview && !["lab-plan-subnets", "lab-switch-vlans"].includes(l.id));
  it.each(small.map((l) => [l.id, l] as const))("%s: the goals are met exactly when nothing is wrong below", (_, l) => {
    const all = everySetting(l);
    const differ = all.filter((s) => isDone(l, s) !== looksGood(l, s));
    expect(differ.slice(0, 2)).toEqual([]);
    expect(all.some((s) => isDone(l, s))).toBe(true);
  });

  it("lab-switch-vlans: the same, for up to two ports that differ from a good plan", () => {
    const l = lab("lab-switch-vlans");
    const fields = l.parts.flatMap((p) => (p.kind === "choose" ? p.fields : []));
    for (const good of l.otherWays) for (const a of fields) for (const b of fields) for (const x of a.options) for (const y of b.options) {
      const s = { ...good, [a.id]: x.id, [b.id]: y.id };
      expect([s, isDone(l, s)]).toEqual([s, looksGood(l, s)]);
    }
  });

  it("lab-plan-subnets: agrees with writing out every address", () => {
    const l = lab("lab-plan-subnets");
    const needs = { office: 90, bakery: 45, guests: 25, link: 2 };
    const fields = l.parts.flatMap((p) => (p.kind === "choose" ? p.fields : []));
    let [seed, good] = [7, 0];
    const pick = <T,>(list: T[]) => list[(seed = (seed * 48271) % 2147483647) % list.length]!;
    for (let i = 0; i < 20_000; i++) {
      // Half of them start from sizes that fit, or a good plan would hardly ever come up.
      const s = Object.fromEntries(fields.map((f) => [f.id, pick(f.options).id]));
      if (i % 2) Object.assign(s, { "office-size": "25", "bakery-size": "26", "guests-size": "27", "link-size": pick(["28", "30"]) });
      const used = new Set<number>();
      let fine = true;
      for (const [name, devices] of Object.entries(needs)) {
        const [at, size] = [Number(s[`${name}-at`]), 2 ** (32 - Number(s[`${name}-size`]))];
        if (at % size !== 0 || at + size > 256 || size - 2 < devices) fine = false;
        for (let a = at; a < at + size; a++) fine = !used.has(a) && fine && Boolean(used.add(a));
      }
      if (fine) good++;
      expect([s, isDone(l, s), looksGood(l, s)]).toEqual([s, fine, fine]);
    }
    expect(good).toBeGreaterThan(5);
  });
});
