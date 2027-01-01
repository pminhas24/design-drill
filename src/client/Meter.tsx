/** How much of a course or unit is done, in words and as a bar. */
export function Meter({ done, total }: { done: number; total: number }) {
  // A course can lose a lesson that someone has finished.
  const shown = Math.min(done, total);
  return (
    <div className="meter">
      <p className="muted">{`${shown} of ${total} done`}</p>
      <div className="track" aria-hidden="true">
        <div style={{ width: `${(100 * shown) / total}%` }} />
      </div>
    </div>
  );
}
