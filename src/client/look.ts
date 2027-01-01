import { createContext, useContext, useLayoutEffect, type CSSProperties } from "react";
import type { ScreenName } from "./BugButton.js";

/** What colors the header and the page: the class of the screen, and a topic or unit color if it has one. */
export type Look = { screen: ScreenName; name?: ScreenName; style?: CSSProperties };

export const LookContext = createContext<(look: Look) => void>(() => {});

/** Tells the page frame how the screen now showing looks. The frame stays one element, so its buttons keep focus. */
export function useLook(screen: ScreenName, name: ScreenName = screen, style?: CSSProperties): void {
  const set = useContext(LookContext);
  useLayoutEffect(() => set({ screen, name, style }), [set, screen, name, style]);
}
