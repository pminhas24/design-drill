// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { emptyProgress, recordAnswer, type Progress } from "../shared/daily.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const DAY = "2027-01-05";
const IDS = ["caching-1", "caching-4", "storage-1", "messaging-1", "networking-1"];
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const heading = () => document.querySelector("h2")!.textContent;
const open = (p?: object) => {
  if (p) localStorage.setItem(KEY, JSON.stringify(p));
  render(<App />);
};
const learner = (p: Progress = emptyProgress()): Progress => ({
  ...recordAnswer(p, "linux/start-1/1", false, "2027-01-04", 1_798_000_000_000),
  courses: { linux: { lessons: { "start-1": 1 }, tests: {}, runs: {}, last: "start-1" } },
});

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2027, 0, 5, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("tells a new person what this is, and takes them to their first lesson in two taps", async () => {
  open();
  expect(screen.getByText(/teaches tech subjects from zero/)).toBeTruthy();
  click("Start Linux and the Command Line");
  await waitFor(() => screen.getByText(/^First: /));
  click("Start");
  expect(location.hash).toBe("#/courses/linux/start-1");
  expect(screen.getByRole("button", { name: /^Answer \d questions$/ })).toBeTruthy();
});

it("offers a new person the drill as well", () => {
  open();
  click("Try today's drill");
  expect(screen.getByText(/^Question 1 of 5/)).toBeTruthy();
});

it("shows a learner where to continue, the drill, what is due and the streak", async () => {
  open({ ...learner(), streak: { count: 3, lastDay: "2027-01-04" } });
  expect(heading()).toBe("Linux and the Command Line");
  await waitFor(() => screen.getByText(/^Next: /));
  expect(screen.getByText("1 to review")).toBeTruthy();
  expect(screen.getByText("Finish today's drill to keep it going.")).toBeTruthy();
  const title = screen.getByText(/^Next: /).textContent!.slice(6);
  click("Continue");
  expect(heading()).toBe(title);
  click("Home");
  click("Review Linux and the Command Line");
  expect(location.hash).toBe("#/courses/linux/review");
  click("Home");
  click("Start today's drill");
  expect(screen.getByText(/^Question 1 of 5/)).toBeTruthy();
});

it("puts the drill first for someone who takes no course, with progress from before courses", () => {
  open({ version: 1, attempts: { "caching-2": { box: 0, due: DAY, lastCorrect: false } }, streak: { count: 12, lastDay: "2027-01-04" }, history: {}, session: { day: DAY, ids: IDS, results: { "caching-1": true } } });
  expect(heading()).toBe("Today's drill is under way");
  expect(screen.getByText("You've answered 1 of 5.")).toBeTruthy();
  expect(screen.getByText("System design drill. They come back in your daily drill.")).toBeTruthy();
  click("Keep going");
  expect(screen.getByText(/^Question 2 of 5/)).toBeTruthy();
});

it("says when the drill is done, and starts the new one the day after", () => {
  const results = Object.fromEntries(IDS.map((id, i) => [id, i > 0]));
  const done = { ...emptyProgress(), streak: { count: 1, lastDay: DAY }, history: { [DAY]: { correct: 4, total: 5 } }, session: { day: DAY, ids: IDS, results } };
  open(done);
  expect(heading()).toBe("Today's drill is done");
  expect(screen.getByText("Safe for today.")).toBeTruthy();
  click("See the result");
  expect(screen.getByText("4 of 5")).toBeTruthy();
  cleanup();
  vi.setSystemTime(new Date(2027, 0, 6, 12));
  history.replaceState(null, "", "/");
  open(done);
  expect(heading()).toBe("Today's drill is ready");
  click("Start today's drill");
  expect(screen.getByText(/^Question 1 of 5/)).toBeTruthy();
});
