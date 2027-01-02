export type Real = Record<string, { line: string; out: string; status: number }[][]>;

/** Takes out what differs from run to run, such as the time a new file was made. */
export const normal = (text: string): string =>
  text
    .replace(/^bash: (?:-c: )?(?:line \d+: )+/gm, "bash: ")
    .replace(/^\/case\.sh: (?:eval: )?(?:line \d+: )+/gm, "bash: ")
    .replace(/^(\.?\/?[\w./-]+\.sh): line \d+: /gm, "$1: ")
    // A shell that reads a script repeats the line it could not read.
    .replace(/^bash: `.*'\n/gm, "")
    .replace(/\/sed\w{6}: Permission/g, "/sedXXXXXX: Permission")
    // The time of files made just now. The real machine shows its own clock there.
    .replace(/(?:Mar 12 14:3\d|[A-Z][a-z]{2} [ \d]\d  ?20(?:2[7-9]|[3-9]\d))/g, "<just now>");

/** Folders are read in no certain order, so what walks through them is compared without regard to it. */
export const comparable = (line: string, out: string): string => {
  // sudo does not pass on the pretend time, so dates in lists are another year's there.
  const same = /\bsudo\b.*\bls\b/.test(line) ? out.replace(/(?:[A-Z][a-z]{2} [ \d]\d (?:\d\d:\d\d| \d{4})|<just now>)/g, "<date>") : out;
  return /^(?:sudo )?(?:find|du|grep -\w*r)/.test(line) && !line.includes("sort") ? same.split("\n").sort().join("\n") : same;
};
