// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { emptyProgress, recordAnswer, type Progress } from "../shared/daily.js";
import { forAccount, mergeProgress } from "../shared/merge.js";
import type { SyncAnswer, SyncRequest } from "../shared/sync.js";
import { App } from "./App.js";

const KEY = "design-drill:progress:v1";
const DAY = "2027-01-05";
const IDS = ["caching-1", "caching-4", "storage-1", "messaging-1", "networking-1"];
const saved = () => JSON.parse(localStorage.getItem(KEY)!) as Progress;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const withAnswers = (...ids: string[]) => ids.reduce((p, id) => recordAnswer(p, id, true, DAY, 1000), emptyProgress());
const seed = (p: Progress) => localStorage.setItem(KEY, JSON.stringify(p));

/** The server, reduced to one person at a time. Its own tests are in src/server/progress.test.ts. */
let account: { id: string; epoch: number; progress: Progress; down: boolean };
let sent: SyncRequest[];
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2027, 0, 5, 12));
  account = { id: "sam", epoch: 0, progress: emptyProgress(), down: false };
  sent = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url === "/api/publik/status") return Response.json({ enabled: true, required: true, state: "signed_in", handle: "sam", usage: null, sync: true });
    if (account.down) return Response.json({}, { status: 503 });
    const say = (state: SyncAnswer["state"]) => Response.json({ state, account: account.id, epoch: account.epoch, progress: account.progress } satisfies SyncAnswer);
    if (url === "/api/progress/delete") {
      account = { ...account, epoch: account.epoch + 1, progress: emptyProgress() };
      return say("deleted");
    }
    const body = JSON.parse(String(init!.body)) as SyncRequest;
    sent.push(body);
    if (body.account !== null && body.account !== account.id) return say("other_account");
    if (body.epoch !== null && body.epoch < account.epoch) return say("deleted");
    account.progress = forAccount(mergeProgress(account.progress, body.progress), Date.now());
    return say("merged");
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const open = async () => {
  cleanup();
  render(<App />);
  await settle();
};
const putAway = () =>
  act(async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise((r) => setTimeout(r, 20));
    vi.restoreAllMocks();
  });
const idsIn = (p: Progress) => Object.keys(p.attempts).sort();

