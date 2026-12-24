import { addDays, readProgress, type DayKey, type Progress } from "./daily.js";

const APP = "design-drill";

export function exportProgress(progress: Progress): string {
  return JSON.stringify({ app: APP, progress }, null, 2);
}

export type ImportResult = { ok: true; progress: Progress } | { ok: false; error: string };

/** Reads an exported file. It is refused as a whole if any part is damaged, since importing replaces everything. */
export function importProgress(text: string, today: DayKey): ImportResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    file = null;
  }
  if (typeof file !== "object" || file === null || !("app" in file) || file.app !== APP || !("progress" in file)) {
    return { ok: false, error: "This is not a Design Drill progress file." };
  }
  const read = readProgress(file.progress);
  if (!read) return { ok: false, error: "This Design Drill file is from a version this app cannot read." };
  if (read.damaged) return { ok: false, error: "This Design Drill file is damaged, so it was not imported." };
  // A last day far ahead, from a device with a wrong clock, would freeze the streak until that date.
  const { lastDay } = read.progress.streak;
  if (lastDay && lastDay > addDays(today, 1)) {
    return { ok: false, error: "This Design Drill file is dated in the future. Check the date on both devices." };
  }
  return { ok: true, progress: read.progress };
}
