import { Fault, IS_DIR, Machine, ROOT, type User } from "./machine.js";
import { parse, SyntaxFault, type Command, type Word } from "./parse.js";
import { globToRegExp, TooSlow } from "./regex.js";
import { COMMANDS, ELSEWHERE } from "./commands/index.js";
import { Refused } from "./commands/options.js";

/** What a command gets: its arguments, who runs it, its input, and where its output goes. */
export type Ctx = {
  m: Machine;
  user: User;
  name: string;
  args: string[];
  /** What comes through a pipe or from a file. Null when nothing does, and a real command would wait for the keyboard. */
  stdin: string | null;
  /** Whether the output goes to the screen. */
  tty: boolean;
  out: (text: string) => void;
  err: (text: string) => void;
  /** Runs another command in the same place, as `sudo` and `xargs` do. */
  call: (args: string[], over?: Partial<Pick<Ctx, "user" | "stdin" | "out" | "err" | "tty">>) => number;
  /** Runs the lines of a script. */
  script: (text: string, over?: Partial<Pick<Ctx, "user" | "out" | "err" | "tty">> & { args?: string[] }) => number;
};
export type Program = (c: Ctx) => number;

export type Edit = { path: string; text: string; isNew: boolean; /** Why it cannot be saved. */ locked: string | null; line: string };
export type Result = { out: string; status: number; /** Empties the screen first. */ clear?: true; /** Opens the editor. */ edit?: Edit };

/** Thrown by programs that take over the screen. */
export class OpenEditor extends Error {
  constructor(readonly edit: Omit<Edit, "line">) {
    super("editor");
  }
}
export class ClearScreen extends Error {}
export class ExitScript extends Error {
  constructor(readonly status: number) {
    super("exit");
  }
}

/** A line that opens the editor. What is saved there follows it on the next lines. */
export const opensEditor = (line: string) => /^(?:sudo (?:-u \S+ )?)?nano [^|&;<>\n]*$/.test(line);

const MAX_OUTPUT = 60_000;
const MAX_DEPTH = 8;
/** Programs that one line may start, for scripts that start themselves. */
const MAX_STARTS = 3000;
/** Words that brackets such as {1..9} may make in one line, and characters in a pipe or a variable. */
const MAX_WORDS = 5000;
const MAX_PIPE = 20_000_000;
const MAX_VALUE = 100_000;
let wordsMade = 0;
class TooMuch extends Error {}

/**
 * Runs one line that someone typed. A line `nano <file>` with more lines after it is what was saved in the editor.
 * `tty`: false gives the output as it would go into a file, which is what the comparison with a real Linux uses.
 */
export function run(m: Machine, line: string, { tty = true } = {}): Result {
  m.clock += 4000;
  m.starts = 0;
  wordsMade = 0;
  const typed = line.split("\n")[0]!;
  const saved = opensEditor(typed) && typed !== line ? line.slice(typed.length + 1) : undefined;
  m.history.push(typed);
  let out = "";
  const print = (text: string) => void (out.length < MAX_OUTPUT && (out += text));
  const io = { out: print, err: print, stdin: null, tty, user: m.user };
  try {
    m.status = runText(m, typed, io, [], 0, saved);
  } catch (e) {
    if (e instanceof ClearScreen) return { out: "", status: 0, clear: true };
    if (e instanceof OpenEditor && !opensEditor(typed)) return { out: `${out}Not in this terminal: nano together with other commands. Open it on a line of its own.\n`, status: 1 };
    if (e instanceof OpenEditor) return { out, status: 0, edit: { ...e.edit, line: typed } };
    if (e instanceof ExitScript) return { out: `${out}This practice terminal stays open. Leave it with the buttons of the page.\n`, status: 0 };
    m.status = 2;
    // A line is done again each time the lab opens, so nothing in it may ever stop the page.
    if (!(e instanceof SyntaxFault)) out += `Not in this terminal: ${e instanceof TooMuch ? "so much from one line" : e instanceof TooSlow ? "a pattern with so many repeats" : "this line"}.\n`;
    else out += e.note ? `Not in this terminal: ${e.message}\n` : `bash: ${e.message}\n`;
  }
  if (out.length >= MAX_OUTPUT) out = `${out.slice(0, MAX_OUTPUT)}\n[The rest is cut off here. Use head, tail or grep to see less.]\n`;
  m.ran.push({ user: m.user.name, line: typed, status: m.status });
  return { out, status: m.status };
}

type Io = Pick<Ctx, "out" | "err" | "stdin" | "tty" | "user">;

