// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QUESTIONS } from "../content/questions.js";
import type { AiAnswer } from "../shared/ai.js";
import { dayKeyOf, emptyProgress } from "../shared/daily.js";
import { App } from "./App.js";

const PROGRESS = "design-drill:progress:v1";
const choice = QUESTIONS.find((q) => q.kind === "choice")!;
const written = QUESTIONS.find((q) => q.kind === "short")!;
const status = { enabled: true, required: true, state: "signed_in", handle: "sam", usage: null, sync: false };
const KEY = `sk-${"a".repeat(40)}`;

let signedIn: boolean;
let answer: AiAnswer | "fail";
let sent: Record<string, unknown>[];
let frame: ReturnType<typeof vi.fn<(o: { embedUrl: string }) => Promise<{ signedIn: boolean }>>>;

beforeEach(() => {
  localStorage.clear();
  signedIn = true;
  sent = [];
  answer = { state: "ok", kind: "explain", text: "Think of a library.\n\nIt is like `that`." };
  frame = vi.fn(async () => ({ signedIn: true }));
  window.Publik = { signIn: frame };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url === "/api/publik/status") return Response.json(signedIn ? status : { ...status, required: false, state: "signed_out" });
    if (url === "/api/ai/plan") return Response.json({ insideUrl: "https://publikhq.com/embed/plan/x", url: null, scriptUrl: "https://publikhq.com/embed.js" });
    if (url === "/api/publik/sign-out") return Response.json({ ok: true });
    sent.push(JSON.parse(String(init!.body)));
    if (answer === "fail") throw new TypeError("offline");
    return Response.json(answer);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete window.Publik;
});

const button = (name: string | RegExp) => screen.queryByRole("button", { name });
const press = (name: string | RegExp) => act(async () => void fireEvent.click(button(name)!));
const saved = () => localStorage.getItem(PROGRESS);

/** Opens the drill at one question. */
async function at(id: string, open?: object) {
  const other = QUESTIONS.find((q) => q.id !== id)!.id;
  localStorage.setItem(PROGRESS, JSON.stringify({ ...emptyProgress(), session: { day: dayKeyOf(new Date()), ids: [id, other], results: {}, open: { id, ...open } } }));
  render(<App />);
  await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
}
const answerChoice = () => press(/^1/);

describe("AI help", () => {
  it("is offered after the answer, says what goes where, and sends nothing until the button is pressed", async () => {
    await at(choice.id);
    expect(button("Explain it another way")).toBeNull();
    await answerChoice();
    expect(button("Explain it another way")).not.toBeNull();
    expect(button("Get feedback")).toBeNull();
    expect(document.querySelector(".ai")!.textContent).toMatch(/sends this question, its answer, its explanation and your pick to publik.*Nothing is sent until you press a button/);
    expect(sent).toEqual([]);
    await press("Explain it another way");
    expect(sent).toEqual([{ kind: "explain", id: choice.id, picked: expect.any(Number) }]);
    expect(screen.getByText("Think of a library.")).toBeTruthy();
    expect(screen.getByText(/Written by AI, so it can be wrong/)).toBeTruthy();
  });

  it("gives feedback on a written answer without changing the saved progress", async () => {
    answer = { state: "ok", kind: "feedback", feedback: { good: "Good part", missing: "Missing part", improve: "Better part" } };
    await at(written.id, { text: "My answer", revealed: true });
    const before = saved();
    await press("Get feedback");
    expect(sent).toEqual([{ kind: "feedback", id: written.id, text: "My answer" }]);
    for (const text of ["Good part", "Missing part", "Better part"]) expect(screen.getByText(text)).toBeTruthy();
    expect(saved()).toBe(before);
    // The person still judges the answer.
    expect(button("Yes, mostly")).not.toBeNull();
    expect(document.activeElement!.textContent).toBe("AI feedback");
    fireEvent.keyDown(document.activeElement!, { key: "1" });
    await waitFor(() => expect(JSON.parse(saved()!).session.results[written.id]).toBe(true));
  });

  it("offers no feedback on an empty answer, or on one that is too long to send", async () => {
    await at(written.id, { text: " ", revealed: true });
    expect(button("Get feedback")).toBeNull();
    cleanup();
    await at(written.id, { text: "x".repeat(4001), revealed: true });
    expect(button("Get feedback")).toBeNull();
    expect(screen.getByText(/answers of up to 4,000 characters/)).toBeTruthy();
  });

  it("leaves the question as it was when the AI cannot be reached", async () => {
    answer = "fail";
    await at(choice.id);
    await answerChoice();
    const before = saved();
    await press("Explain it another way");
    expect(screen.getByText(/The AI did not answer/)).toBeTruthy();
    expect(button("Explain it another way")).not.toBeNull();
    expect(saved()).toBe(before);
    await press(/^Next/);
    expect(screen.getByText(/^Question 2 of/)).toBeTruthy();
  });

  it("is not shown to someone who is not signed in", async () => {
    signedIn = false;
    await at(choice.id);
    await answerChoice();
    expect(button(/^Next/)).not.toBeNull();
    expect(button("Explain it another way")).toBeNull();
  });

  it("offers a plan inside the app, or an own key, when there is no credit", async () => {
    answer = { state: "no_credit", message: "You have no publik credit left.", why: "It runs on a paid model.", features: ["Explanations"] };
    await at(choice.id);
    await answerChoice();
    await press("Explain it another way");
    for (const text of ["You have no publik credit left.", /It runs on a paid model/, "Explanations"]) expect(screen.getByText(text)).toBeTruthy();
    await press("Get a plan");
    expect(frame).toHaveBeenCalledWith({ embedUrl: "https://publikhq.com/embed/plan/x" });
  });

  it("uses an own key from the account area, and forgets it on sign-out", async () => {
    await at(choice.id);
    await answerChoice();
    await press("Use my own key");
    fireEvent.change(screen.getByLabelText("API key"), { target: { value: "nope" } });
    await press("Save key");
    expect(screen.getByText("This does not look like an API key.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("API key"), { target: { value: KEY } });
    await press("Save key");
    expect(screen.getByText("AI help uses your own OpenAI key.")).toBeTruthy();
    expect(document.querySelector(".ai")!.textContent).toContain("to OpenAI with your own key");
    await press("Explain it another way");
    expect(sent[0]).toMatchObject({ own: { holder: "openai", key: KEY } });
    expect(saved()).not.toContain(KEY);
    await press("Sign out");
    await waitFor(() => expect(JSON.stringify({ ...localStorage })).not.toContain(KEY));
  });
});
