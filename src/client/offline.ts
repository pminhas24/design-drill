import { useSyncExternalStore } from "react";

const LOOK_EVERY_MS = 60 * 60_000;
const SWITCH_MS = 3000;

let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const setWaiting = (worker: ServiceWorker | null) => {
  waiting = worker;
  listeners.forEach((l) => l());
};

/**
 * Before the app is shown: a new version that was fetched during the last visit takes over now, when nothing is on screen yet.
 * Returns false when the page is about to load again with it.
 */
export async function startOffline(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return true;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration?.waiting && (await switchTo(registration.waiting))) return false;
  } catch {
    // Without a service worker the app works as any page does.
  }
  return true;
}

/** Keeps the app in the browser, and looks for new versions. Nothing on screen changes until the person opens the app again or asks. */
export async function keepOffline(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    // The courses open now must also open without a connection, in this version and in one that waits.
    const tellLoaded = () => {
      const loaded = performance.getEntriesByType("resource").map((e) => new URL(e.name)).filter((u) => u.origin === location.origin && u.pathname.startsWith("/assets/")).map((u) => u.pathname);
      for (const worker of [registration.active, registration.waiting]) worker?.postMessage({ loaded });
    };
    const look = () => {
      // On the first visit there is nothing to replace.
      if (navigator.serviceWorker.controller && registration.waiting) setWaiting(registration.waiting);
      tellLoaded();
    };
    look();
    registration.addEventListener("updatefound", () => registration.installing?.addEventListener("statechange", look));
    navigator.serviceWorker.addEventListener("controllerchange", tellLoaded);
    new PerformanceObserver((list) => list.getEntries().some((e) => e.name.includes("/assets/")) && tellLoaded()).observe({ type: "resource" });
    let looked = Date.now();
    const again = () => {
      if (document.visibilityState !== "visible" || Date.now() - looked < LOOK_EVERY_MS) return;
      looked = Date.now();
      registration.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);
  } catch {
    // Storage may be blocked or full.
  }
}

/** Starts the new version's worker and loads the page again. The question on screen is saved, so it comes back as it was. */
function switchTo(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (switched: boolean) => {
      clearTimeout(timer);
      // Later on, a switch made in another tab must not load this page again in the middle of a question.
      navigator.serviceWorker.removeEventListener("controllerchange", onSwitch);
      if (switched) location.reload();
      resolve(switched);
    };
    const onSwitch = () => finish(true);
    const timer = setTimeout(() => finish(false), SWITCH_MS);
    // Another tab has switched already.
    if (worker.state === "activated") return finish(true);
    navigator.serviceWorker.addEventListener("controllerchange", onSwitch);
    worker.postMessage("update");
  });
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

/** A way to start the new version, once there is one. */
export function useUpdate(): (() => void) | null {
  const worker = useSyncExternalStore(subscribe, () => waiting, () => null);
  return worker && (() => void switchTo(worker));
}
