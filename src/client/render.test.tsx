import { it, expect } from "vitest";

// Smoke test: every screen renders without throwing, with no browser storage available.
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { App } from "./App.js";
import { QuestionCard } from "./QuestionCard.js";
import { QUESTIONS } from "../content/questions.js";
it("renders the home screen and every question", () => {
  const html = renderToString(createElement(App));
  expect(html).toContain("Pick a course to start");
  for (const q of QUESTIONS) {
    const h = renderToString(createElement(QuestionCard, { question: q, day: "2027-01-05", where: "Question 1 of 5", onAnswer: () => {}, onOpen: () => {} }));
    expect(h).toContain("Question 1 of 5");
  }
});
