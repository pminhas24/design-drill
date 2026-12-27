// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QUESTIONS } from "../content/questions.js";
import { displayChoices, emptyProgress, type Progress } from "../shared/daily.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const IDS = ["caching-1", "caching-4", "storage-1", "messaging-1", "networking-1"];
const evening = new Date(2027, 0, 5, 23, 50);
const afterMidnight = new Date(2027, 0, 6, 0, 10);

const saved = (): Progress => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const prompt = (id: string) => QUESTIONS.find((q) => q.id === id)!.prompt;

/** Saved progress in the shape the first release wrote. */
function seed(results: Record<string, boolean> = {}, ids = IDS, day = "2027-01-05") {
  localStorage.setItem(KEY, JSON.stringify({ ...emptyProgress(), session: { day, ids, results } }));
}

function choose(id: string, correct: boolean) {
  const q = QUESTIONS.find((x) => x.id === id)!;
  if (q.kind !== "choice") throw new Error(`${id} is not multiple choice`);
  const text = q.choices.find((_, i) => (i === q.answer) === correct)!;
  fireEvent.click(screen.getByText(text));
}

function goTo(date: Date, event: "focus" | "visibilitychange" | "timer") {
  act(() => {
    vi.setSystemTime(date);
    if (event === "focus") window.dispatchEvent(new Event("focus"));
    if (event === "visibilitychange") document.dispatchEvent(new Event("visibilitychange"));
    if (event === "timer") vi.advanceTimersByTime(60_000);
  });
}

function reload() {
  cleanup();
  render(<App />);
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(evening);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a page left open past midnight", () => {
  it("lets you finish the drill you started, then offers the new day's drill", () => {
    seed({ "caching-1": true, "caching-4": true, "storage-1": true });
    render(<App />);
    click("Keep going");
    goTo(afterMidnight, "focus");

    choose("messaging-1", true);
    click(/next/i);
    choose("networking-1", false);
    click(/next/i);

    expect(screen.getByText(/4 of 5/)).toBeTruthy();
    expect(saved().history).toEqual({ "2027-01-05": { correct: 4, total: 5 } });
    expect(saved().streak).toEqual({ count: 1, lastDay: "2027-01-05" });
    expect(saved().attempts["networking-1"]!.due).toBe("2027-01-07");

    click("Start today's drill");
    expect(saved().session!.day).toBe("2027-01-06");
    expect(screen.getByText(/Question 1 of 5/)).toBeTruthy();
  });

  it("keeps the choices in the same order across midnight", () => {
    seed();
    render(<App />);
    click("Start today's drill");
    const order = () => [...document.querySelectorAll(".choice .text")].map((b) => b.textContent);
    const before = order();
    goTo(afterMidnight, "focus");
    expect(order()).toEqual(before);
    choose("caching-1", true);
    reload();
    expect(order()).toEqual(before);
  });

  it.each(["focus", "visibilitychange", "timer"] as const)("offers the new drill on the summary after %s", (event) => {
    seed({ "caching-1": true, "caching-4": true, "storage-1": true, "messaging-1": true, "networking-1": true });
    render(<App />);
    expect(screen.queryByRole("button", { name: "Start today's drill" })).toBeNull();
    goTo(afterMidnight, event);
    expect(screen.getByText(/5 of 5/)).toBeTruthy();
    click("Start today's drill");
    expect(saved().session!.day).toBe("2027-01-06");
  });

  it("swaps in the new drill when the old one was never started", () => {
    seed();
    render(<App />);
    goTo(afterMidnight, "focus");
    expect(saved().session!.day).toBe("2027-01-06");
  });

  it("resumes yesterday's unfinished drill after a reload, but not an older one", () => {
    seed({ "caching-1": true });
    vi.setSystemTime(afterMidnight);
    render(<App />);
    expect(saved().session!.day).toBe("2027-01-05");
    expect(screen.getByText(/yesterday/i)).toBeTruthy();
    vi.setSystemTime(new Date(2027, 0, 7, 9));
    reload();
    expect(saved().session!.day).toBe("2027-01-07");
  });
});

