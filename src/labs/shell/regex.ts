/** Turns the patterns of grep and sed into those of JavaScript. `extended`: with -E, + ? | ( ) { } have a meaning without a backslash. */
export function toRegExp(pattern: string, { extended = false, ignoreCase = false, word = false, line = false, all = false } = {}): RegExp {
  let out = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]!;
    if (c === "[") {
      // A bracket list. A "]" right at its start belongs to it.
      let end = i + 1;
      if (pattern[end] === "^") end++;
      if (pattern[end] === "]") end++;
      while (end < pattern.length && pattern[end] !== "]") end += pattern.startsWith("[:", end) ? pattern.indexOf(":]", end) - end + 2 : 1;
      if (end >= pattern.length) throw new Error("Unmatched [, [^, [:, [., or [=");
      const inner = pattern
        .slice(i + 1, end)
        .replace(/\\/g, "\\\\")
        .replace(/\[:(\w+):\]/g, (_, name: string) => CLASSES[name] ?? "")
        .replace(/\[/g, "\\[")
        .replace(/^(\^?)\]/, "$1\\]");
      out += `[${inner}]`;
      i = end;
    } else if (c === "\\") {
      const next = pattern[++i];
      if (next === undefined) throw new Error("Trailing backslash");
      if (/[+?|(){}]/.test(next)) out += extended ? `\\${next}` : next;
      else if (next === "<" || next === ">") out += "\\b";
      else if (/[wWsSbB1-9]/.test(next)) out += `\\${next}`;
      else out += /[a-zA-Z0-9]/.test(next) ? next : `\\${next}`;
    } else if (/[+?|(){}]/.test(c)) out += extended ? c : `\\${c}`;
    else if (c === "*" && (out === "" || out === "^" || out.endsWith("(") || out.endsWith("|"))) out += "\\*";
    else if (c === "^") out += out === "" || /[(|]$/.test(out) ? "^" : "\\^";
    else if (c === "$") out += i === pattern.length - 1 || /^(?:\\?[)|])/.test(pattern.slice(i + 1)) ? "$" : "\\$";
    else if (c === "/") out += "\\/";
    else out += c;
  }
  if (isSlow(out)) throw new TooSlow();
  if (word) out = `(?<!\\w)(?:${out})(?!\\w)`;
  if (line) out = `^(?:${out})$`;
  return new RegExp(out, `${all ? "g" : ""}${ignoreCase ? "i" : ""}`);
}

/** A pattern that JavaScript could try out for years, though grep would not. */
export class TooSlow extends Error {}

/** A repeated group that repeats something inside, such as (a+)+, or whose choices begin alike, such as (a|ab)*. Or very many repeats. */
function isSlow(pattern: string): boolean {
  const plain = pattern.replace(/\\./g, "x").replace(/\[(?:[^\]])*\]/g, "[");
  if ((plain.match(/[*+]|\{\d+,\}/g)?.length ?? 0) > 5) return true;
  for (let i = 0, open: number[] = []; i < plain.length; i++) {
    if (plain[i] === "(") open.push(i);
    if (plain[i] !== ")") continue;
    const inside = plain.slice((open.pop() ?? 0) + 1, i);
    if (!/^(?:[*+]|\{\d+,)/.test(plain.slice(i + 1)) && !/^\{\d{2,}/.test(plain.slice(i + 1))) continue;
    const starts = inside.split("|").map((c) => c[0]);
    if (/[*+?{]/.test(inside) || (starts.length > 1 && (new Set(starts).size < starts.length || starts.some((c) => c === undefined || c === "." || c === "[" || c === "(")))) return true;
  }
  return false;
}

export const CLASSES: Record<string, string> = { digit: "0-9", alpha: "a-zA-Z", alnum: "a-zA-Z0-9", lower: "a-z", upper: "A-Z", space: " \\t\\n\\r\\f\\v", blank: " \\t", punct: "!-\\/:-@\\[-`{-~" };

export const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");

/** File name patterns: * ? and [ ]. */
export function globToRegExp(glob: string, ignoreCase = false): RegExp {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    const close = c === "[" ? glob.indexOf("]", i + 2) : -1;
    if (c === "*") out += ".*";
    else if (c === "?") out += ".";
    else if (c === "\\" && i + 1 < glob.length) out += escape(glob[++i]!);
    else if (close !== -1) {
      out += `[${glob.slice(i + 1, close).replace(/^!/, "^").replace(/\\/g, "\\\\")}]`;
      i = close;
    } else out += escape(c);
  }
  return new RegExp(`^${out}$`, `s${ignoreCase ? "i" : ""}`);
}
