/** A check or a cross. Decorative: the words next to it say the same. */
export function Mark({ right }: { right: boolean }) {
  return (
    <svg className="mark" viewBox="0 0 20 20" aria-hidden="true">
      <path d={right ? "M4 10.5l4.2 4.2L16.2 6" : "M5 5l10 10M15 5L5 15"} />
    </svg>
  );
}
