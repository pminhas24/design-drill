import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// publik's scan reads the slug as text in each file, so the bug button cannot import the server's.
it("the sign-in and the bug button name the same publik listing", () => {
  const slug = (file: string) => /APP_SLUG = "([^"]*)"/.exec(readFileSync(file, "utf8"))?.[1];
  expect(slug("src/client/publik-report.js")).toBeDefined();
  expect(slug("src/client/publik-report.js")).toBe(slug("src/server/publik.ts"));
});
