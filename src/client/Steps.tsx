type Props = { steps: { id: string; label: string }[]; results: Record<string, boolean>; current: string };

/** One bar per question. The question on screen counts as current until the person moves on. */
export function Steps({ steps, results, current }: Props) {
  return (
    <ol className="steps" aria-label="Progress through the questions">
      {steps.map(({ id, label }) => {
        const [state, words] =
          id === current
            ? ["current", "current"]
            : results[id] === undefined
              ? ["ahead", "to come"]
              : results[id]
                ? ["right", "right"]
                : ["wrong", "missed"];
        return (
          <li key={id} className={state}>
            <span className="sr-only">{`${label}, ${words}`}</span>
          </li>
        );
      })}
    </ol>
  );
}
