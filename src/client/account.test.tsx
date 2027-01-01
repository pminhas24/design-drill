// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { AccountStatus, SignInStart } from "../shared/account.js";
import { emptyProgress } from "../shared/daily.js";
import { App } from "./App.js";

const PROGRESS = "design-drill:progress:v1";
const NAME = "Sign in with publik";
type On = Extract<AccountStatus, { enabled: true }>;
const out: On = { enabled: true, required: false, state: "signed_out", handle: null, usage: true, sync: false };
const signedIn: On = { ...out, state: "signed_in", handle: "sam" };
const start: SignInStart = {
  state: "sign_in",
  embedUrl: "https://publikhq.com/embed/claim/abc",
  claimUrl: "https://publikhq.com/claim/abc",
  scriptUrl: "https://publikhq.com/embed.js",
};

/** The server's answers. A function may change them; "fail" is a request that never arrives. */
let answers: { status: AccountStatus | "fail"; start: SignInStart | "fail"; signOut: "ok" | "fail" };
let calls: { path: string; body: unknown }[];
let frame: ReturnType<typeof vi.fn<(o: { embedUrl: string }) => Promise<{ signedIn: boolean }>>>;

beforeEach(() => {
  localStorage.clear();
  calls = [];
  answers = { status: out, start, signOut: "ok" };
  frame = vi.fn(async () => ({ signedIn: false }));
  window.Publik = { signIn: frame };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const path = url.replace("/api/publik/", "");
    const body = init?.body ? (JSON.parse(String(init.body)) as { on?: boolean }) : undefined;
    calls.push({ path, body });
    const answer =
      path === "status" ? answers.status
      : path === "sign-in" ? answers.start
      : path === "usage" ? { ...(answers.status as On), usage: body!.on! }
      : answers.signOut === "ok" ? { ok: true } : "fail";
    if (answer === "fail") throw new TypeError("offline");
    return Response.json(answer, { status: "state" in answer && answer.state === "too_many" ? 429 : 200 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete window.Publik;
  document.head.querySelectorAll('meta[name="publik-sign-in"], script').forEach((m) => m.remove());
});

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const open = async () => {
  render(<App />);
  await settle();
};
const button = (name: string | RegExp) => screen.queryByRole("button", { name });
const comeBack = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));

describe("optional sign-in", () => {
  it("shows nothing until sign-in is set up", async () => {
    answers.status = { enabled: false };
    await open();
    expect(button(NAME)).toBeNull();
    expect(button("Start today's drill")).not.toBeNull();
  });

  it("leaves the drill open when the server cannot be reached", async () => {
    answers.status = "fail";
    await open();
    expect(button("Start today's drill")).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("signs in through the frame and shows the handle", async () => {
    await open();
    frame.mockImplementation(async () => {
      answers.status = signedIn;
      return { signedIn: true };
    });
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(screen.getByText("Signed in with publik as @sam.")).toBeTruthy());
    expect(frame).toHaveBeenCalledWith({ embedUrl: start.embedUrl });
    expect(button(NAME)).toBeNull();
  });

  it("says so when the sign-in is cancelled, and lets you try again", async () => {
    await open();
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(screen.getByText(/You are not signed in/)).toBeTruthy());
    expect((button(NAME) as HTMLButtonElement).disabled).toBe(false);
    expect(button("Start today's drill")).not.toBeNull();
  });

  it("says how long to wait after too many attempts", async () => {
    answers.start = { state: "too_many" };
    await open();
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(screen.getByText(/Wait 15 minutes, then try again/)).toBeTruthy());
    expect(frame).not.toHaveBeenCalled();
  });

  it("says so when publik is not reachable", async () => {
    answers.start = { state: "unreachable" };
    await open();
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(screen.getByText(/publik is not reachable\. Check your connection\./)).toBeTruthy());
  });

  it("signs out, explains that publik may still show the link, and keeps progress", async () => {
    answers.status = signedIn;
    await open();
    const before = localStorage.getItem(PROGRESS);
    fireEvent.click(button("Sign out")!);
    await waitFor(() => expect(screen.getByText(/publik may still show/)).toBeTruthy());
    expect(button(NAME)).not.toBeNull();
    expect(localStorage.getItem(PROGRESS)).toBe(before);
  });

  it("stays signed in on screen when signing out fails", async () => {
    answers.status = signedIn;
    answers.signOut = "fail";
    await open();
    fireEvent.click(button("Sign out")!);
    await waitFor(() => expect(screen.getByText(/Could not sign out/)).toBeTruthy());
    expect(button("Sign out")).not.toBeNull();
  });

  it("explains an expired session in the middle of a drill without closing the question", async () => {
    answers.status = signedIn;
    await open();
    fireEvent.click(button("Start today's drill")!);
    const question = screen.getByText(/^Question 1 of/).textContent;
    const focused = document.activeElement;
    answers.status = { ...out, state: "expired" };
    await comeBack();
    expect(screen.getByText(/Your publik session ended/)).toBeTruthy();
    expect(screen.getByText(question!)).toBeTruthy();
    expect(document.activeElement).toBe(focused);
    // The server says "expired" once. The explanation stays.
    answers.status = out;
    await comeBack();
    expect(screen.getByText(/Your publik session ended/)).toBeTruthy();
  });

  it("does not sign anyone out on screen when a later check fails", async () => {
    answers.status = signedIn;
    await open();
    answers.status = "fail";
    await comeBack();
    expect(screen.getByText("Signed in with publik as @sam.")).toBeTruthy();
  });

  it("does not answer the question behind the sign-in frame", async () => {
    await open();
    fireEvent.click(button("Start today's drill")!);
    const before = localStorage.getItem(PROGRESS);
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const close = document.body.appendChild(dialog).appendChild(document.createElement("button"));
    fireEvent.keyDown(close, { key: "1" });
    dialog.remove();
    expect(localStorage.getItem(PROGRESS)).toBe(before);
  });

  it("keeps progress saved before sign-in existed", async () => {
    const old = { ...emptyProgress(), attempts: { "caching-1": { box: 1, due: "2027-01-02", lastCorrect: true } } };
    localStorage.setItem(PROGRESS, JSON.stringify(old));
    const kept = () => Object.keys(JSON.parse(localStorage.getItem(PROGRESS)!).attempts);
    await open();
    frame.mockImplementation(async () => ((answers.status = signedIn), { signedIn: true }));
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(button("Sign out")).not.toBeNull());
    fireEvent.click(button("Sign out")!);
    await waitFor(() => expect(button(NAME)).not.toBeNull());
    expect(kept()).toEqual(["caching-1"]);
  });
});

