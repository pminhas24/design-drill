// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { cyberSecurity } from "../content/courses/cyber-security/index.js";
import { systemDesign } from "../content/courses/system-design/index.js";
import { itemsOf } from "../content/courses/types.js";
import { QUESTIONS } from "../content/questions.js";
import type { QuestionBody } from "../content/types.js";
import { emptyProgress, type Progress } from "../shared/daily.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const DAY = "2027-01-05";
const IDS = ["caching-1", "caching-4", "storage-1", "messaging-1", "networking-1"];
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const course = () => saved().courses["cyber-security"]!;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const key = (k: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key: k });
const heading = () => document.querySelector("h2")!.textContent;

/** Saved by the release before courses: no `courses`, and no times on the answers. */
const old = (results: Record<string, boolean>) => ({
  version: 1,
  attempts: { "caching-1": { box: 0, due: "2027-01-06", lastCorrect: true }, "caching-2": { box: 3, due: "2027-01-19", lastCorrect: true } },
  streak: { count: 12, lastDay: DAY },
  history: { [DAY]: { correct: 4, total: 5 } },
  session: { day: DAY, ids: IDS, results },
});
const finished = Object.fromEntries(IDS.map((id, i) => [id, i > 0]));
const seed = (p: object) => localStorage.setItem(KEY, JSON.stringify(p));

const all: QuestionBody[] = [...QUESTIONS, ...itemsOf(cyberSecurity).flatMap((i) => i.questions)];
/** Answers the question on screen. Returns its id. */
function answerShown(correct: boolean) {
  const q = all.find((x) => x.prompt === heading())!;
  if (q.kind === "choice") {
    fireEvent.click(screen.getByText(q.choices.find((_, i) => (i === q.answer) === correct)!));
    click(/^next/i);
  } else {
    click("Check my answer");
    click(correct ? "Yes, mostly" : "No, review it again");
  }
  return q.id;
}
async function openCourse() {
  click("Courses");
  click(/(Start|Open) Cyber Security/);
  await waitFor(() => expect(heading()).toBe("Cyber Security"));
}
const openLesson = (title: string) => fireEvent.click(screen.getByRole("link", { name: new RegExp(title), hidden: true }));
const back = () => act(async () => {
  history.back();
  await new Promise((r) => window.addEventListener("popstate", r, { once: true }));
});

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2027, 0, 5, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("extra practice", () => {
  it("is offered once the daily drill is done", () => {
    seed(old({ "caching-1": true }));
    render(<App />);
    expect(screen.queryByRole("button", { name: "Keep practicing" })).toBeNull();
  });

  it("goes on past the whole bank of a topic, and changes results but not the streak or the past days", () => {
    seed(old(finished));
    render(<App />);
    click("Keep practicing");
    click(/^Caching/);
    const size = QUESTIONS.filter((q) => q.topic === "caching").length;
    for (let i = 0; i < size + 2; i++) {
      expect(screen.getByText(`Extra question ${i + 1}, Caching`)).toBeTruthy();
      expect(answerShown(i !== 0)).toMatch(/^caching-/);
    }
    const p = saved();
    expect(Object.keys(p.attempts).filter((id) => id.startsWith("caching-"))).toHaveLength(size);
    expect({ streak: p.streak, history: p.history, session: p.session }).toEqual({ streak: old({}).streak, history: old({}).history, session: old(finished).session });
    click("Stop or change topic");
    expect(heading()).toBe(`${size + 1} of ${size + 2} right`);
    click("Back to today's result");
    expect(screen.getByText("4 of 5")).toBeTruthy();
  });

  it("works by keyboard", () => {
    seed(old(finished));
    render(<App />);
    click("Keep practicing");
    click("All topics");
    for (let i = 0; i < 12; i++) {
      const before = heading();
      if (screen.queryByRole("textbox")) {
        click("Check my answer");
        key("1");
      } else {
        key("2");
        expect(document.activeElement).toBe(button(/^next/i));
        click(/^next/i);
      }
      expect(heading()).not.toBe(before);
    }
  });
});

describe("glossary", () => {
  it("finds a term, opens its lesson, and is still there after Back", async () => {
    render(<App />);
    click("Courses");
    click("Look up a term in the glossary");
    const box = await waitFor(() => screen.getByRole("searchbox", { name: "Search the glossary" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/^\d{3} terms$/));
    fireEvent.change(box, { target: { value: "IDOR" } });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("1 term"));
    fireEvent.click(screen.getByRole("link", { name: "Lesson on IDOR, in Cyber Security" }));
    await waitFor(() => expect(heading()).toBe("Check every request, on the server"));
    await back();
    expect(heading()).toBe("Glossary");
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("IDOR");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "qqqq" } });
    await waitFor(() => expect(screen.getByText(/No term fits/)).toBeTruthy());
  });
});

