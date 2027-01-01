import { useEffect, useRef } from "react";
import { version } from "../../package.json";
import "./publik-report.js";

export type ScreenName = "sign-in" | "home" | "start" | "question" | "finished" | "progress" | "subjects" | "practice" | "courses" | "glossary" | "course" | "lesson" | "test";

/** The screens opened since the page loaded. A report shows and sends these names, never answers or progress. */
const visited: ScreenName[] = [];

const NOT_YET = { ok: false, error: "Design Drill cannot take reports yet, because it is not live on publik." };

// The module paints these on both the button and its page. The header changes the first two to fit its own color.
const colors = {
  surface: "var(--bug-surface)",
  text: "var(--bug-text)",
  bg: "var(--page)",
  muted: "var(--quiet)",
  line: "var(--control)",
  warn: "var(--wrong)",
  font: '"Host Grotesk Variable", "Helvetica Neue", Arial, sans-serif',
  // Otherwise the module picks light or dark from the color it covers, such as the blue panel.
  scheme: "light dark",
};

/** publik's "Report a Bug" button. The browser sends a report straight to publik, and only when someone presses Send. */
export function BugButton({ screen }: { screen: ScreenName }) {
  const place = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (visited.at(-1) !== screen) visited.push(screen);
    if (visited.length > 8) visited.shift();
  }, [screen]);
  useEffect(
    () =>
      PublikReport.mount({
        app: "Design Drill",
        version,
        platform: "web",
        target: place.current,
        colors,
        pages: () => visited,
        send: async (report) => {
          if (!report.slug) return NOT_YET;
          const answer = await PublikReport.post(report);
          return answer.error === "invalid_app" ? NOT_YET : answer;
        },
      }),
    [],
  );
  return <span className="bug" ref={place} />;
}
