/**
 * Words that point to an answer by its place, such as "the second option", "the last one is" or "B is wrong". The choices are
 * shown in a new order each time, so an explanation must name what it means.
 */
const ORDINAL = "(?:first|second|third|fourth|fifth|sixth|1st|2nd|3rd|4th|last|second-to-last|next-to-last|former|latter|top|bottom|middle|upper|lower)";
const LISTED = "(?:options?|choices?|answers?|alternatives?|statements?|suggestions?|lines? (?:has|have|is|are))";
// What can follow "the third" when no noun does.
const VERB = "(?:is|are|was|were|has|have|had|would|may|might|can|could|will|does|do|did|goes|mix(?:es)?|stops?|fails?|says?|describes?|confuses?|ignores?|forgets?|only|also|just|and|or)";

const PATTERNS = [
  new RegExp(`\\b${ORDINAL}(?: (?:one|two|three))? ${LISTED}\\b`, "i"),
  new RegExp(`\\b(?:options?|choices?|answers?|alternatives?) (?:number |no\\. ?|#)?(?:[1-6]\\b|one\\b|two\\b|three\\b|four\\b)`, "i"),
  /\b(?:[Oo]ptions?|[Cc]hoices?|[Aa]nswers?) \(?[A-F]\b/,
  new RegExp(`(?<!\\bto )\\bthe ${ORDINAL}(?: (?:one|two|three))?(?:[.,;:)]| ${VERB}\\b)`, "i"),
  /\b(?:options?|choices?|answers?|one|ones|two|three) (?:listed )?(?:above|below)\b/i,
  /\b(?:above|below|preceding|following) (?:options?|choices?|answers?)\b/i,
];

/** The places in an explanation that only make sense if the answers stay where they are. */
export const positionsIn = (text: string): string[] => PATTERNS.flatMap((p) => p.exec(text)?.[0] ?? []);
