// `npm run dev:fake`: the app with a local stand-in for publik. No real account, key or network is used.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../app.js";
import { memoryProgressStore } from "../progressStore.js";
import { createPublik } from "../publik.js";
import { fileStore } from "../store.js";
import { FAKE, startFakePublik } from "./fakePublik.js";

const fake = await startFakePublik();
// FAKE_CREDIT=0: shows what a person without publik credit sees.
fake.control.credit = process.env.FAKE_CREDIT !== "0";
const publik = createPublik({
  ...FAKE,
  store: fileStore(path.join(mkdtempSync(path.join(tmpdir(), "design-drill-")), "sessions.json")),
  required: process.env.PUBLIK_SIGN_IN === "required",
  counting: true,
  origin: fake.origin,
});
createApp(undefined, publik, memoryProgressStore()).listen(3000, () => console.log(`fake publik on ${fake.origin}, app server on :3000`));
