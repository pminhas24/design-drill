import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fileStore, type Session } from "./store.js";

let dir: string;
let file: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "drill-store-"));
  file = path.join(dir, "nested", "sessions.json");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const session = (key: string): Session => ({ installId: "i", key, claimed: true, handle: null, checkedAt: 0, usage: true, seenAt: 0, eventAt: 0 });

describe("file store", () => {
  it("keeps sessions across a restart", async () => {
    await fileStore(file).put("a", session("pk_a"));
    expect(await fileStore(file).get("a")).toEqual(session("pk_a"));
  });

  it("removes a deleted key from the file", async () => {
    const store = fileStore(file);
    await store.put("a", session("pk_a"));
    await store.delete("a");
    expect(await store.get("a")).toBeNull();
    expect(readFileSync(file, "utf8")).not.toContain("pk_a");
  });

  it("does not bring a deleted session back with a late update", async () => {
    const store = fileStore(file);
    await store.put("a", session("pk_a"));
    await Promise.all([store.delete("a"), store.update("a", (s) => ({ ...s, seenAt: 5 }))]);
    expect(await store.get("a")).toBeNull();
  });

  it("keeps every one of many writes made at once, and leaves no temporary files", async () => {
    const store = fileStore(file);
    await Promise.all(Array.from({ length: 20 }, (_, i) => store.put(`s${i}`, session(`pk_${i}`))));
    const again = fileStore(file);
    for (let i = 0; i < 20; i++) expect((await again.get(`s${i}`))?.key).toBe(`pk_${i}`);
    expect(readdirSync(path.dirname(file))).toEqual(["sessions.json"]);
  });

  it("refuses to start on a damaged file and leaves it as it was", async () => {
    await fileStore(file).put("a", session("pk_a"));
    writeFileSync(file, "{ half a fi");
    expect(() => fileStore(file)).toThrow(/sessions\.json/);
    expect(readFileSync(file, "utf8")).toBe("{ half a fi");
  });

  it.skipIf(process.platform === "win32")("makes a file only the server's user can read", async () => {
    await fileStore(file).put("a", session("pk_a"));
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });
});
