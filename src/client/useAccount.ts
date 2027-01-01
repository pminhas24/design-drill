import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountStatus, SignInStart } from "../shared/account.js";
import { saveOwnKey } from "./ownKey.js";
import { loadPublik } from "./publikFrame.js";

const CHECK_EVERY_MS = 10 * 60_000;
const USAGE_KEY = "design-drill:usage";
const STATUS_KEY = "design-drill:signed-in";
const UNREACHABLE = "publik is not reachable. Check your connection.";

const TOO_MANY = "Too many sign-in attempts from your network. Wait 15 minutes, then try again.";

/** `focus` is set when the message answers something the person just did. Others must not pull them away from a question. */
export type Notice = { text: string; focus: boolean };
export type Account = ReturnType<typeof useAccount>;

export function useAccount() {
  // The server marks the page when sign-in is required, so the drill does not flash up first.
  const [marked] = useState(isMarkedRequired);
  // Someone who was signed in at the last visit goes straight on. The server is asked meanwhile, and decides.
  const [status, setStatus] = useState<AccountStatus | null>(loadStatus);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [wanted, setWanted] = useState(loadUsage);
  // Only the newest request may change the screen: a slow check must not undo a sign-out.
  const latest = useRef(0);

  const refresh = useCallback(async (): Promise<AccountStatus | null> => {
    const turn = ++latest.current;
    let next: AccountStatus | null = null;
    try {
      next = await call<AccountStatus>("status");
    } catch {
      // Design Drill's own server did not answer. Keep what is on screen.
    }
    if (turn !== latest.current) return next;
    setFailed(next === null);
    if (next) setStatus(next);
    if (next?.enabled && next.state === "expired") {
      saveOwnKey(null);
      setNotice({ text: "Your publik session ended. Sign in again when you like. Your progress is still in this browser.", focus: false });
    }
    return next;
  }, []);

  useEffect(() => {
    if (status) saveStatus(status);
  }, [status]);

  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    const timer = setInterval(whenVisible, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener("online", whenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener("online", whenVisible);
    };
  }, [refresh]);

  /** Runs one action at a time. A message it returns is shown and read out. */
  const run = async (action: () => Promise<string | null>, onFail: string) => {
    setBusy(true);
    setNotice(null);
    let text: string | null;
    try {
      text = await action();
    } catch {
      text = onFail;
    }
    setBusy(false);
    if (text) setNotice({ text, focus: true });
  };

  const signIn = () =>
    run(async () => {
      const start = await call<SignInStart>("sign-in", { usage: wanted });
      if (start.state === "unreachable") return UNREACHABLE;
      if (start.state === "too_many") return TOO_MANY;
      if (start.state === "sign_in") {
        let publik;
        try {
          publik = await loadPublik(start.scriptUrl);
        } catch {
          // publik's documented fallback: its own page, which comes back here.
          const url = new URL(start.claimUrl);
          url.searchParams.set("return_to", location.href);
          location.assign(url);
          return null;
        }
        await publik.signIn({ embedUrl: start.embedUrl });
      }
      // The frame's answer is only a hint. The server asks publik.
      const next = await refresh();
      if (!next) return "Could not check your sign-in. Try again.";
      if (!next.enabled || next.state === "signed_in") return "You are signed in.";
      return next.state === "unreachable" ? UNREACHABLE : "You are not signed in. Press the button to try again.";
    }, "Could not start the sign-in. Try again.");

  const signOut = () =>
    run(async () => {
      await call("sign-out", {});
      saveOwnKey(null);
      latest.current++;
      setStatus((s) => (s?.enabled ? { ...s, state: "signed_out", handle: null } : s));
      return "Signed out of Design Drill. publik may still show this app as linked to your account. Your progress is still in this browser.";
    }, "Could not sign out. Try again.");

  const signedIn = status?.enabled === true && status.state === "signed_in";
  const setUsage = (on: boolean) => {
    if (!signedIn) {
      setWanted(on);
      saveUsage(on);
      return;
    }
    void run(async () => {
      const next = await call<AccountStatus>("usage", { on });
      latest.current++;
      setStatus(next);
      setWanted(on);
      saveUsage(on);
      return null;
    }, "Could not change usage counts. Try again.");
  };

  const required = marked || (status?.enabled === true && status.required);
  return {
    status: status?.enabled ? status : null,
    required,
    /** Sign-in is required and this person is not signed in. */
    locked: required && !signedIn,
    signedIn,
    /** Signed in, on a server that saves progress to accounts. */
    syncs: signedIn && status.sync,
    failed,
    busy,
    notice,
    /** Null when the server never counts. */
    usage: !status?.enabled || status.usage === null ? null : signedIn ? status.usage : wanted,
    refresh,
    signIn,
    signOut,
    setUsage,
  };
}

const isMarkedRequired = () =>
  typeof document !== "undefined" && document.querySelector('meta[name="publik-sign-in"][content="required"]') !== null;

async function call<T>(action: string, body?: object): Promise<T> {
  const res = await fetch(
    `/api/publik/${action}`,
    body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
  );
  // 429 comes with an answer of its own.
  if (!res.ok && res.status !== 429) throw new Error(`${action}: ${res.status}`);
  return (await res.json()) as T;
}

/** The last answer about a signed-in person, for the time until the server answers, or while there is no connection. */
function loadStatus(): AccountStatus | null {
  try {
    const v = JSON.parse(localStorage.getItem(STATUS_KEY) ?? "null") as Partial<Extract<AccountStatus, { enabled: true }>> | null;
    if (v?.enabled !== true || v.state !== "signed_in") return null;
    return {
      enabled: true,
      required: v.required === true,
      state: "signed_in",
      handle: typeof v.handle === "string" ? v.handle : null,
      usage: typeof v.usage === "boolean" ? v.usage : null,
      sync: v.sync === true,
    };
  } catch {
    return null;
  }
}

function saveStatus(status: AccountStatus): void {
  try {
    if (status.enabled && status.state === "signed_in") localStorage.setItem(STATUS_KEY, JSON.stringify(status));
    else localStorage.removeItem(STATUS_KEY);
  } catch {
    // Storage is blocked. The server is asked at every visit.
  }
}

function loadUsage(): boolean {
  try {
    return localStorage.getItem(USAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function saveUsage(on: boolean): void {
  try {
    if (on) localStorage.removeItem(USAGE_KEY);
    else localStorage.setItem(USAGE_KEY, "off");
  } catch {
    // Storage is blocked. The choice still holds for this visit.
  }
}
