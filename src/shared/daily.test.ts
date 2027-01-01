import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../content/questions.js";
import {
  addDays,
  answer,
  completeDay,
  currentStreak,
  dayKeyOf,
  displayChoices,
  shownChoices,
  emptyProgress,
  parseProgress,
  pickPractice,
  pickDaily,
  recordAnswer,
  recordPractice,
  sessionFor,
} from "./daily.js";

const DAY = "2027-01-05";

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});

describe("pickDaily", () => {
  it("gives five different questions, the same set for the same day", () => {
    const a = pickDaily(QUESTIONS, emptyProgress(), DAY);
    const b = pickDaily(QUESTIONS, emptyProgress(), DAY);
    expect(a).toHaveLength(5);
    expect(new Set(a.map((q) => q.id)).size).toBe(5);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
  });

  it("puts questions due for review first, at most two", () => {
    let p = emptyProgress();
    for (const id of ["caching-1", "storage-1", "messaging-1"]) p = recordAnswer(p, id, false, "2027-01-04");
    const ids = pickDaily(QUESTIONS, p, DAY).map((q) => q.id);
    const reviews = ids.filter((id) => ["caching-1", "storage-1", "messaging-1"].includes(id));
    expect(reviews).toHaveLength(2);
    expect(ids.slice(0, 2).every((id) => reviews.includes(id))).toBe(true);
  });

  it("prefers questions not seen yet", () => {
    let p = emptyProgress();
    for (const q of QUESTIONS.slice(0, 20)) p = recordAnswer(p, q.id, true, DAY);
    const ids = pickDaily(QUESTIONS, p, DAY).map((q) => q.id);
    expect(ids.every((id) => !p.attempts[id])).toBe(true);
  });
});

describe("recordAnswer", () => {
  it("spaces out correct answers and resets misses to tomorrow", () => {
    let p = recordAnswer(emptyProgress(), "caching-1", true, DAY);
    expect(p.attempts["caching-1"]).toMatchObject({ box: 0, due: addDays(DAY, 1) });
    p = recordAnswer(p, "caching-1", true, DAY);
    expect(p.attempts["caching-1"]).toMatchObject({ box: 1, due: addDays(DAY, 3) });
    p = recordAnswer(p, "caching-1", false, DAY);
    expect(p.attempts["caching-1"]).toMatchObject({ box: 0, due: addDays(DAY, 1), lastCorrect: false });
  });
});

describe("streaks", () => {
  it("grows on consecutive days and lapses after a missed day", () => {
    let p = completeDay(emptyProgress(), "2027-01-01", 4, 5);
    p = completeDay(p, "2027-01-02", 5, 5);
    expect(currentStreak(p, "2027-01-02")).toBe(2);
    expect(currentStreak(p, "2027-01-03")).toBe(2);
    expect(currentStreak(p, "2027-01-04")).toBe(0);
    p = completeDay(p, "2027-01-04", 3, 5);
    expect(p.streak.count).toBe(1);
  });
});

describe("currentStreak", () => {
  it("still counts after moving to an earlier time zone", () => {
    const p = completeDay(emptyProgress(), DAY, 5, 5);
    expect(currentStreak(p, addDays(DAY, -1))).toBe(1);
  });
});

describe("completeDay", () => {
  it("does not break the streak when an earlier day is finished late", () => {
    const p = completeDay(completeDay(emptyProgress(), "2027-01-04", 5, 5), "2027-01-05", 5, 5);
    const late = completeDay(p, "2027-01-03", 4, 5);
    expect(late.streak).toEqual({ count: 2, lastDay: "2027-01-05" });
    expect(late.history["2027-01-03"]).toEqual({ correct: 4, total: 5 });
  });
});

describe("sessions", () => {
  it("freezes the day's set and finishes the day after the last answer", () => {
    let p = sessionFor(emptyProgress(), QUESTIONS, DAY);
    const ids = p.session!.ids;
    expect(sessionFor(p, QUESTIONS, DAY).session!.ids).toEqual(ids);
    ids.forEach((id, i) => {
      p = answer(p, id, i % 2 === 0, DAY);
    });
    expect(p.history[DAY]).toEqual({ correct: 3, total: 5 });
    expect(p.streak).toEqual({ count: 1, lastDay: DAY });
  });

  it("ignores a second answer to the same question", () => {
    let p = sessionFor(emptyProgress(), QUESTIONS, DAY);
    const id = p.session!.ids[0]!;
    p = answer(p, id, false, DAY);
    expect(answer(p, id, true, DAY)).toBe(p);
  });

  it("starts a new set on a new day", () => {
    const p = sessionFor(emptyProgress(), QUESTIONS, DAY);
    expect(sessionFor(p, QUESTIONS, addDays(DAY, 1)).session!.day).toBe(addDays(DAY, 1));
  });
});

describe("sessionFor with a saved open question that does not fit the bank", () => {
  it.each([
    ["a pick on a short answer", "caching-4", 0],
    ["a pick that is not one of the choices", "caching-1", 9],
  ])("closes %s, so the drill can go on", (_, id, picked) => {
    const session = { day: DAY, ids: [id, "storage-1"], results: { [id]: true }, open: { id, picked } };
    const p = sessionFor({ ...emptyProgress(), session }, QUESTIONS, DAY);
    expect(p.session!.open).toBeUndefined();
    expect(p.session!.results).toEqual({ [id]: true });
  });
});