describe("saving to the account", () => {
  it("brings in the other device's progress and adds this browser's, from before accounts had any", async () => {
    account.progress = withAnswers("storage-1");
    const { courses: _, ...old } = withAnswers("caching-1");
    seed(old as Progress);
    await open();
    expect(idsIn(saved())).toEqual(["caching-1", "storage-1"]);
    expect(idsIn(account.progress)).toEqual(["caching-1", "storage-1"]);
  });

  it("saves when the page is put away, and never sends typed text", async () => {
    seed({ ...emptyProgress(), session: { day: DAY, ids: ["caching-4", "caching-1"], results: {} } });
    await open();
    click("Start today's drill");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "my private draft" } });
    click("Check my answer");
    click("Yes, mostly");
    expect(idsIn(account.progress)).toEqual([]);
    await putAway();
    expect(idsIn(account.progress)).toEqual(["caching-4"]);
    expect(JSON.stringify(sent)).not.toContain("private");
    const requests = sent.length;
    await putAway();
    expect(sent).toHaveLength(requests);
  });

  it("saves at once when the drill is finished, and the other device shows it as done", async () => {
    seed({ ...emptyProgress(), session: { day: DAY, ids: IDS, results: { "caching-1": true, "caching-4": true, "storage-1": true, "messaging-1": true } } });
    await open();
    click("Keep going");
    fireEvent.click(document.querySelector(".choice")!);
    await settle();
    expect(account.progress.streak).toEqual({ count: 1, lastDay: DAY });
    localStorage.clear();
    await open();
    expect(screen.getByText(/of 5/)).toBeTruthy();
    expect(screen.getByText("1 day streak")).toBeTruthy();
  });

  it("works the same while the account cannot be reached, and catches up later", async () => {
    account.down = true;
    seed(withAnswers("caching-1"));
    await open();
    expect(screen.getByRole("button", { name: "Start today's drill" })).toBeTruthy();
    expect(idsIn(saved())).toEqual(["caching-1"]);
    click("Progress");
    expect(screen.getByText(/safe in this browser/)).toBeTruthy();
    account.down = false;
    click("Save now");
    await waitFor(() => expect(screen.getByText("Everything is saved.")).toBeTruthy());
    expect(idsIn(account.progress)).toEqual(["caching-1"]);
  });

  it("saves as soon as the connection is back, and keeps trying by itself until then", async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    account.down = true;
    let tries = 0;
    const server = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => (url.startsWith("/api/progress") && tries++, server(url, init)));
    seed(withAnswers("caching-1"));
    render(<App />);
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(tries).toBe(1);
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(tries).toBe(4);
    account.down = false;
    await act(async () => void window.dispatchEvent(new Event("online")));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(idsIn(account.progress)).toEqual(["caching-1"]);
  });

  it("keeps a question that is on screen when the account's answer arrives", async () => {
    seed({ ...emptyProgress(), session: { day: DAY, ids: IDS, results: {} } });
    account.progress = { ...withAnswers("storage-2"), session: { day: DAY, ids: [...IDS].reverse(), results: {} } };
    render(<App />);
    await waitFor(() => screen.getByRole("button", { name: "Start today's drill" }));
    click("Start today's drill");
    const prompt = document.querySelector("h2")!.textContent;
    await settle();
    expect(document.querySelector("h2")!.textContent).toBe(prompt);
    expect(idsIn(saved())).toEqual(["storage-2"]);
  });
});

describe("another person on the same browser", () => {
  it("gets their own progress, and the first person's comes back with them", async () => {
    seed(withAnswers("caching-1"));
    await open();
    account.down = true;
    seed(withAnswers("caching-1", "caching-2"));
    await open();

    account = { id: "kim", epoch: 0, progress: withAnswers("storage-1"), down: false };
    await open();
    expect(idsIn(saved())).toEqual(["storage-1"]);
    expect(idsIn(account.progress)).toEqual(["storage-1"]);

    account = { id: "sam", epoch: 0, progress: withAnswers("caching-1"), down: false };
    await open();
    expect(idsIn(saved())).toEqual(["caching-1", "caching-2"]);
    await open();
    expect(idsIn(account.progress)).toEqual(["caching-1", "caching-2"]);
  });
});

describe("deleting", () => {
  it("asks first, then clears the account and this browser", async () => {
    seed(withAnswers("caching-1"));
    await open();
    click("Progress");
    click("Delete my progress");
    click("Keep my progress");
    expect(idsIn(account.progress)).toEqual(["caching-1"]);
    click("Delete my progress");
    click("Delete everywhere");
    await waitFor(() => expect(document.activeElement!.textContent).toBe("Your progress has been deleted."));
    expect(idsIn(account.progress)).toEqual([]);
    expect(idsIn(saved())).toEqual([]);
    await open();
    expect(idsIn(account.progress)).toEqual([]);
  });

  it("clears this browser after a delete on another device", async () => {
    seed(withAnswers("caching-1"));
    await open();
    account = { ...account, epoch: 1, progress: emptyProgress() };
    await open();
    expect(idsIn(saved())).toEqual([]);
    expect(idsIn(account.progress)).toEqual([]);
  });

  it("deletes nothing when the account cannot be reached", async () => {
    seed(withAnswers("caching-1"));
    await open();
    click("Progress");
    account.down = true;
    click("Delete my progress");
    click("Delete everywhere");
    await waitFor(() => expect(document.activeElement!.textContent).toMatch(/nothing was deleted/));
    expect(idsIn(saved())).toEqual(["caching-1"]);
  });
});
