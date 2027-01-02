// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { itemsOf } from "../content/courses/types.js";
import { linux } from "../content/courses/linux/index.js";
import { emptyProgress, type Progress } from "../shared/daily.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const lab = (id: string) => saved().courses.linux!.labs![id]!;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const line = () => screen.getByLabelText(/\$$/) as HTMLInputElement;
const log = () => screen.getByRole("log").textContent!;
function type(text: string) {
  fireEvent.change(line(), { target: { value: text } });
  fireEvent.submit(line().form!);
}
async function open(id: string) {
  location.hash = `#/courses/linux/${id}`;
  render(<App />);
  await screen.findByRole("log", {}, { timeout: 5000 });
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  location.hash = "";
});

describe("a lab", () => {
  it("checks the result, saves the work, and is done", async () => {
    await open("lab-lost-recording");
    click("Check my work");
    expect(document.querySelector(".said")!.textContent).toBe("on-air is still empty.");
    type("find ~ -name '*interview*.mp3' -not -empty");
    expect(log()).toContain("/home/noor/recordings/2026/march/week1/interview-baker.mp3");
    // A change takes the old result away.
    expect(screen.queryByText(/of 3 done/)).toBeNull();
    type("cp recordings/2026/march/week1/interview-baker.mp3 on-air/");
    expect(lab("lab-lost-recording").work).toHaveLength(2);
    expect(screen.queryByText("What to remember")).toBeNull();
    click("Check my work");
    expect(screen.getByText("All done. Well solved!")).toBeTruthy();
    expect(screen.getByText("What to remember")).toBeTruthy();
    expect(lab("lab-lost-recording").done).toBeGreaterThan(0);
    expect(log()).toContain("cp recordings");
  });

  it("goes on after a reload where it was left", async () => {
    await open("lab-lost-recording");
    type("cd recordings");
    type("ls");
    cleanup();
    await open("lab-lost-recording");
    expect(line().labels![0]!.textContent).toBe("noor@studio:~/recordings$");
    expect(log()).toContain("2026");
  });

  it("opens hints one at a time, then the solution", async () => {
    await open("lab-lost-recording");
    const all = linux.labs!.find((l) => l.id === "lab-lost-recording")!;
    expect(screen.queryByText(/walks through all folders/)).toBeNull();
    click("Show a hint");
    expect(document.querySelectorAll(".hints li")).toHaveLength(1);
    for (let i = 1; i < all.hints.length; i++) click(/^Show another hint/);
    expect(document.querySelectorAll(".hints li")).toHaveLength(all.hints.length);
    expect(screen.queryByRole("button", { name: /hint/ })).toBeNull();
    expect(document.querySelector(".solution")).toBeNull();
    click("Show solution");
    expect(document.querySelectorAll(".solution li")).toHaveLength(all.solution.length);
    expect(lab("lab-lost-recording")).toMatchObject({ hints: all.hints.length, solution: true });
  });

  it("starts over, and stays done", async () => {
    await open("lab-full-disk");
    type("sudo truncate -s 0 /srv/studio/logs/debug.log");
    click("Check my work");
    click("Start over");
    click("Start over");
    expect(log()).not.toContain("truncate");
    expect(screen.queryByText("What to remember")).toBeNull();
    expect(lab("lab-full-disk")).toMatchObject({ work: [], hints: 0 });
    expect(lab("lab-full-disk").done).toBeGreaterThan(0);
  });

  it("edits a file with nano", async () => {
    await open("lab-backup-script");
    type("nano backup.sh");
    const box = screen.getByLabelText("New file: backup.sh") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "#!/bin/bash\nmkdir -p backups\ntar -czf backups/shows.tar.gz shows" } });
    click("Save and close");
    expect(log()).toContain("[ Wrote 3 lines ]");
    type("nano backup.sh");
    expect((screen.getByLabelText("File: backup.sh") as HTMLTextAreaElement).value).toContain("mkdir -p backups");
    click("Close without saving");
    expect(lab("lab-backup-script").work).toHaveLength(1);
    type("chmod +x backup.sh");
    click("Check my work");
    expect(screen.getByText("All done. Well solved!")).toBeTruthy();
  });

  it("completes names with Tab, and lets Tab go on when nothing is typed", async () => {
    await open("lab-lost-recording");
    expect(fireEvent.keyDown(line(), { key: "Tab" })).toBe(true);
    fireEvent.change(line(), { target: { value: "ls rec" } });
    line().setSelectionRange(6, 6);
    expect(fireEvent.keyDown(line(), { key: "Tab" })).toBe(false);
    expect(line().value).toBe("ls recordings/");
    expect(fireEvent.keyDown(line(), { key: "Tab", shiftKey: true })).toBe(true);
    type("pwd");
    fireEvent.keyDown(line(), { key: "ArrowUp" });
    expect(line().value).toBe("pwd");
  });

  it("is listed in its course, and changes nothing for a finished course", async () => {
    const done: Progress = { ...emptyProgress(), courses: { linux: { lessons: Object.fromEntries(linux.units.flatMap((u) => u.lessons.map((l) => [l.id, 1]))), tests: Object.fromEntries(itemsOf(linux).filter((i) => !/-\d+$/.test(i.id)).map((i) => [i.id, { correct: 1, total: 1, at: 1 }])), runs: {}, last: "capstone" } } };
    localStorage.setItem(KEY, JSON.stringify(done));
    location.hash = "#/courses/linux";
    render(<App />);
    await screen.findByText("You have finished every lesson and test. Come back to keep it fresh.", {}, { timeout: 5000 });
    const list = screen.getByRole("heading", { name: "Labs" }).parentElement!;
    expect(within(list).getAllByRole("link")).toHaveLength(linux.labs!.length);
    fireEvent.click(within(list).getByRole("link", { name: /Find the lost recording/ }));
    await screen.findByRole("log");
    type("ls");
    click("Back to Linux and the Command Line");
    await waitFor(() => expect(screen.getByText("Started")).toBeTruthy());
    expect(screen.getByText("You have finished every lesson and test. Come back to keep it fresh.")).toBeTruthy();
    expect(saved().streak).toEqual({ count: 0, lastDay: null });
  });
});