describe("courses", () => {
  it("takes a person from the list through a lesson to the next one", async () => {
    render(<App />);
    await openCourse();
    expect(screen.getByText("First: What security protects")).toBeTruthy();
    click("Start");
    expect(heading()).toBe("What security protects");
    expect(screen.getByRole("link", { name: /OWASP/ }).getAttribute("href")).toMatch(/^https:/);
    click("Answer 3 questions");
    answerShown(true);
    const missed = answerShown(false);
    answerShown(true);
    // The missed one comes back until it is right, also twice in a row, and the score stays that of the first try.
    expect(screen.getByText("What security protects, a question you missed")).toBeTruthy();
    expect(answerShown(false)).toBe(missed);
    expect(document.activeElement).toBe(document.querySelector("h2"));
    expect(Object.keys(course().lessons)).toEqual([]);
    expect(answerShown(true)).toBe(missed);
    expect(screen.getByText("2 of 3")).toBeTruthy();
    expect(Object.keys(course().lessons)).toEqual(["basics-1"]);
    click("Next: Assets, threats, weaknesses and risk");
    expect(heading()).toBe("Assets, threats, weaknesses and risk");
  });

  it("lets any lesson be opened first, then continues from there", async () => {
    render(<App />);
    await openCourse();
    openLesson("Threat modeling in four questions");
    click("Answer 3 questions");
    for (let i = 0; i < 3; i++) answerShown(true);
    click("Back to Cyber Security");
    expect(screen.getByText("Next: Quiz: Security basics")).toBeTruthy();
    expect(screen.getByText(/^1 of \d+ done$/, { selector: ".panel p" })).toBeTruthy();
  });

  it("comes back to the same question after a reload, and picks up a lesson left half done", async () => {
    render(<App />);
    await openCourse();
    click("Start");
    click("Answer 3 questions");
    answerShown(true);
    const second = heading();
    key("1");
    const verdict = document.querySelector(".feedback h3")!.textContent;
    cleanup();
    render(<App />);
    await waitFor(() => expect(heading()).toBe(second));
    expect(document.querySelector(".feedback h3")!.textContent).toBe(verdict);
    click(/^next/i);
    click("Courses");
    click("Open Cyber Security");
    click("Continue");
    click("Keep going: 2 of 3 answered");
    expect(screen.getByText(/question 3 of 3/)).toBeTruthy();
  });

  it("mixes the answers of a question asked again on the same day, and keeps the order through a reload", async () => {
    const texts = () => [...document.querySelectorAll(".choice .text")].map((x) => x.textContent!);
    const q = () => all.find((x) => x.prompt === heading()) as Extract<QuestionBody, { kind: "choice" }>;
    const spot = () => texts().findIndex((t) => t === q().choices[q().answer]!.replaceAll("`", ""));
    const reload = async () => {
      const prompt = heading();
      cleanup();
      render(<App />);
      await waitFor(() => expect(heading()).toBeTruthy());
      const resume = screen.queryByRole("button", { name: /^(Keep going|Try the missed)/ }) ?? (await waitFor(() => document.querySelector("article button.primary, .choices button")!));
      if (resume.className.includes("primary")) fireEvent.click(resume);
      await waitFor(() => expect(heading()).toBe(prompt));
    };
    render(<App />);
    await openCourse();
    openLesson("Quiz: Security basics");
    const seen: number[] = [];
    for (let round = 0; round < 6; round++) {
      click(round === 0 ? "Answer 8 questions" : "Take it again");
      while (q().kind !== "choice") answerShown(true);
      const [order, at] = [texts(), spot()];
      if (round > 0) expect(at).not.toBe(seen.at(-1));
      seen.push(at);
      await reload();
      expect(texts()).toEqual(order);
      fireEvent.click(document.querySelectorAll(".choices button")[round % 4]!);
      expect(texts()).toEqual(order);
      await reload();
      expect(texts()).toEqual(order);
      click(/^next/i);
      while (!document.querySelector(".score")) answerShown(true);
      vi.setSystemTime(new Date(2027, 0, 5, 12, round + 1));
    }
  });

  it("comes back to missed questions after leaving a lesson", async () => {
    render(<App />);
    await openCourse();
    openLesson("What security protects");
    click("Answer 3 questions");
    const missed = answerShown(false);
    answerShown(true);
    answerShown(true);
    click("Courses");
    click("Open Cyber Security");
    click("Continue");
    click("Try the missed question again");
    expect(answerShown(true)).toBe(missed);
    expect(screen.getByText("2 of 3")).toBeTruthy();
    expect(Object.keys(course().lessons)).toEqual(["basics-1"]);
  });

  it("brings missed questions back in the course's review", async () => {
    render(<App />);
    await openCourse();
    openLesson("Quiz: Security basics");
    click("Answer 8 questions");
    const missed = answerShown(false);
    for (let i = 0; i < 7; i++) answerShown(true);
    click("Back to Cyber Security");
    click("Review now");
    click("Answer 1 question");
    expect(answerShown(true)).toBe(missed);
    expect(screen.getByText("1 of 1")).toBeTruthy();
    click("Back to Cyber Security");
    expect(screen.queryByRole("button", { name: "Review now" })).toBeNull();
  });

  it("leads from a lesson to one of another course", async () => {
    location.hash = "#/courses/networks/start-1";
    render(<App />);
    await waitFor(() => expect(heading()).toBe("Half a second after Enter"));
    fireEvent.click(screen.getByRole("link", { name: "Connecting: TCP, TLS and HTTP (System Design)" }));
    await waitFor(() => expect(heading()).toBe("Connecting: TCP, TLS and HTTP"));
    expect(location.hash).toBe("#/courses/system-design/start-3");
  });

  it("keeps the best quiz result", async () => {
    render(<App />);
    await openCourse();
    openLesson("Quiz: Security basics");
    click("Answer 8 questions");
    for (let i = 0; i < 8; i++) answerShown(i > 1);
    click("Take it again");
    for (let i = 0; i < 8; i++) answerShown(false);
    click("Back to Cyber Security");
    expect(screen.getByText("Best 6 of 8")).toBeTruthy();
  });

  it("follows the browser's Back button", async () => {
    render(<App />);
    await openCourse();
    openLesson("What security protects");
    await back();
    expect(heading()).toBe("Cyber Security");
    await back();
    expect(heading()).toBe("Courses");
    await back();
    expect(button("Start today's drill")).toBeTruthy();
  });

  it("explains an address that leads nowhere", async () => {
    history.replaceState(null, "", "#/courses/nothing");
    render(<App />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/no such course/));
    click("See all courses");
    expect(heading()).toBe("Courses");
  });

  it("leaves the daily drill, the streak and everything saved before as they were", async () => {
    const before = old({ "caching-1": true });
    seed(before);
    render(<App />);
    await openCourse();
    click("Start");
    click("Answer 3 questions");
    for (let i = 0; i < 3; i++) answerShown(true);
    const { courses, attempts, ...rest } = saved();
    const { attempts: oldAttempts, ...oldRest } = before;
    expect(rest).toEqual(oldRest);
    expect(attempts).toMatchObject(oldAttempts);
    expect(Object.keys(courses)).toEqual(["cyber-security"]);
    click("Drill");
    expect(screen.getByText(/answered 1 of 5/)).toBeTruthy();
  });

  it("keeps a drill question that a course asks too apart from the drill's own result", async () => {
    const id = "system-design/start-2/1";
    const shared = itemsOf(systemDesign).flatMap((i) => i.questions).find((q) => q.id === id)!;
    const drill = QUESTIONS.find((q) => q.prompt === shared.prompt)!;
    const result = { box: 2, due: "2027-01-12", lastCorrect: true };
    seed({ ...old({}), attempts: { [drill.id]: result } });
    render(<App />);
    click("Courses");
    click("Start System Design");
    await waitFor(() => expect(heading()).toBe("System Design"));
    openLesson("Names and addresses");
    click("Answer 3 questions");
    expect(heading()).toBe(shared.prompt);
    fireEvent.click(screen.getByText(shared.kind === "choice" ? shared.choices[1]! : ""));
    expect(saved().attempts[id]).toMatchObject({ lastCorrect: false });
    expect(saved().attempts[drill.id]).toEqual(result);
  });

  it("starts from nothing when there is no saved progress", () => {
    render(<App />);
    expect(saved()).toMatchObject({ ...emptyProgress(), session: expect.anything() });
  });
});