function runText(m: Machine, text: string, io: Io, params: string[], depth: number, saved?: string): number {
  if (depth > MAX_DEPTH) {
    io.err("bash: too many commands inside each other\n");
    return 1;
  }
  let status = m.status;
  let skip = false;
  for (const step of parse(text)) {
    if (step.join === ";") skip = false;
    else skip = step.join === "&&" ? status !== 0 : status === 0;
    if (skip) continue;
    status = runPipe(m, step.pipe, io, params, depth, saved);
    if (step.not) status = status === 0 ? 1 : 0;
    m.status = status;
  }
  return status;
}

function runPipe(m: Machine, pipe: Command[], io: Io, params: string[], depth: number, saved?: string): number {
  let stdin = io.stdin;
  let status = 0;
  pipe.forEach((command, i) => {
    const last = i === pipe.length - 1;
    let collected = "";
    const out = last ? io.out : (text: string) => {
      collected += text;
      if (collected.length > MAX_PIPE) throw new TooMuch();
    };
    // Each part of a pipe is a shell of its own, so cd and variables there change nothing outside.
    const before = pipe.length > 1 ? { cwd: m.cwd, env: new Map(m.env) } : null;
    status = runCommand(m, command, { ...io, stdin, out, tty: io.tty && last }, params, depth, saved);
    if (before) Object.assign(m, before);
    stdin = collected;
  });
  return status;
}

function runCommand(m: Machine, command: Command, io: Io, params: string[], depth: number, saved?: string): number {
  const exp = (w: Word) => expand(m, w, io, params, depth);
  let { out, err, stdin, tty } = io;
  let from: string | null = null;
  try {
    for (const r of command.redirects) {
      if ("copy" in r) {
        if (r.fd === 2) err = r.copy === 1 ? out : err;
        else {
          out = r.copy === 2 ? err : out;
        }
        continue;
      }
      const target = exp(r.to);
      if (target.length !== 1) throw new Fault("ambiguous redirect");
      const path = target[0]!;
      try {
        if (r.fd === 0) {
          m.read(path, io.user);
          from = path;
          continue;
        }
        m.write(path, "", io.user, { append: r.append });
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        throw new Fault(`${path}: ${e.message}`);
      }
      // Who opened the file may write to it until the end, even if its permissions change.
      const node = path === "/dev/null" ? null : m.find(path, io.user).node;
      const write = (text: string) => {
        if (node?.type !== "file") return;
        m.fits(node.text.length + text.length);
        node.text += text;
        node.mtime = m.clock;
      };
      if (r.fd !== 2) {
        out = write;
        tty = false;
      }
      if (r.fd !== 1) err = write;
    }
    // Read only now: in "sort < names > names", the shell has emptied the file before sort sees it.
    if (from !== null) stdin = m.read(from, ROOT);
  } catch (e) {
    if (!(e instanceof Fault)) throw e;
    io.err(`bash: ${e.message}\n`);
    return 1;
  }

  const before = m.env;
  const assigned = command.assign.map(([name, word]) => [name, exp(word).join(" ")] as const);
  const args = command.words.flatMap(exp);
  if (args.length === 0) {
    if (assigned.some(([, value]) => value.length > MAX_VALUE)) throw new TooMuch();
    for (const [name, value] of assigned) m.env.set(name, value);
    return command.assign.some(([, w]) => w.some((p) => "command" in p)) ? m.status : 0;
  }
  if (assigned.length > 0) m.env = new Map([...m.env, ...assigned]);
  try {
    return start(m, args, { out, err, stdin, tty, user: io.user }, params, depth, saved);
  } finally {
    if (assigned.length > 0) m.env = before;
  }
}

/** Starts a program by its name, or a script by its path. */
function start(m: Machine, args: string[], io: Io, params: string[], depth: number, saved?: string): number {
  const [name, ...rest] = args as [string, ...string[]];
  if (++m.starts > MAX_STARTS) throw new TooMuch();
  const ctx: Ctx = {
    m, name, args: rest, ...io,
    call: (next, over = {}) => start(m, next, { ...io, ...over }, params, depth + 1, saved),
    script: (text, { args: own = [], ...over } = {}) => {
      // A script is a shell of its own.
      const { cwd, env } = m;
      m.env = new Map(env);
      try {
        return runText(m, text, { ...io, ...over }, own, depth + 1);
      } catch (e) {
        if (e instanceof ExitScript) return e.status;
        throw e;
      } finally {
        m.cwd = cwd;
        m.env = env;
      }
    },
  };
  if (saved !== undefined && name === "nano") return saveEdit(ctx, saved);
  if (name.includes("/")) return startFile(ctx, name);
  const program = Object.hasOwn(COMMANDS, name) ? COMMANDS[name]!.run : undefined;
  if (program) {
    if (rest.length === 1 && rest[0] === "--help" && name !== "echo") return ctx.call(["help", name]);
    try {
      return program(ctx);
    } catch (e) {
      if (e instanceof Refused) return e.status;
      if (!(e instanceof Fault)) throw e;
      io.err(`${name}: ${e.message}\n`);
      return 1;
    }
  }
  const installed = ["/usr/local/bin", "/usr/bin", "/bin"].map((dir) => `${dir}/${name}`).find((path) => m.at(path)?.type === "file");
  if (installed) return startFile(ctx, installed);
  const where = Object.hasOwn(ELSEWHERE, name) ? ELSEWHERE[name] : undefined;
  if (where) io.err(`Not in this terminal: ${where}\n`);
  else io.err(`bash: ${name}: command not found\n`);
  return 127;
}