describe("reloading after an answer", () => {
  it("saves a multiple choice pick at once and restores its feedback", () => {
    seed();
    render(<App />);
    click("Start today's drill");
    choose("caching-1", false);
    expect(saved().session!.results).toEqual({ "caching-1": false });
    expect(saved().attempts["caching-1"]!.lastCorrect).toBe(false);

    reload();
    expect(screen.getByText("Not quite")).toBeTruthy();
    expect(document.querySelectorAll(".choice.wrong")).toHaveLength(1);
    choose("caching-1", true);
    expect(saved().session!.results).toEqual({ "caching-1": false });

    click(/next/i);
    expect(screen.getByText(prompt("caching-4"))).toBeTruthy();
    reload();
    click("Keep going");
    expect(screen.getByText(prompt("caching-4"))).toBeTruthy();
  });

  it("shows feedback for the last question before the summary, even after a reload", () => {
    seed({ "caching-1": true, "caching-4": true, "storage-1": true, "messaging-1": true });
    render(<App />);
    click("Keep going");
    choose("networking-1", true);
    expect(saved().history["2027-01-05"]).toEqual({ correct: 5, total: 5 });
    reload();
    expect(screen.getByText("Correct")).toBeTruthy();
    click(/next/i);
    expect(screen.getByText(/5 of 5/)).toBeTruthy();
  });

  it("restores a short answer's typed text, before and after the reveal", () => {
    seed({ "caching-1": true });
    render(<App />);
    click("Keep going");
    const box = () => screen.getByRole<HTMLTextAreaElement>("textbox");
    fireEvent.change(box(), { target: { value: "clear the key on write" } });
    reload();
    expect(box().value).toBe("clear the key on write");
    expect(box().disabled).toBe(false);

    click("Check my answer");
    reload();
    expect(box().value).toBe("clear the key on write");
    expect(box().disabled).toBe(true);
    expect(screen.getByText("Sample answer")).toBeTruthy();
    expect(saved().session!.results).toEqual({ "caching-1": true });
    click("Yes, mostly");
    expect(saved().session!.results).toEqual({ "caching-1": true, "caching-4": true });
    expect(screen.getByText(prompt("storage-1"))).toBeTruthy();
  });
});

describe("saved progress", () => {
  it("drops a question that is no longer in the bank and still finishes the day", () => {
    seed({ "caching-1": true, "caching-4": true, "storage-1": true }, ["caching-1", "caching-4", "storage-1", "gone-1", "networking-1"]);
    render(<App />);
    click("Keep going");
    choose("networking-1", true);
    click(/next/i);
    expect(saved().history["2027-01-05"]).toEqual({ correct: 4, total: 4 });
  });

  it("moves on to today when only a removed question was left yesterday", () => {
    seed({ "caching-1": true, "caching-4": true }, ["caching-1", "caching-4", "gone-1"], "2027-01-04");
    render(<App />);
    expect(saved().session!.day).toBe("2027-01-05");
    expect(saved().history["2027-01-04"]).toEqual({ correct: 2, total: 2 });
  });

  it("still shows the last question's feedback when the reload happens after midnight", () => {
    seed({ "caching-1": true, "caching-4": true, "storage-1": true, "messaging-1": true });
    render(<App />);
    click("Keep going");
    choose("networking-1", true);
    vi.setSystemTime(afterMidnight);
    reload();
    expect(screen.getByText("Correct")).toBeTruthy();
    click(/next/i);
    click("Start today's drill");
    expect(saved().session!.day).toBe("2027-01-06");
  });

  it("does not write back what another tab just saved", () => {
    seed();
    render(<App />);
    seed({ "caching-1": true });
    const write = vi.spyOn(Storage.prototype, "setItem");
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: KEY })));
    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });

  it("reloads progress when the browser brings the page back from its back/forward cache", () => {
    seed();
    render(<App />);
    seed({ "caching-1": true, "caching-4": true });
    act(() => void window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })));
    expect(screen.getByText(/answered 2 of 5/)).toBeTruthy();
  });

  it("continues a half-finished drill saved by the first release", () => {
    seed({ "caching-1": true, "caching-4": false });
    render(<App />);
    expect(screen.getByText(/answered 2 of 5/)).toBeTruthy();
    click("Keep going");
    expect(screen.getByText(prompt("storage-1"))).toBeTruthy();
  });

  it("picks up progress made in another tab instead of overwriting it", () => {
    seed();
    render(<App />);
    seed({ "caching-1": true, "caching-4": true, "storage-1": true });
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: KEY })));
    expect(screen.getByText(/answered 3 of 5/)).toBeTruthy();
    expect(Object.keys(saved().session!.results)).toHaveLength(3);
  });
});

it("maps displayed choices back to the original ones", () => {
  const q = QUESTIONS.find((x) => x.id === "caching-1")!;
  if (q.kind !== "choice") throw new Error("expected multiple choice");
  const shown = displayChoices(q, "2027-01-05");
  expect(shown.order.map((i) => q.choices[i])).toEqual(shown.choices);
});
