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

const SYNC_KEY = "design-drill:sync:v1";

/** Which account this browser's progress belongs to, as the server told it. Null before the first save to an account. */
export type SyncMark = { account: string; epoch: number };

export function loadSyncMark(): SyncMark | null {
  try {
    const v = JSON.parse(localStorage.getItem(SYNC_KEY) ?? "null") as Partial<SyncMark> | null;
    return typeof v?.account === "string" && Number.isInteger(v.epoch) ? (v as SyncMark) : null;
  } catch {
    return null;
  }
}

export function saveSyncMark(mark: SyncMark): boolean {
  return write(SYNC_KEY, JSON.stringify(mark));
}

/** Sets progress aside when someone else signs in here, so that what was not saved to their account is not lost. */
const asideKey = (account: string) => `${KEY}:${account}`;
export const setAside = (account: string, p: Progress) => write(asideKey(account), JSON.stringify(p));
export function takeBack(account: string): Progress | null {
  try {
    const raw = localStorage.getItem(asideKey(account));
    return raw === null ? null : parseProgress(raw);
  } catch {
    return null;
  }
}
export function forgetAside(account: string): void {
  try {
    localStorage.removeItem(asideKey(account));
  } catch {
    // Storage is blocked, so nothing was set aside either.
  }
}

/** Returns false if the browser refused. Storage can be full or blocked; the drill still works for this visit. */
export function saveProgress(p: Progress): boolean {
  return write(KEY, JSON.stringify(p));
}

/** The name on certificates. It never leaves this device: it is in no export and no account. */
const NAME_KEY = "design-drill:certificate-name:v1";
export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}
export function saveName(name: string): void {
  if (name !== "") return void write(NAME_KEY, name);
  try {
    localStorage.removeItem(NAME_KEY);
  } catch {
    // Storage is blocked, so there is nothing to remove.
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