function startFile(ctx: Ctx, path: string): number {
  const { m, user, err } = ctx;
  const known = /^\/(?:usr\/)?(?:local\/)?s?bin\/([\w.-]+)$/.exec(path)?.[1];
  if (known && Object.hasOwn(COMMANDS, known) && !m.at(path)) return ctx.call([known, ...ctx.args]);
  try {
    const { node } = m.get(path, user);
    if (node.type === "dir") throw new Fault(IS_DIR);
    if (!m.may(user, node, 1)) throw new Fault("Permission denied");
    const text = m.read(path, user);
    const first = text.split("\n")[0]!;
    if (first.startsWith("#!") && !/^#!\s*\/(?:usr\/)?bin\/(?:env (?:ba)?sh|(?:ba)?sh)(?: -e)?\s*$/.test(first)) {
      err(`Not in this terminal: a script that starts with \`${first}\`. Only bash scripts run here.\n`);
      return 126;
    }
    return ctx.script(text, { args: [path, ...ctx.args] });
  } catch (e) {
    if (!(e instanceof Fault)) throw e;
    err(`bash: ${path}: ${e.message}\n`);
    return e.message === "No such file or directory" ? 127 : 126;
  }
}

function saveEdit({ m, user, args, err }: Ctx, text: string): number {
  const path = args.filter((a) => !a.startsWith("-")).at(-1);
  if (path === undefined) return 1;
  try {
    m.write(path, text === "" || text.endsWith("\n") ? text : `${text}\n`, user);
    return 0;
  } catch (e) {
    if (!(e instanceof Fault)) throw e;
    err(`[ Error writing ${path}: ${e.message} ]\n`);
    return 1;
  }
}

// ---------- expansion ----------

/** A piece of a word once variables are filled in. Only what was not quoted is split into words and matched against file names. */
type Piece = { text: string; quoted: boolean };

function expand(m: Machine, word: Word, io: Io, params: string[], depth: number): string[] {
  const words: Piece[][] = [[]];
  word.forEach((part, i) => {
    if ("text" in part) {
      let { text } = part;
      if (i === 0 && !part.quoted) {
        const tilde = /^~([a-z][\w-]*)?(?=\/|$)/.exec(text);
        const home = tilde && (tilde[1] ? m.person(tilde[1])?.home : m.env.get("HOME"));
        if (home && !(text === tilde[0] && word.length > 1)) text = home + text.slice(tilde[0].length);
      }
      words.at(-1)!.push({ text, quoted: part.quoted });
      return;
    }
    let value: string;
    if ("variable" in part) value = variable(m, part.variable, params);
    else {
      value = "";
      const { cwd, env } = m;
      m.env = new Map(env);
      m.status = runText(m, part.command, { ...io, tty: false, out: (t) => void (value += t) }, params, depth + 1);
      m.cwd = cwd;
      m.env = env;
      value = value.replace(/\n+$/, "");
    }
    if (part.quoted) return void words.at(-1)!.push({ text: value, quoted: true });
    // Without quotes, the value falls apart at its spaces.
    const split = value.split(/[ \t\n]+/);
    split.forEach((text, j) => {
      if (j > 0) words.push([]);
      if (text !== "") words.at(-1)!.push({ text, quoted: false });
    });
  });
  return words.filter((w) => w.length > 0).flatMap(braces).flatMap((w) => files(m, io.user, w));
}

function variable(m: Machine, name: string, params: string[]): string {
  if (name === "?") return String(m.status);
  if (name === "$") return "2044";
  if (name === "#") return String(Math.max(0, params.length - 1));
  if (name === "@" || name === "*") return params.slice(1).join(" ");
  if (/^\d$/.test(name)) return params[Number(name)] ?? (name === "0" ? "bash" : "");
  return name === "PWD" ? m.cwd : (m.env.get(name) ?? "");
}

