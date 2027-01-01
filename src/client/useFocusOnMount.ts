import { useEffect, useRef } from "react";

/**
 * Moves focus to an element when it appears, so keyboard and screen reader users are not left behind.
 * `still`: without scrolling, for the heading of a whole screen, which decides itself where it starts.
 */
export function useFocusOnMount<T extends HTMLElement>(still = false) {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus({ preventScroll: still }), []);
  return ref;
}
