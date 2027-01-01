import { useDeferredValue, useEffect, useMemo, useState, type MouseEvent } from "react";
import { COURSES } from "../content/courses/catalog.js";
import type { findTerms, Term } from "../content/glossary.js";
import { Inline } from "./Blocks.js";
import { useLook } from "./look.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import { hrefOf, type Route } from "./useRoute.js";

type Glossary = { TERMS: Term[]; findTerms: typeof findTerms };

/** Kept while the page is open, with what was typed, so that Back from a lesson returns to the same list. */
let loaded: Glossary | null = null;
let lastTyped = "";

/** The terms of all courses, each with the lesson that explains it. */
export function GlossaryScreen({ go }: { go: (to: Route) => void }) {
  useLook("glossary");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  const [glossary, setGlossary] = useState(loaded);
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState(lastTyped);
  const wanted = useDeferredValue(typed);

  useEffect(() => {
    let current = true;
    if (!loaded)
      import("../content/glossary.js").then(
        (g) => {
          loaded = g;
          if (current) setGlossary(g);
        },
        () => current && setFailed(true),
      );
    return () => void (current = false);
  }, []);

  const found = useMemo(() => glossary?.findTerms(glossary.TERMS, wanted) ?? [], [glossary, wanted]);

  return (
    <section className="column body page">
      <h2 ref={heading} tabIndex={-1}>
        Glossary
      </h2>
      <p>The terms of all courses in plain words. Each one leads to the lesson that explains it.</p>
      {failed ? (
        <>
          <p role="alert">The glossary did not load. Check your connection.</p>
          <button onClick={() => location.reload()}>Retry</button>
        </>
      ) : (
        <>
          <input
            className="search"
            type="search"
            aria-label="Search the glossary"
            placeholder="Search for a term"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            value={typed}
            onChange={(e) => {
              lastTyped = e.target.value;
              setTyped(lastTyped);
            }}
          />
          <p className="muted" role="status">
            {!glossary ? "Opening the glossary…" : found.length === 0 ? "No term fits. Try a shorter word." : `${found.length} ${found.length === 1 ? "term" : "terms"}`}
          </p>
          <dl className="terms">
            {found.map((t) => (
              <TermRow key={`${t.course}/${t.term}`} term={t} go={go} />
            ))}
          </dl>
        </>
      )}
    </section>
  );
}

function TermRow({ term: { term, meaning, course, lesson }, go }: { term: Term; go: (to: Route) => void }) {
  const to: Route = { screen: "item", course, item: lesson };
  const title = COURSES.find((c) => c.id === course)!.title;
  const open = (e: MouseEvent) => {
    // Ctrl, Cmd and Shift still open it in a new tab or window.
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to);
  };
  return (
    <div>
      <dt>{term}</dt>
      <dd>
        <p><Inline text={meaning} /></p>
        <a href={hrefOf(to)} onClick={open} aria-label={`Lesson on ${term}, in ${title}`}>
          {`Lesson in ${title}`}
        </a>
      </dd>
    </div>
  );
}