describe("a lab of choices", () => {
  const at = async (id: string) => {
    location.hash = `#/courses/cyber-security/${id}`;
    render(<App />);
    await screen.findByRole("button", { name: "Check my work" }, { timeout: 5000 });
  };
  const kept = (id: string) => saved().courses["cyber-security"]!.labs![id]!;

  it("shows at once what a choice leads to, keeps one value for each field, and survives a reload", async () => {
    await at("lab-unsafe-search");
    expect(screen.getByText(/the browser runs it/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Remove the word/));
    fireEvent.click(screen.getByLabelText(/Put it in as text/));
    expect(screen.getByText(/the page shows the signs as they are/)).toBeTruthy();
    expect(kept("lab-unsafe-search").work).toEqual(["output=text"]);
    cleanup();
    await at("lab-unsafe-search");
    expect((screen.getByLabelText(/Put it in as text/) as HTMLInputElement).checked).toBe(true);
  });

  it("moves steps with buttons that keep the focus, and stops at the ends", async () => {
    await at("lab-leaked-key");
    const up = () => button("Move up: Make the old key invalid");
    up().focus();
    for (let i = 0; i < 8; i++) fireEvent.click(up());
    expect(document.activeElement).toBe(up());
    expect(up().getAttribute("aria-disabled")).toBe("true");
    expect(kept("lab-leaked-key").work).toEqual(["steps=revoke,clean,scan,switch,log,newkey"]);
  });
});

describe("a lab of parts to connect", () => {
  const at = async () => {
    location.hash = "#/courses/system-design/lab-growing-shop";
    render(<App />);
    await screen.findByRole("button", { name: "Check my work" }, { timeout: 5000 });
  };
  const work = () => saved().courses["system-design"]!.labs!["lab-growing-shop"]!.work;
  const part = (name: RegExp) => within(screen.getByRole("group", { name: "Your design" })).getByRole("button", { name });

  it("adds, connects and removes parts with buttons only, and keeps the design", async () => {
    await at();
    fireEvent.click(part(/^Add:\s*Load balancer/));
    fireEvent.click(screen.getByLabelText("Visitors"));
    fireEvent.click(screen.getByLabelText("Web server"));
    fireEvent.click(part(/^Web server/));
    fireEvent.click(button("One more"));
    fireEvent.click(button("One more"));
    fireEvent.click(screen.getByLabelText("Visitors"));
    expect(work()).toEqual(["design lb server*3 db server>db users>lb lb>server"]);
    fireEvent.click(button("Check my work"));
    expect(screen.getByText("All done. Well solved!")).toBeTruthy();
    cleanup();
    await at();
    fireEvent.click(part(/^Load balancer/));
    fireEvent.click(button("Remove"));
    expect(work()).toEqual(["design server*3 db server>db"]);
    expect(document.activeElement).toBe(part(/^Add:\s*Load balancer/));
  });

  it("shows what more traffic and a failed part do, without saving either", async () => {
    await at();
    expect(screen.getByText(/all of 500 a second/)).toBeTruthy();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "3" } });
    expect(screen.getByText(/only 64\.1% of 1,500 a second/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Let a part fail"), { target: { value: "db" } });
    expect(screen.getByText(/none of 1,500 a second/)).toBeTruthy();
    expect(saved().courses["system-design"]?.labs).toBeUndefined();
  });
});
