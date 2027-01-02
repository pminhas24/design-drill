import { describe, expect, it } from "vitest";
import { labs } from "../content/courses/system-design/labs/index.js";
import { costOf, designOf, designWork, KINDS, linkOf, plan, planText, simulate, type Traffic } from "./design.js";
import { goalsOf } from "./goals.js";
import type { DesignLab } from "./types.js";

const designs = labs.filter((l): l is DesignLab => l.kind === "design");

describe.each(designs.map((l) => [l.id, l] as const))("%s", (_, lab) => {
  const done = lab.goals.map(() => null);
  const of = (text: string) => goalsOf(lab, designWork(plan(text)));
  it("is not done at the start", () => expect(goalsOf(lab, []).some((x) => x !== null)).toBe(true));
  it("is done after the solution", () => expect(of(lab.solution.filter((s) => s.design).at(-1)!.design!)).toEqual(done));
  it.each(lab.otherWays.map((w) => [w]))("accepts %s", (way) => expect(of(way)).toEqual(done));
  it("writes its designs without mistakes", () => {
    for (const text of [lab.start, ...lab.otherWays, ...lab.solution.flatMap((s) => s.design ?? [])]) expect(planText(plan(text)).split(" ").sort()).toEqual(text.split(" ").sort());
  });
  it("is not done by an empty design, or by parts without connections", () => {
    expect(of("").some((x) => x !== null)).toBe(true);
    expect(of(KINDS.join(" ")).some((x) => x !== null)).toBe(true);
  });
  it("keeps the whole design, also an empty one", () => {
    expect(designOf(lab, designWork(plan("")))).toEqual({ parts: {}, links: [] });
    expect(designOf(lab, ["something old"])).toEqual(plan(lab.start));
  });
});

describe("the rules", () => {
  const t: Traffic = { reads: 900, writes: 100, files: 0, jobs: false };
  const one = "server db users>server server>db";
  const lb = (n: number, more = "") => `lb server*${n} db users>lb lb>server server>db ${more}`;
  const go = (text: string, traffic = t, times = 1, failed: Parameters<typeof simulate>[3] = null) => simulate(plan(text), traffic, times, failed);

  it("a part answers what it can, and the rest fails", () => {
    expect(go(one).ok).toBeCloseTo(1);
    expect(go(one, t, 2).ok).toBeCloseTo(0.5);
    expect(go(lb(4), t, 4).ok).toBeCloseTo(0.5);
  });
  it("the busier a part is, the longer it takes", () => {
    const [alone, half] = [go(lb(16), { ...t, reads: 0, writes: 0 }), go(lb(1), { ...t, reads: 500, writes: 0 })];
    expect(alone.pageMs).toBeCloseTo(41 + 20 + 10);
    expect(half.pageMs).toBeCloseTo(41 + 40 + 10 / 0.75);
  });
  it("only a load balancer skips a server that is down", () => {
    expect(go("server*2 db users>server server>db", t, 1, "server").ok).toBeCloseTo(0.5);
    expect(go(lb(2), t, 1, "server").ok).toBeCloseTo(1);
  });
  it("a cache takes 9 of 10 reads from the database, and no changes", () => {
    expect(go(lb(4)).gets.db).toBeCloseTo(1000);
    expect(go(lb(4, "cache server>cache")).gets.db).toBeCloseTo(190);
    expect(go(lb(4, "cache server>cache"), t, 1, "cache").gets.db).toBeCloseTo(1000);
  });
  it("copies share the reads, and each writes every change", () => {
    const r = go(lb(4, "replica*2 server>replica db>replica"));
    expect(r.gets.db).toBeCloseTo(400);
    expect(r.gets.replica).toBeCloseTo(800);
  });
  it("a copy takes over only with both connections", () => {
    expect(go(lb(4, "replica server>replica db>replica"), t, 1, "db").ok).toBeCloseTo(1);
    expect(go(lb(4, "replica db>replica"), t, 1, "db").ok).toBeCloseTo(0);
    expect(go(lb(4, "replica server>replica"), t, 1, "db").ok).toBeCloseTo(0);
  });
  it("a CDN takes 19 of 20 files", () => {
    const files = { ...t, files: 1000 };
    expect(go(lb(4), files).gets.server).toBeCloseTo(2000);
    expect(go(lb(4, "cdn users>cdn cdn>lb"), files).gets.server).toBeCloseTo(1050);
    expect(go(lb(4, "cdn storage users>cdn cdn>storage"), files).gets.server).toBeCloseTo(1000);
    expect(go(lb(4, "cdn users>cdn"), files).files).toBeCloseTo(0.95);
  });
  it("slow jobs are work for the servers, or wait for workers", () => {
    const jobs = { ...t, jobs: true };
    expect(go(lb(4), jobs).gets.server).toBeCloseTo(3000);
    const queued = go(lb(4, "queue worker*3 server>queue queue>worker"), jobs);
    expect(queued.gets.server).toBeCloseTo(1000);
    expect(queued.jobs).toEqual({ asked: 100, can: 150 });
  });
  it("never gives anything impossible, whatever is connected", () => {
    const ends = ["users", ...KINDS] as const;
    let seed = 5;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4000; i++) {
      const parts = KINDS.filter(() => r() < 0.6).map((k) => `${k}*${1 + Math.floor(r() * 5)}`);
      const links = ends.flatMap((a) => KINDS.map((b) => linkOf(a, b))).filter((l) => l && r() < 0.6);
      const d = plan([...parts, ...links].join(" "));
      const o = simulate(d, { reads: r() * 9000, writes: r() * 900, files: r() * 9000, jobs: r() < 0.5 }, 1, r() < 0.5 ? KINDS[Math.floor(r() * 9)]! : null);
      for (const share of [o.ok, o.reads, o.writes, o.files]) expect(share >= 0 && share <= 1 + 1e-9, planText(d)).toBe(true);
      for (const ms of [o.pageMs, o.writeMs, o.fileMs, ...Object.values(o.busy), costOf(d)]) expect(Number.isFinite(ms) && ms >= 0, planText(d)).toBe(true);
    }
  });
});
