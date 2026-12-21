import { parseProgress, type Progress } from "../shared/daily.js";

const KEY = "design-drill:progress:v1";

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(KEY));
  } catch {
    return parseProgress(null);
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage can be full or blocked; the drill still works for this visit.
  }
}
