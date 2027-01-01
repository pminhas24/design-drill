// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { QUESTIONS } from "../content/questions.js";
import { emptyProgress, type Progress } from "../shared/daily.js";
import { exportProgress, importProgress } from "../shared/transfer.js";
import { App } from "./App.js";
import { useKeys } from "./useKeys.js";

const KEY = "design-drill:progress:v1";
const DAY = "2027-01-05";
const IDS = ["caching-1", "caching-4", "storage-1", "messaging-1", "networking-1"];
const saved = (): Progress => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...init });
const prompt = (id: string) => QUESTIONS.find((q) => q.id === id)!.prompt;

const base: Progress = {
  ...emptyProgress(),
  attempts: {
    "caching-1": { box: 0, due: DAY, lastCorrect: false },
    "caching-2": { box: 1, due: "2027-01-08", lastCorrect: true },
  },
  history: { "2027-01-04": { correct: 4, total: 5 } },
  streak: { count: 1, lastDay: "2027-01-04" },
  session: { day: DAY, ids: IDS, results: {} },
};
const seed = (p: Progress = base) => localStorage.setItem(KEY, JSON.stringify(p));

async function chooseFile(text: string) {
  const file = new File([text], "p.json", { type: "application/json" });
  await act(async () => {
    fireEvent.change(screen.getByLabelText(/import/i), { target: { files: [file] } });
    await new Promise((r) => setTimeout(r, 20));
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2027, 0, 5, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("progress screen", () => {
  it("shows results by topic, past days and what is due, then goes back to the drill", () => {
    seed();
    render(<App />);
    click("Progress");
    const row = screen.getByRole("row", { name: /^caching/i });
    expect(within(row).getAllByRole("cell").map((c) => c.textContent)).toEqual([
      `2 of ${QUESTIONS.filter((q) => q.topic === "caching").length}`,
      "1 of 2",
    ]);
    expect(screen.getByText(/Jan 4/).closest("li")!.textContent).toContain("4 of 5");
    const due = screen.getByRole("region", { name: /due for review/i });
    expect(within(due).getByText(prompt("caching-1"))).toBeTruthy();
    expect(within(due).queryByText(prompt("caching-2"))).toBeNull();
    click("Drill");
    expect(screen.getByRole("button", { name: "Start today's drill" })).toBeTruthy();
  });

  it("has friendly text before anything is answered", () => {
    render(<App />);
    click("Progress");
    expect(screen.getByText(/nothing is due/i)).toBeTruthy();
    expect(screen.getByText(/no finished days yet/i)).toBeTruthy();
  });

  it("keeps the question on screen when you look at progress in the middle of a drill", () => {
    seed();
    render(<App />);
    click("Start today's drill");
    key("1");
    click("Progress");
    click("Drill");
    expect(screen.getByRole("button", { name: /next/i })).toBeTruthy();
  });
});

describe("export and import", () => {
  it("downloads a file that can be imported again", async () => {
    seed();
    let blob: Blob | undefined;
    URL.createObjectURL = (b) => ((blob = b as Blob), "blob:x");
    URL.revokeObjectURL = () => {};
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    render(<App />);
    click("Progress");
    click(/export/i);
    expect(name).toBe("design-drill-progress-2027-01-05.json");
    const text = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.readAsText(blob!);
    });
    expect(importProgress(text, DAY)).toEqual({ ok: true, progress: base });
  });

  it("asks before adding a file's progress, loses nothing, and can be cancelled", async () => {
    seed();
    render(<App />);
    click("Progress");
    const other = { ...base, streak: { count: 9, lastDay: DAY }, history: { [DAY]: { correct: 5, total: 5 } } };
    await chooseFile(exportProgress(other));
    expect(saved().streak.count).toBe(1);
    expect(document.activeElement!.textContent).toMatch(/will be added to the progress you have/);
    click("Cancel");
    expect(saved().streak.count).toBe(1);
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Move your progress" }));
    await chooseFile(exportProgress(other));
    click("Add to my progress");
    expect(saved().streak.count).toBe(9);
    expect(saved().history).toEqual({ ...base.history, ...other.history });
    expect(saved().attempts).toEqual(base.attempts);
    expect(screen.getByText("9 day streak")).toBeTruthy();
    expect(document.activeElement!.textContent).toBe("Progress imported.");
  });

  it("warns when the browser could not save the import", async () => {
    seed();
    render(<App />);
    click("Progress");
    await chooseFile(exportProgress({ ...base, streak: { count: 9, lastDay: DAY } }));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    click("Add to my progress");
    expect(document.activeElement!.textContent).toMatch(/could not save/);
  });

  it("explains a bad file and changes nothing", async () => {
    seed();
    render(<App />);
    click("Progress");
    await chooseFile("not json");
    expect(screen.getByRole("alert").textContent).toMatch(/design drill/i);
    expect(saved()).toEqual(base);
  });
});

describe("useKeys", () => {
  it("reports single key presses, but not typing in a field or a held key", () => {
    const onKey = vi.fn();
    renderHook(() => useKeys(onKey));
    const box = document.body.appendChild(document.createElement("textarea"));
    fireEvent.keyDown(box, { key: "1" });
    fireEvent.keyDown(document.body, { key: "2", repeat: true });
    expect(onKey).not.toHaveBeenCalled();
    box.disabled = true;
    fireEvent.keyDown(box, { key: "3" });
    fireEvent.keyDown(document.body, { key: "4" });
    expect(onKey.mock.calls).toEqual([["3"], ["4"]]);
    box.remove();
  });
});

describe("keyboard", () => {
  const start = () => {
    seed();
    render(<App />);
    click("Start today's drill");
  };

  it("picks with a number and moves on with Enter", () => {
    start();
    key("2");
    expect(document.querySelectorAll(".choice")[1]!.className).toMatch(/right|wrong/);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /next/i }));
    (document.activeElement as HTMLElement).blur();
    key("Enter");
    expect(screen.getByText(prompt("caching-4"))).toBeTruthy();
  });

  it("ignores numbers that are not choices, shortcuts with a modifier, and a held Enter", () => {
    start();
    key("5");
    key("0");
    key("1", { ctrlKey: true });
    expect(saved().session!.results).toEqual({});
    key("1");
    // The browser turns an Enter that is not cancelled into a click on the focused button.
    expect(key("Enter", { repeat: true })).toBe(false);
    expect(key("Enter")).toBe(true);
  });

  it("lets you type numbers and new lines in a short answer, check with Ctrl+Enter, then mark with 1 or 2", () => {
    seed({ ...base, session: { day: DAY, ids: IDS, results: { "caching-1": true } } });
    render(<App />);
    click("Keep going");
    const box = screen.getByRole("textbox");
    box.focus();
    key("1");
    key("Enter");
    expect(screen.queryByText("Sample answer")).toBeNull();
    key("Enter", { ctrlKey: true });
    expect(screen.getByText("Sample answer")).toBeTruthy();
    key("2");
    expect(saved().session!.results["caching-4"]).toBe(false);
  });
});
