// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Inline } from "./Blocks.js";
import { QuestionCard } from "./QuestionCard.js";

describe("marks in text", () => {
  it("shows code, bold and emphasis, and leaves stars inside code alone", () => {
    const { container } = render(<Inline text="Allow `read *` on **one** bucket, not *all*." />);
    expect(container.textContent).toBe("Allow read * on one bucket, not all.");
    expect(container.querySelector("code")!.textContent).toBe("read *");
    expect(container.querySelector("strong")!.textContent).toBe("one");
    expect(container.querySelector("em")!.textContent).toBe("all");
  });

  it("leaves a single star as it is", () => {
    const { container } = render(<Inline text="2 * 3 and 4 * 5" />);
    expect(container.textContent).toBe("2 * 3 and 4 * 5");
  });

  it("works in a question, its choices and its explanation", () => {
    const question = { id: "x-1", kind: "choice" as const, difficulty: 1 as const, prompt: "What does `GET` *mean*?", choices: ["`read`", "write"], answer: 0, explanation: "A `GET` should only **read**." };
    const { container } = render(<QuestionCard question={question} day="2027-01-01" where="Question 1" open={{ id: "x-1", picked: 0 }} onAnswer={() => {}} onOpen={() => {}} />);
    expect(screen.getByRole("heading", { name: "What does GET mean?" })).toBeTruthy();
    expect(container.textContent).not.toMatch(/[`*]/);
  });
});
