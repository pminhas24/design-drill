// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "../content/questions.js";
import { emptyProgress } from "../shared/daily.js";
import { App } from "./App.js";

const IDS = ["caching-1", "caching-4", "storage-1", "messaging-1", "networking-1"];
let sent: { url: string; init: RequestInit }[];
let answer: object;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 5, 12) });
  localStorage.setItem("design-drill:progress:v1", JSON.stringify({ ...emptyProgress(), session: { day: "2027-01-05", ids: IDS, results: {} } }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  sent = [];
  answer = { ok: true, statusPath: "/reports/test" };
  // Nothing here may reach publik: a report goes to people.
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    if (url.startsWith("/api/publik/")) return Response.json({ enabled: false });
    sent.push({ url, init });
    return Response.json(answer);
  });
});
afterEach(() => {
  PublikReport.closeReport();
  PublikReport.mount({ target: null, slug: "" });
  cleanup();
  document.head.querySelectorAll("meta").forEach((m) => m.remove());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const buttons = () => [...document.querySelectorAll(".top publik-report")].map((h) => h.shadowRoot!.querySelector("button")!);
const dialog = () => document.querySelector("body > publik-report")?.shadowRoot?.querySelector("dialog") ?? null;
const listed = () => PublikReport.mount({ target: null, slug: "design-drill" });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function write(text: string) {
  fireEvent.click(buttons()[0]!);
  fireEvent.input(dialog()!.querySelector("textarea")!, { target: { value: text } });
  fireEvent.click(dialog()!.querySelector("footer button")!);
}
const problem = () => dialog()!.querySelector("[role=alert]")!.textContent;

describe("the bug button", () => {
  it("is once in the header of every screen, left of the Progress button, for people who are signed out", () => {
    render(<App />);
    const check = () => {
      expect(buttons()).toHaveLength(1);
      expect(buttons()[0]!.getAttribute("aria-label")).toBe("Report a Bug");
      expect(document.querySelector(".top .bug")!.nextElementSibling!.classList).toContain("nav");
    };
    check();
    click("Progress");
    check();
    click("Back to drill");
    click("Start today's drill");
    check();
  });

  it("is there before a required sign-in", () => {
    const meta = document.createElement("meta");
    meta.name = "publik-sign-in";
    meta.content = "required";
    document.head.append(meta);
    render(<App />);
    expect(screen.queryByRole("button", { name: "Progress" })).toBeNull();
    expect(buttons()).toHaveLength(1);
  });

  it("does not move on to the next question when Enter opens it", () => {
    render(<App />);
    click("Start today's drill");
    const q = QUESTIONS.find((x) => x.id === "caching-1")!;
    if (q.kind !== "choice") throw new Error("expected choices");
    fireEvent.click(screen.getByText(q.choices[0]!));
    fireEvent.keyDown(buttons()[0]!, { key: "Enter", bubbles: true, composed: true });
    expect(screen.getByText(/^Question 1 of 5/)).toBeTruthy();
  });

  it("opens the page, and keeps the text when it is closed", () => {
    render(<App />);
    fireEvent.click(buttons()[0]!);
    fireEvent.input(dialog()!.querySelector("textarea")!, { target: { value: "The third choice is cut off" } });
    fireEvent.click(dialog()!.querySelector("[aria-label=Close]")!);
    expect(dialog()).toBeNull();
    fireEvent.click(buttons()[0]!);
    expect(dialog()!.querySelector("textarea")!.value).toBe("The third choice is cut off");
  });

  it("sends what the page shows to publik, with the screens opened but no answers or progress", async () => {
    render(<App />);
    listed();
    click("Start today's drill");
    write("The third choice is cut off");
    await waitFor(() => expect(dialog()!.textContent).toContain("Report sent"));
    expect(sent.map((s) => s.url)).toEqual(["https://publikhq.com/api/report"]);
    expect(sent[0]!.init.credentials).toBe("omit");
    const form = Object.fromEntries(sent[0]!.init.body as FormData);
    expect(form).toMatchObject({ appSlug: "design-drill", surface: "in_app", platform: "web", appVersion: "0.1.0" });
    expect(form.description).toMatch(/^The third choice is cut off\r\n\r\nDesign Drill 0\.1\.0 on .*\r\nPages: .*start > question$/);
  });

  it("says so, and contacts nobody, until the app is listed", async () => {
    render(<App />);
    write("The third choice is cut off");
    await waitFor(() => expect(problem()).toMatch(/cannot take reports yet.*Your text stays here/));
    expect(sent).toEqual([]);
  });

  it("says the same while the listing is not live", async () => {
    render(<App />);
    listed();
    answer = { ok: false, error: "invalid_app" };
    write("The third choice is cut off");
    await waitFor(() => expect(problem()).toMatch(/cannot take reports yet/));
  });
});
