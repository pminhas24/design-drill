/** Reads a typed line the way a shell does: words with quotes, pipes, redirects, and commands joined with && || and ; */

export type Part =
  | { text: string; quoted: boolean }
  | { variable: string; quoted: boolean }
  | { command: string; quoted: boolean };
export type Word = Part[];
export type Redirect = { fd: 1 | 2 | "both"; to: Word; append: boolean } | { fd: 0; to: Word } | { fd: 1 | 2; copy: 1 | 2 };
export type Command = { assign: [string, Word][]; words: Word[]; redirects: Redirect[] };
export type Step = { join: "&&" | "||" | ";"; not: boolean; pipe: Command[] };

/** What keeps a shell from reading a line, in the shell's own words or as a note of this terminal. */
export class SyntaxFault extends Error {
  /** `note`: real shells can do this, and this terminal cannot. */
  constructor(message: string, readonly note = false) {
    super(message);
  }
}

type Token = { word: Word } | { op: string };

/** What a phone keyboard or a copied text may have put in place of the plain signs. */
export const plain = (line: string): string =>
  line
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/[\u2010-\u2013\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, " ")
    .replace(/[\u200B-\u200D\uFEFF]/g, "");

const isName = /^[A-Za-z_][A-Za-z0-9_]*/;

function closing(line: string, open: number): number {
  let depth = 0;
  for (let i = open; i < line.length; i++) {
    const c = line[i];
    if (c === "\\") i++;
    else if (c === "'" || c === '"') {
      const end = line.indexOf(c, i + 1);
      if (end === -1) return -1;
      i = end;
    } else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  return -1;
}

function tokens(line: string): Token[] {
  const out: Token[] = [];
  let word: Word | null = null;
  const text = (t: string, quoted: boolean) => {
    word ??= [];
    const last = word.at(-1);
    if (last && "text" in last && last.quoted === quoted) last.text += t;
    else word.push({ text: t, quoted });
  };
  const end = () => {
    if (word) out.push({ word });
    word = null;
  };
  /** Reads what stands after a "$" or in backquotes. Returns where it goes on. */
  const dollar = (i: number, quoted: boolean): number => {
    const rest = line.slice(i + 1);
    if (rest.startsWith("((")) throw new SyntaxFault("Sums with $(( )) do not work in this practice terminal.", true);
    if (rest.startsWith("(")) {
      const close = closing(line, i + 1);
      if (close === -1) throw new SyntaxFault("unexpected EOF while looking for matching `)'");
      (word ??= []).push({ command: line.slice(i + 2, close), quoted });
      return close + 1;
    }
    const braced = /^\{([^}]*)\}/.exec(rest);
    if (braced) {
      if (!/^(?:[A-Za-z_]\w*|[?#])$/.test(braced[1]!)) throw new SyntaxFault("This practice terminal knows ${NAME}, but not the longer forms in curly brackets.", true);
      (word ??= []).push({ variable: braced[1]!, quoted });
      return i + 1 + braced[0].length;
    }
    const name = isName.exec(rest)?.[0] ?? /^[?$#0-9@*]/.exec(rest)?.[0];
    if (!name) {
      text("$", quoted);
      return i + 1;
    }
    (word ??= []).push({ variable: name, quoted });
    return i + 1 + name.length;
  };

  for (let i = 0; i < line.length; ) {
    const c = line[i]!;
    if (c === "\n") {
      end();
      out.push({ op: ";" });
      i++;
    } else if (/\s/.test(c)) {
      end();
      i++;
    } else if (c === "#" && word === null) {
      while (i < line.length && line[i] !== "\n") i++;
    } else if (c === "'") {
      const close = line.indexOf("'", i + 1);
      if (close === -1) throw new SyntaxFault("unexpected EOF while looking for matching `''");
      text(line.slice(i + 1, close), true);
      i = close + 1;
    } else if (c === '"') {
      text("", true);
      for (i++; line[i] !== '"'; ) {
        if (i >= line.length) throw new SyntaxFault("unexpected EOF while looking for matching `\"'");
        if (line[i] === "\\" && /[$`"\\]/.test(line[i + 1] ?? "")) {
          text(line[i + 1]!, true);
          i += 2;
        } else if (line[i] === "$") i = dollar(i, true);
        else text(line[i++]!, true);
      }
      i++;
    } else if (c === "\\") {
      if (i + 1 >= line.length) throw new SyntaxFault("The line ends with a backslash, so a shell would wait for more. Type the command on one line.", true);
      text(line[i + 1]!, true);
      i += 2;
    } else if (c === "$") i = dollar(i, false);
    else if (c === "`") {
      const close = line.indexOf("`", i + 1);
      if (close === -1) throw new SyntaxFault("unexpected EOF while looking for matching ``'");
      (word ??= []).push({ command: line.slice(i + 1, close), quoted: false });
      i = close + 1;
    } else {
      const digit = (word as Word | null)?.length === 1 && "text" in word![0]! && !word![0].quoted && /^[012]$/.test(word![0].text);
      const op = /^(?:&>>|&>|>>|>&|>\||>|<<<|<<|<|\|\||\|&|\||&&|&|;;|;|\(|\))/.exec(line.slice(i))?.[0];
      if (!op) {
        text(c, false);
        i++;
        continue;
      }
      if (digit && /^[<>]/.test(op)) {
        out.push({ op: (word![0] as { text: string }).text + op });
        word = null;
      } else {
        end();
        out.push({ op });
      }
      i += op.length;
    }
  }
  end();
  return out;
}

const plainText = (w: Word | undefined) => (w?.length === 1 && "text" in w[0]! && !w[0].quoted ? w[0].text : null);
const KEYWORDS = ["if", "then", "else", "elif", "fi", "for", "while", "until", "do", "done", "case", "esac", "function", "select", "[[", "{", "}"];

export function parse(line: string): Step[] {
  const list = tokens(plain(line));
  const steps: Step[] = [];
  let join: Step["join"] = ";";
  let command: Command = { assign: [], words: [], redirects: [] };
  let pipe: Command[] = [];
  let not = false;
  const empty = () => command.words.length === 0 && command.assign.length === 0 && command.redirects.length === 0;
  const endPipe = (next: Step["join"]) => {
    if (!empty()) pipe.push(command);
    if (pipe.length > 0) steps.push({ join, not, pipe });
    command = { assign: [], words: [], redirects: [] };
    pipe = [];
    not = false;
    join = next;
  };
  const unexpected = (what: string) => new SyntaxFault(`syntax error near unexpected token \`${what}'`);

  for (let i = 0; i < list.length; i++) {
    const t = list[i]!;
    if ("word" in t) {
      const word = plainText(t.word);
      if (command.words.length === 0) {
        if (word === "!" && empty()) {
          not = !not;
          continue;
        }
        if (word !== null && KEYWORDS.includes(word)) throw new SyntaxFault(`This practice terminal has no loops and no \`${word}\`. Type one command after the other.`, true);
        const first = t.word[0]!;
        const name = "text" in first && !first.quoted ? /^([A-Za-z_]\w*)=/.exec(first.text) : null;
        if (name) {
          command.assign.push([name[1]!, [{ text: (first as { text: string }).text.slice(name[0].length), quoted: false }, ...t.word.slice(1)]]);
          continue;
        }
      }
      command.words.push(t.word);
      continue;
    }
    const { op } = t;
    if (/[<>]/.test(op)) {
      if (op.endsWith("<<") || op.endsWith("<<<")) throw new SyntaxFault("Text after `<<` does not work in this practice terminal. Use `nano` to write a file, or `echo` with `>`.", true);
      const to = list[++i];
      if (!to || !("word" in to)) throw unexpected(to ? to.op : "newline");
      const fd = /^\d/.test(op) ? (Number(op[0]) as 0 | 1 | 2) : op.startsWith("<") ? 0 : 1;
      const sign = op.replace(/^\d/, "");
      const target = plainText(to.word);
      if (sign === "<") command.redirects.push({ fd: 0, to: to.word });
      else if (sign === ">&" && (target === "1" || target === "2")) command.redirects.push({ fd: fd as 1 | 2, copy: Number(target) as 1 | 2 });
      else if (sign.startsWith("&") || sign === ">&") command.redirects.push({ fd: "both", to: to.word, append: sign === "&>>" });
      else command.redirects.push({ fd: fd as 1 | 2, to: to.word, append: sign === ">>" });
    } else if (op === "|" || op === "|&") {
      if (empty()) throw unexpected(op);
      if (op === "|&") command.redirects.push({ fd: 2, copy: 1 });
      pipe.push(command);
      command = { assign: [], words: [], redirects: [] };
      if (i === list.length - 1) throw new SyntaxFault("The line ends with `|`, so a shell would wait for more. Type the command on one line.", true);
    } else if (op === "&&" || op === "||") {
      if (empty()) throw unexpected(op);
      endPipe(op);
      if (i === list.length - 1) throw new SyntaxFault(`The line ends with \`${op}\`, so a shell would wait for more. Type the command on one line.`, true);
    } else if (op === ";") {
      // A new line, or a line that only holds a comment.
      if (empty() && pipe.length > 0) throw unexpected(op);
      endPipe(";");
    } else if (op === "&") throw new SyntaxFault("Running a command in the background with `&` does not work in this practice terminal.", true);
    else if (op === ")") throw unexpected(op);
    else if (op === "(") throw new SyntaxFault("Brackets around commands do not work in this practice terminal.", true);
    else throw unexpected(op);
  }
  endPipe(";");
  return steps;
}