describe("a question asked again", () => {
  const q = { id: "caching-1", choices: ["a", "b", "c", "d"], answer: 0 };

  it("never has the right choice where it was last time, also on the same day, and mixes the others", () => {
    let p = emptyProgress();
    const orders = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const last = p.attempts[q.id];
      const shown = displayChoices(q, DAY, last);
      expect(displayChoices(q, addDays(DAY, 1), last)).toEqual(last ? shown : expect.anything());
      expect([...shown.order].sort()).toEqual([0, 1, 2, 3]);
      if (last) expect(shown.answer).not.toBe(last.spot);
      orders.add(shown.order.join());
      p = recordPractice(p, q.id, i % 3 > 0, DAY, 1_798_000_000_000 + i * 5000, shown.answer);
    }
    expect(orders.size).toBe(24);
  });

  it("also moves the right choice of a question answered before positions were saved", () => {
    for (let day = 1; day <= 28; day++) {
      const at = new Date(2027, 0, day, 12);
      const before = displayChoices(q, dayKeyOf(at));
      expect(displayChoices(q, DAY, { box: 0, due: DAY, lastCorrect: true, at: at.getTime() }).answer).not.toBe(before.answer);
    }
  });

  it("has the order it was answered in until the person moves on", () => {
    expect(shownChoices(q, DAY, [3, 1, 0, 2])).toMatchObject({ answer: 2, order: [3, 1, 0, 2] });
    for (const bad of [undefined, [0, 1], [0, 1, 2, 9]]) expect(shownChoices(q, DAY, bad)).toEqual(displayChoices(q, DAY));
  });
});

describe("displayChoices", () => {
  it("keeps track of the correct choice after shuffling", () => {
    for (const q of QUESTIONS) {
      if (q.kind !== "choice") continue;
      const shown = displayChoices(q, DAY);
      expect(shown.choices[shown.answer]).toBe(q.choices[q.answer]);
      expect([...shown.choices].sort()).toEqual([...q.choices].sort());
    }
  });

  it("does not always put the correct choice first", () => {
    const firsts = QUESTIONS.filter((q) => q.kind === "choice").map((q) =>
      q.kind === "choice" ? displayChoices(q, DAY).answer : 0,
    );
    expect(firsts.some((i) => i !== 0)).toBe(true);
  });
});

describe("parseProgress", () => {
  it("falls back to empty progress for missing or damaged data", () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress("not json")).toEqual(emptyProgress());
    expect(parseProgress(JSON.stringify({ version: 9 }))).toEqual(emptyProgress());
  });
});

describe("extra practice", () => {
  const caching = QUESTIONS.filter((q) => q.topic === "caching");

  it("counts a miss at once, and leaves the streak, the past days and the drill alone", () => {
    const before = completeDay(sessionFor(emptyProgress(), QUESTIONS, DAY), DAY, 5, 5);
    const after = recordPractice(before, "caching-1", false, DAY);
    expect(after.attempts["caching-1"]).toMatchObject({ box: 0, due: addDays(DAY, 1), lastCorrect: false });
    expect({ ...after, attempts: {} }).toEqual({ ...before, attempts: {} });
  });

  it("does not push a review away when a question is answered right ahead of its date", () => {
    let p = recordPractice(emptyProgress(), "caching-1", false, DAY);
    for (let i = 0; i < 5; i++) p = recordPractice(p, "caching-1", true, DAY);
    expect(p.attempts["caching-1"]).toMatchObject({ box: 0, due: addDays(DAY, 1), lastCorrect: true });
    p = recordPractice(p, "caching-1", true, addDays(DAY, 1));
    expect(p.attempts["caching-1"]).toMatchObject({ box: 1, due: addDays(DAY, 4) });
  });

  it("asks what is due, then what is new, then everything again in the same order, without end", () => {
    let p = recordAnswer(emptyProgress(), "caching-3", false, addDays(DAY, -1));
    p = recordAnswer(p, "caching-1", true, DAY);
    let asked: string[] = [];
    const order: string[] = [];
    for (let i = 0; i < caching.length * 2; i++) {
      const { id } = pickPractice(caching, p, DAY, asked)!;
      order.push(id);
      asked = [...asked.filter((x) => x !== id), id];
    }
    expect(order[0]).toBe("caching-3");
    expect(order[caching.length - 1]).toBe("caching-1");
    expect(new Set(order.slice(0, caching.length)).size).toBe(caching.length);
    expect(order.slice(caching.length)).toEqual(order.slice(0, caching.length));
  });
});

describe("progress saved before courses existed", () => {
  it("is read in full", () => {
    const old = {
      version: 1,
      attempts: { "caching-1": { box: 2, due: DAY, lastCorrect: true } },
      streak: { count: 12, lastDay: DAY },
      history: { [DAY]: { correct: 4, total: 5 } },
      session: { day: DAY, ids: ["caching-1"], results: { "caching-1": true } },
    };
    expect(parseProgress(JSON.stringify(old))).toEqual({ ...old, courses: {} });
  });
});
