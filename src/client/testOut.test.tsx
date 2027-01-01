// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { cyberSecurity } from "../content/courses/cyber-security/index.js";
import { emptyProgress, recordAnswer, type Progress } from "../shared/daily.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name, hidden: true }));
const heading = () => document.querySelector("h2")!.textContent;
const unit = cyberSecurity.units[0]!;
const all = cyberSecurity.units.flatMap((u) => [...u.lessons, u.quiz].flatMap((i) => i.questions));

function answerShown(correct: boolean) {
  const q = all.find((x) => x.prompt.replaceAll("`", "") === heading())!;
  if (q.kind !== "choice") throw new Error("expected multiple choice");
  const text = q.choices.find((_, i) => (i === q.answer) === correct)!.replaceAll("`", "");
  fireEvent.click([...document.querySelectorAll(".choices button")].find((b) => b.querySelector(".text")!.textContent === text)!);
  click(/^next/i);
  return q.id;
}
async function openAt(hash: string, p?: Progress) {
  if (p) localStorage.setItem(KEY, JSON.stringify(p));
  history.replaceState(null, "", hash);
  render(<App />);
  await waitFor(() => expect(screen.queryByText("Opening the course…")).toBeNull());
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2027, 0, 5, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("marks a unit as done after a passed quiz, and shows it as tested out", async () => {
  await openAt("#/courses/cyber-security");
  click(`Test out of ${unit.title}`);
  click("Answer 8 questions");
  for (let i = 0; i < 8; i++) answerShown(i > 0);
  expect(screen.getByText(new RegExp(`You have tested out of ${unit.title}`))).toBeTruthy();
  const next = screen.getByRole("button", { name: /^Next: / }).textContent;
  expect(next).toBe(`Next: ${cyberSecurity.units[1]!.lessons[0]!.title}`);
  click("Back to Cyber Security");
  expect(screen.getByText(`${unit.level}, tested out`)).toBeTruthy();
  expect(screen.getAllByText("Tested out")).toHaveLength(5);
  expect(screen.queryByRole("button", { name: `Test out of ${unit.title}`, hidden: true })).toBeNull();
  click("Courses");
  expect(screen.getByText("5 of 63 done")).toBeTruthy();
});

it("suggests the lessons behind the missed questions after a failed quiz", async () => {
  await openAt("#/courses/cyber-security/basics-out");
  click("Answer 8 questions");
  const missed = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const id = answerShown(i > 1);
    if (i < 2) missed.add(id.split("/")[1]!);
  }
  expect(screen.getByText(/takes 7 of 8/)).toBeTruthy();
  const titles = unit.lessons.filter((l) => missed.has(l.id)).map((l) => l.title);
  expect([...document.querySelectorAll(".take a")].map((a) => a.textContent)).toEqual(titles);
  expect(saved().courses["cyber-security"]!.lessons).toEqual({});
  click(`Take: ${titles[0]}`);
  expect(heading()).toBe(titles[0]);
});

it("shows the weakest units in Progress, and practices one", async () => {
  const ids = unit.quiz.questions.filter((q) => q.kind === "choice").map((q) => q.id);
  let p = emptyProgress();
  ids.forEach((id, i) => (p = recordAnswer(p, id, i > 1, "2027-01-05", 1_798_000_000_000 + i)));
  p = { ...p, courses: { "cyber-security": { lessons: {}, tests: { "basics-quiz": { correct: 6, total: 8, at: 1 } }, runs: {}, last: "basics-quiz" } } };
  await openAt("#/progress", p);
  await waitFor(() => screen.getByText(`2 of ${ids.length} answered questions missed`));
  click(`Practice ${unit.title}`);
  expect(heading()).toBe(`Practice: ${unit.title}`);
  click(/^Answer \d+ questions$/);
  expect(ids.slice(0, 2)).toContain(answerShown(true));
  expect(saved().courses["cyber-security"]!.last).toBe("basics-quiz");
});
