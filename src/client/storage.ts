import { parseProgress, type Progress } from "../shared/daily.js";

const KEY = "design-drill:progress:v1";

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(KEY));
  } catch {
    return parseProgress(null);
  }
}

/** Calls back when saved progress may have changed elsewhere: in another tab, or while this page was cached. */
export function onProgressChange(callback: () => void): () => void {
  const listener = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) callback();
  };
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted) callback();
  };
  window.addEventListener("storage", listener);
  window.addEventListener("pageshow", onShow);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("pageshow", onShow);
  };
}

/** Returns false if the browser refused. Storage can be full or blocked; the drill still works for this visit. */
export function saveProgress(p: Progress): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
