/** The marks allowed in lessons and questions: `code`, **bold** and *emphasis*. Splitting by it puts the marked parts at odd places. */
export const MARKS = /(`[^`]+`|\*\*[^*]+\*\*|\*[^\s*](?:[^*]*[^\s*])?\*)/;

/** Marks that were opened but not closed, which would show up as stray signs on the page. */
export function problemsInMarks(text: string): string[] {
  const rest = text.split(MARKS).filter((_, i) => i % 2 === 0).join("");
  return [...(rest.includes("`") ? ["unclosed `"] : []), ...(/\*\S|\S\*/.test(rest) ? ["unclosed *"] : [])];
}
