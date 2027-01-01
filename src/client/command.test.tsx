// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CommandBody } from "../content/types.js";
import type { Course } from "../content/courses/types.js";
import { answerRun, openInRun, runOf, startRun } from "../shared/course.js";
import { emptyProgress, openAfter, readProgress, type OpenQuestion, type Picked } from "../shared/daily.js";
import { forAccount } from "../shared/merge.js";
import { QuestionCard } from "./QuestionCard.js";

const question: CommandBody = {
  id: "c/x-1/1", kind: "command", difficulty: 1, prompt: "List all files, also the hidden ones, with details.",
  accept: ["ls -la"], output: "total 4\n-rw-r--r-- 1 ana ana 12 May 4 10:12 .profile", explanation: "`-l` shows details and `-a` shows hidden files.",
};
const answers: [boolean, Picked | undefined][] = [];

function Card() {
  const [open, setOpen] = useState<OpenQuestion | undefined>();
  return (
    <QuestionCard question={question} day="2027-01-05" where="Question 1" open={open} onOpen={setOpen}
      onAnswer={(id, correct, pick) => {
        answers.push([correct, pick]);
        setOpen(openAfter(id, pick));
      }}
    />
  );
}
const input = () => screen.getByRole("textbox", { name: "Your command" }) as HTMLInputElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const check = () => fireEvent.click(screen.getByRole("button", { name: "Check my command" }));

afterEach(() => {
  cleanup();
  answers.length = 0;
});

describe("a command to type", () => {
  it("keeps phones from correcting what is typed", () => {
    render(<Card />);
    const on = (name: string) => input().getAttribute(name);
    expect([on("autocapitalize"), on("autocorrect"), on("autocomplete"), on("spellcheck")]).toEqual(["none", "off", "off", "false"]);
  });

  it("accepts another correct form, and shows the output and the explanation", () => {
    render(<Card />);
    type("  ls  -a -l ");
    fireEvent.submit(input().form!);
    expect(answers).toEqual([[true, { picked: 0, text: "  ls  -a -l " }]]);
    expect(screen.getByText("Correct")).toBeTruthy();
    expect(screen.getByText("Another way to write it")).toBeTruthy();
    expect(screen.getByText(/\.profile/)).toBeTruthy();
    expect(screen.getByText(/shows hidden files/)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^next/i }));
  });

  it("shows what was typed next to what works when it is wrong", () => {
    render(<Card />);
    type("ls -l");
    check();
    expect(answers[0]![0]).toBe(false);
    expect(screen.getByText("ls -l")).toBeTruthy();
    expect(screen.getByText("This works")).toBeTruthy();
    expect(screen.getByText("ls -la")).toBeTruthy();
  });

  it("does not count half a command as an answer", () => {
    render(<Card />);
    check();
    expect(screen.getByRole("alert").textContent).toBe("Type a command first.");
    type("ls '");
    expect(screen.getByRole("alert").textContent).toBe("");
    check();
    expect(screen.getByRole("alert").textContent).toMatch(/quote is not closed/);
    expect(answers).toEqual([]);
  });

  it("puts a sign where the cursor is", () => {
    render(<Card />);
    type("ls la");
    input().setSelectionRange(3, 3);
    fireEvent.click(screen.getByRole("button", { name: "-" }));
    expect(input().value).toBe("ls -la");
    expect(input().selectionStart).toBe(4);
  });

  it("survives a reload with its feedback, and never sends the typed text to the account", () => {
    const quiz = { id: "x-quiz", title: "Quiz", body: [], questions: [] };
    const course: Course = { id: "c", title: "C", units: [{ id: "x", title: "X", level: "Beginner", summary: "", lessons: [{ id: "x-1", title: "L", body: [], sources: [], questions: [question] }], quiz }], finals: [] };
    let p = startRun(emptyProgress(), "c", "x-1", [question.id], "2027-01-05");
    p = openInRun(p, "c", "x-1", { id: question.id, text: "ls secret" });
    p = answerRun(p, course, "x-1", question.id, false, "2027-01-05", { picked: 0, text: "ls secret" });
    const read = readProgress(JSON.parse(JSON.stringify(p)))!;
    expect(read.damaged).toBe(false);
    expect(runOf(read.progress.courses.c!, "x-1", new Map([[question.id, question]]))!.open).toEqual({ id: question.id, picked: 0, text: "ls secret" });
    expect(JSON.stringify(forAccount(p, Date.UTC(2027, 1, 1)))).not.toContain("secret");
  });
});
