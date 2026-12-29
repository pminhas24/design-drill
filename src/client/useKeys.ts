import { useEffect, useRef } from "react";

/**
 * Page-wide shortcuts. Typing in a field, a dialog over the page and shortcuts with a modifier are left alone, and Enter on a
 * focused control does what the browser already does.
 */
export function useKeys(onKey: (key: string) => void): void {
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest("textarea:enabled, input, select, [role=dialog]")) return;
      if (e.repeat) {
        // Holding Enter would otherwise click Next before the feedback can be read.
        if (e.key === "Enter") e.preventDefault();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter" && target?.closest("button, a, publik-report")) return;
      latest.current(e.key);
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);
}
