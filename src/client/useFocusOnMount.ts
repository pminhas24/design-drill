import { useEffect, useRef } from "react";

/** Moves focus to an element when it appears, so keyboard and screen reader users are not left behind. */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}
