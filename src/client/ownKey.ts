import { useSyncExternalStore } from "react";
import { isOwnKey, type OwnKey } from "../shared/ai.js";

const KEY = "design-drill:ai-key";
const listeners = new Set<() => void>();
/** The saved text itself, so that it only counts as changed when it has. */
let blocked: string | null = null;

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return blocked;
  }
}

export function saveOwnKey(own: OwnKey | null): void {
  blocked = own && JSON.stringify(own);
  try {
    if (blocked) localStorage.setItem(KEY, blocked);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked. The key still holds for this visit.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
};

/** The person's own key for AI help, kept in this browser only. Null while they use their publik credit. */
export function useOwnKey(): OwnKey | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  try {
    const own: unknown = JSON.parse(raw ?? "null");
    return isOwnKey(own) ? own : null;
  } catch {
    return null;
  }
}
