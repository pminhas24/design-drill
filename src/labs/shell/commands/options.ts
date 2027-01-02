import type { Ctx, Program } from "../run.js";

/** `use`: how it is written, for `help`. */
export type Tool = { run: Program; use: string; says: string };

export type Options = { has: (o: string) => boolean; value: (o: string) => string | undefined; all: (o: string) => string[]; rest: string[] };

/** Thrown away after its message was printed. */
export class Refused extends Error {
  constructor(readonly status: number) {
    super("refused");
  }
}

/**
 * Reads options. `spec` lists the letters, and a ":" after one says that it takes a value. `long` maps long names to letters.
 * An option that is not listed is refused with the list of those that work, as this terminal has only a part of them.
 */
export function options(c: Ctx, spec: string, long: Record<string, string> = {}, args = c.args): Options {
  const found: [string, string][] = [];
  const rest: string[] = [];
  const takes = (o: string) => spec.includes(`${o}:`);
  const refuse = (o: string): never => {
    const list = [...spec.replace(/:/g, "")].map((x) => `-${x}`).join(" ");
    c.err(`Not in this terminal: ${c.name} with ${o}. ${list ? `It knows: ${list}` : "It knows no options"}\n`);
    throw new Refused(2);
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === "--") {
      rest.push(...args.slice(i + 1));
      break;
    }
    if (a.startsWith("--")) {
      const [name, value] = a.slice(2).split(/=(.*)/s) as [string, string | undefined];
      const o = long[name];
      if (o === undefined) refuse(`--${name}`);
      else if (takes(o)) found.push([o, value ?? args[++i] ?? missing(c, o)]);
      else found.push([o, value ?? ""]);
    } else if (a.length > 1 && a.startsWith("-")) {
      for (let j = 1; j < a.length; j++) {
        const o = a[j]!;
        if (o === ":" || !spec.includes(o)) refuse(`-${o}`);
        if (takes(o)) {
          found.push([o, a.slice(j + 1) || (args[++i] ?? missing(c, o))]);
          break;
        }
        found.push([o, ""]);
      }
    } else rest.push(a);
  }
  return {
    has: (o) => found.some(([x]) => x === o),
    value: (o) => found.filter(([x]) => x === o).at(-1)?.[1],
    all: (o) => found.filter(([x]) => x === o).map(([, v]) => v),
    rest,
  };
}

function missing(c: Ctx, o: string): never {
  c.err(`${c.name}: option requires an argument -- '${o}'\n`);
  throw new Refused(c.name === "ls" || c.name === "sort" || c.name === "grep" ? 2 : 1);
}

export const tryHelp = (c: Ctx, message: string, status = 1): number => {
  c.err(`${c.name}: ${message}\nTry '${c.name} --help' for more information.\n`);
  return status;
};

/** The lines of a text. A last line without a line break still counts. */
export const linesOf = (text: string): string[] => {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
};
export const joined = (lines: string[]) => (lines.length > 0 ? `${lines.join("\n")}\n` : "");

/** Names with spaces or special signs are shown in quotes. */
export const quoted = (name: string) => (name !== "" && /^[\w./,:+@%=~^-]+$/.test(name) ? name : name.includes("'") ? `"${name}"` : `'${name}'`);

export const WAITS = "waits for text from the keyboard. This terminal has no such input: name a file, or send something through a pipe.";

/** The text of each file, or what comes through the pipe. Problems are printed with `says`, and the rest still runs. */
export function inputs(c: Ctx, names: string[], says: (name: string, why: string) => string = (n, why) => `${c.name}: ${n}: ${why}`): { texts: { name: string; text: string }[]; failed: boolean } {
  if (names.length === 0) names = ["-"];
  let failed = false;
  const texts = names.flatMap((name) => {
    if (name === "-") {
      if (c.stdin !== null) return [{ name: "-", text: c.stdin }];
      c.err(`Not in this terminal: ${c.name} ${WAITS}\n`);
      throw new Refused(1);
    }
    try {
      return [{ name, text: c.m.read(name, c.user) }];
    } catch (e) {
      c.err(`${says(name, (e as Error).message)}\n`);
      failed = true;
      return [];
    }
  });
  return { texts, failed };
}
