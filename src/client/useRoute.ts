import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** The screen in the address, after "#/". The browser's Back button works, and a reload stays on the same screen. */
export type Route =
  | { screen: "home" | "drill" | "subjects" | "practice" | "courses" | "glossary" | "progress" }
  | { screen: "course"; course: string }
  | { screen: "item"; course: string; item: string };

export function parseRoute(hash: string): Route {
  const [first, course, item] = hash.replace(/^#\/?/, "").split("/");
  if (first === "courses") return course ? (item ? { screen: "item", course, item } : { screen: "course", course }) : { screen: "courses" };
  return { screen: first === "drill" || first === "subjects" || first === "practice" || first === "glossary" || first === "progress" ? first : "home" };
}

export function hrefOf(route: Route): string {
  if (route.screen === "home") return "#/";
  if (route.screen === "course") return `#/courses/${route.course}`;
  if (route.screen === "item") return `#/courses/${route.course}/${route.item}`;
  return `#/${route.screen}`;
}

export function useRoute(): [Route, (to: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(typeof location === "undefined" ? "" : location.hash));
  const moved = useRef(false);
  useEffect(() => {
    // Also fires when someone edits the address by hand.
    const back = () => setRoute(parseRoute(location.hash));
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const go = useCallback((to: Route) => {
    if (hrefOf(to) !== hrefOf(parseRoute(location.hash))) history.pushState(null, "", hrefOf(to));
    moved.current = true;
    setRoute(to);
  }, []);
  // A new screen starts at its top. After Back, the browser itself returns to where the person was.
  useLayoutEffect(() => {
    if (moved.current) window.scrollTo(0, 0);
    moved.current = false;
  }, [route]);
  return [route, go];
}
