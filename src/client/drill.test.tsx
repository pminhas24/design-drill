// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { linux } from "../content/courses/linux/index.js";
import { emptyProgress, recordAnswer, type Progress } from "../shared/daily.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const DAY = "2027-01-05";
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const all = linux.units.flatMap((u) => u.lessons.flatMap((l) => l.questions));

function learner(lessons: string[], day = DAY): Progress {
  let p = emptyProgress();
  for (const q of all.filter((q) => lessons.includes(q.id.split("/")[1]!))) p = recordAnswer(p, q.id, true, "2027-01-04", 1_798_000_000_000);
  return { ...p, courses: { linux: { lessons: Object.fromEntries(lessons.map((l) => [l, 1])), tests: {}, runs: {}, last: lessons.at(-1)! } }, session: { day, ids: ["caching-1", "caching-2"], results: {} } };
}
const open = (p?: object) => {
  if (p) localStorage.setItem(KEY, JSON.stringify(p));
  cleanup();
  render(<App />);
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2027, 0, 5, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("asks a learner about their course, keeps the place through a reload, and finishes the day", async () => {
  open(learner(["start-1", "start-2"]));
  await waitFor(() => screen.getByText(/Today: Linux and the Command Line\./));
  const { ids } = saved().session!;
  expect(ids).toHaveLength(5);
  expect(ids.every((id) => id.startsWith("linux/start-"))).toBe(true);
  click("Start today's drill");
  for (const [i, id] of ids.entries()) {
    const q = all.find((x) => x.id === id)!;
    await waitFor(() => screen.getByText(new RegExp(`^Question ${i + 1} of 5, `)));
    if (q.kind === "choice") fireEvent.click(document.querySelector(".choices button")!);
    else {
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "ls" } });
      click(/check/i);
    }
    expect(saved().session!.results).toHaveProperty([id]);
    open();
    await waitFor(() => screen.getByRole("button", { name: /^next/i }));
    expect(saved().session!.ids).toEqual(ids);
    click(/^next/i);
  }
  expect(document.querySelector(".score")!.textContent).toMatch(/of 5$/);
  expect(saved().streak).toEqual({ count: 1, lastDay: DAY });
});

it("lets the person choose the subjects, and changes a drill nobody has begun at once", async () => {
  open();
  expect(screen.getByText(/Five system design questions a day/)).toBeTruthy();
  click("Choose subjects");
  fireEvent.click(screen.getByRole("radio", { name: /Let me choose/ }));
  const box = (name: RegExp) => screen.getByRole<HTMLInputElement>("checkbox", { name });
  expect(box(/System design drill/).disabled).toBe(true);
  fireEvent.click(box(/Linux/));
  fireEvent.click(box(/System design drill/));
  expect(saved().drill!.subjects).toEqual(["linux"]);
  click("Back to the drill");
  await waitFor(() => screen.getByText(/Today: Linux and the Command Line\./));
  expect(saved().session!.ids.every((id) => id.startsWith("linux/"))).toBe(true);
  click("Choose subjects");
  fireEvent.click(screen.getByRole("radio", { name: /Choose for me/ }));
  click("Back to the drill");
  await waitFor(() => screen.getByText(/Five system design questions a day/));
});

it("leaves a drill that is under way as it is, and says so", async () => {
  const p = learner(["start-1", "start-2"]);
  open({ ...p, session: { ...p.session!, results: { "caching-1": true } } });
  await waitFor(() => screen.getByText(/answered 1 of 2/));
  click("Choose subjects");
  fireEvent.click(screen.getByRole("radio", { name: /Let me choose/ }));
  expect(screen.getByRole("status").textContent).toMatch(/stays as it is/);
  click("Back to the drill");
  expect(saved().session!.ids).toEqual(["caching-1", "caching-2"]);
});