/** {a,b} and {1..5}, one pair of brackets after the other. */
function braces(word: Piece[]): Piece[][] {
  for (const [i, piece] of word.entries()) {
    if (piece.quoted) continue;
    const found = /\{([^{}]*(?:,|\.\.)[^{}]*)\}/.exec(piece.text);
    if (!found) continue;
    const range = /^(-?\d+|[a-z])\.\.(-?\d+|[a-z])$/i.exec(found[1]!);
    let options: string[];
    if (found[1]!.includes(",")) options = found[1]!.split(",");
    else if (range) {
      const letters = /[a-z]/i.test(range[1]!);
      const [a, b] = [range[1]!, range[2]!].map((x) => (letters ? x.charCodeAt(0) : Number(x))) as [number, number];
      const width = !letters && [range[1]!, range[2]!].some((x) => /^0\d/.test(x)) ? Math.max(range[1]!.length, range[2]!.length) : 0;
      options = Array.from({ length: Math.min(Math.abs(b - a), 999) + 1 }, (_, n) => a + (b < a ? -n : n)).map((n) => (letters ? String.fromCharCode(n) : String(n).padStart(width, "0")));
    } else continue;
    wordsMade += options.length;
    if (wordsMade > MAX_WORDS) throw new TooMuch();
    return options.flatMap((o) => braces([...word.slice(0, i), { text: piece.text.slice(0, found.index) + o + piece.text.slice(found.index + found[0].length), quoted: false }, ...word.slice(i + 1)]));
  }
  return [word];
}

const WILD = /[*?]|\[[^\]]+\]/;

/** Replaces a pattern by the names that fit it. One that fits nothing stays as it is. */
function files(m: Machine, user: User, word: Piece[]): string[] {
  const text = word.map((p) => p.text).join("");
  if (!word.some((p) => !p.quoted && WILD.test(p.text))) return [text];
  const pattern = word.map((p) => (p.quoted ? p.text.replace(/[*?[\]\\]/g, "\\$&") : p.text)).join("");
  let found = [pattern.startsWith("/") ? "/" : ""];
  const parts = pattern.split("/").filter(Boolean);
  parts.forEach((part, i) => {
    const lastPart = i === parts.length - 1;
    found = found.flatMap((base) => {
      if (!WILD.test(part.replace(/\\./g, ""))) {
        const path = base + part.replace(/\\(.)/g, "$1");
        try {
          return m.find(path, user, false).node ? [lastPart ? path : `${path}/`] : [];
        } catch {
          return [];
        }
      }
      try {
        const { node } = m.get(base || ".", user);
        if (node.type !== "dir" || !m.may(user, node, 4)) return [];
        const fits = globToRegExp(part);
        return [...node.kids.keys()]
          .filter((name) => fits.test(name) && (!name.startsWith(".") || part.startsWith(".")))
          .sort()
          .filter((name) => lastPart && !pattern.endsWith("/") ? true : isFolder(m, user, base + name))
          .map((name) => `${base}${name}${lastPart && !pattern.endsWith("/") ? "" : "/"}`);
      } catch (e) {
        if (e instanceof Fault) return [];
        throw e;
      }
    });
  });
  return found.length > 0 ? found : [text];
}

function isFolder(m: Machine, user: User, path: string): boolean {
  try {
    return m.find(path, user).node?.type === "dir";
  } catch {
    return false;
  }
}

/** What Tab adds to a line: the rest of a name when only one fits, or what all that fit have in common. */
export function complete(m: Machine, line: string): { line: string; options: string[] } {
  const typed = /(?:^|[\s|;&>])((?:[^\s|;&>\\]|\\.)*)$/.exec(line)?.[1] ?? "";
  const before = line.slice(0, line.length - typed.length);
  const isCommand = /(?:^|[|;&]\s*|sudo\s+)$/.test(before) && !typed.includes("/");
  const clean = typed.replace(/\\(.)/g, "$1");
  const cut = clean.lastIndexOf("/") + 1;
  const folder = clean.slice(0, cut);
  let options: string[];
  if (isCommand) options = Object.keys(COMMANDS).filter((c) => c.startsWith(clean)).sort();
  else {
    try {
      const { node } = m.get(folder.replace(/^~(?=\/)/, m.user.home) || ".", m.user);
      const stem = clean.slice(cut);
      options =
        node.type === "dir" && m.may(m.user, node, 4)
          ? [...node.kids.keys()].filter((n) => n.startsWith(stem) && (stem.startsWith(".") || !n.startsWith("."))).sort().map((n) => n + (isFolder(m, m.user, `${folder.replace(/^~(?=\/)/, m.user.home)}${n}`) ? "/" : ""))
          : [];
    } catch {
      options = [];
    }
  }
  if (options.length === 0) return { line, options };
  let common = options[0]!;
  for (const o of options) while (!o.startsWith(common)) common = common.slice(0, -1);
  const done = options.length === 1 && !common.endsWith("/") ? " " : "";
  const word = (isCommand ? common : folder + common).replace(/[ '"()&;|*?$]/g, "\\$&");
  return { line: before + word + done, options };
}