describe("usage counting", () => {
  const box = () => screen.queryByRole("checkbox", { name: /usage counts/ }) as HTMLInputElement | null;

  it("is explained beside the sign-in button, and can be switched off before signing in", async () => {
    await open();
    expect(screen.getByText(/tells publik that you opened the app/)).toBeTruthy();
    expect(box()!.checked).toBe(true);
    fireEvent.click(box()!);
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(calls.find((c) => c.path === "sign-in")?.body).toEqual({ usage: false }));
  });

  it("remembers the choice for the next visit", async () => {
    await open();
    fireEvent.click(box()!);
    cleanup();
    await open();
    expect(box()!.checked).toBe(false);
  });

  it("can be switched off while signed in", async () => {
    answers.status = signedIn;
    await open();
    fireEvent.click(box()!);
    await waitFor(() => expect(calls.find((c) => c.path === "usage")?.body).toEqual({ on: false }));
    await waitFor(() => expect(box()!.checked).toBe(false));
  });

  it("has no switch when the server never counts", async () => {
    answers.status = { ...out, usage: null };
    await open();
    expect(box()).toBeNull();
    expect(screen.queryByText(/tells publik/)).toBeNull();
  });
});

describe("required sign-in", () => {
  const mark = () => {
    const meta = document.createElement("meta");
    meta.name = "publik-sign-in";
    meta.content = "required";
    document.head.append(meta);
  };

  it("keeps the drill and progress closed until someone signs in", async () => {
    mark();
    answers.status = { ...out, required: true };
    await open();
    expect(button("Start today's drill")).toBeNull();
    expect(button("Progress")).toBeNull();
    frame.mockImplementation(async () => ((answers.status = { ...signedIn, required: true }), { signedIn: true }));
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    fireEvent.click(button(NAME)!);
    await waitFor(() => expect(button("Start today's drill")).not.toBeNull());
    // The message is at the bottom of the drill. Focusing it must not scroll the person past the start.
    await waitFor(() => expect(document.activeElement!.textContent).toBe("You are signed in."));
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    focus.mockRestore();
  });

  it("closes the drill again on sign-out, also halfway through a question", async () => {
    mark();
    answers.status = { ...signedIn, required: true };
    await open();
    await waitFor(() => expect(button("Start today's drill")).not.toBeNull());
    fireEvent.click(button("Start today's drill")!);
    fireEvent.click(button("Sign out")!);
    await waitFor(() => expect(button(NAME)).not.toBeNull());
    expect(document.querySelector("main")!.className).toBe("shell locked");
    expect(button("Progress")).toBeNull();
  });

  it("opens at once for someone who was signed in at the last visit, also without a connection", async () => {
    mark();
    answers.status = { ...signedIn, required: true };
    await open();
    cleanup();
    answers.status = "fail";
    render(<App />);
    expect(button("Start today's drill")).not.toBeNull();
    await settle();
    expect(button("Start today's drill")).not.toBeNull();
    expect(screen.getByText("Signed in with publik as @sam.")).toBeTruthy();
  });

  it("closes again as soon as the server says that the sign-in is over, and stays closed without a connection", async () => {
    mark();
    answers.status = { ...signedIn, required: true };
    await open();
    cleanup();
    answers.status = { ...out, required: true, state: "expired" };
    await open();
    expect(button("Start today's drill")).toBeNull();
    cleanup();
    answers.status = "fail";
    await open();
    expect(button("Start today's drill")).toBeNull();
  });

  it("asks for a sign-in after signing out, also without a connection", async () => {
    mark();
    answers.status = { ...signedIn, required: true };
    await open();
    fireEvent.click(button("Sign out")!);
    await waitFor(() => expect(button(NAME)).not.toBeNull());
    cleanup();
    answers.status = "fail";
    await open();
    expect(button("Start today's drill")).toBeNull();
    expect(button("Retry")).not.toBeNull();
  });

  it("does not open when the server cannot be reached, and offers Retry", async () => {
    mark();
    answers.status = "fail";
    await open();
    expect(button("Start today's drill")).toBeNull();
    answers.status = { ...signedIn, required: true };
    fireEvent.click(button("Retry")!);
    await waitFor(() => expect(button("Start today's drill")).not.toBeNull());
  });
});
