import type { Ctx } from "../run.js";
import { toRegExp } from "../regex.js";
import { inputs, linesOf, options, Refused, type Tool } from "./options.js";

/**
 * A small part of awk: patterns, print, fields, sums and counting with arrays. It reads the program into steps and walks through
 * them, so nothing that someone types is ever run as code.
 */
type Value = string | number;
type Scope = { fields: string[]; vars: Map<string, Value>; lists: Map<string, Map<string, Value>> };
type Expr = (s: Scope) => Value;
type Stmt = (s: Scope, out: (t: string) => void) => void;
type Rule = { when: "BEGIN" | "END" | ((s: Scope) => boolean); run: Stmt };

class NotKnown extends Error {}
class Next extends Error {}

const num = (v: Value) => (typeof v === "number" ? v : Number(/^\s*[-+]?(?:\d+\.?\d*|\.\d+)/.exec(v)?.[0] ?? 0));
const str = (v: Value) => (typeof v === "string" ? v : Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(6))));
const looksNumeric = (v: Value) => typeof v === "number" || /^\s*[-+]?(?:\d+\.?\d*|\.\d+)\s*$/.test(v);
const truth = (v: Value) => (typeof v === "number" ? v !== 0 : looksNumeric(v) ? num(v) !== 0 : v !== "");

function lex(src: string): string[] {
  const out: string[] = [];
  const sign = /^(?:\s+|#[^\n]*|"(?:[^"\\]|\\.)*"|\d+\.?\d*|\.\d+|[A-Za-z_]\w*|\+\+|--|\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||!~|[-+*/%<>=!~$(){}[\],;?:])/;
  let rest = src;
  while (rest !== "") {
    // A slash starts a pattern unless a value stands before it.
    const last = out.at(-1);
    const pattern = rest.startsWith("/") && (last === undefined || /^(?:[({,;!~&|]|&&|\|\||!~|==|\n)$/.test(last)) ? /^\/(?:[^/\\\n]|\\.)*\//.exec(rest)?.[0] : undefined;
    const t = pattern ?? sign.exec(rest)?.[0];
    if (!t) throw new NotKnown(rest.slice(0, 12));
    rest = rest.slice(t.length);
    if (/^\s*\n\s*$/.test(t)) out.push("\n");
    else if (!/^(?:\s|#)/.test(t)) out.push(t);
  }
  return out;
}

function read(src: string): Rule[] {
  const t = lex(src);
  let i = 0;
  const is = (x: string) => t[i] === x;
  const take = (x: string) => (is(x) ? (i++, true) : false);
  const need = (x: string) => {
    if (!take(x)) throw new NotKnown(t[i] ?? "the end");
  };
  const gap = () => {
    while (is("\n") || is(";")) i++;
  };
  const field = (s: Scope, n: number) => (n === 0 ? s.fields[0]! : (s.fields[n] ?? ""));
  const get = (s: Scope, name: string): Value => s.vars.get(name) ?? "";
  const list = (s: Scope, name: string) => {
    if (!s.lists.has(name)) s.lists.set(name, new Map());
    return s.lists.get(name)!;
  };

  type Place = { get: Expr; set: (s: Scope, v: Value) => void };
  const primary = (): Expr => {
    const x = t[i++];
    if (x === undefined) throw new NotKnown("the end");
    if (x === "(") {
      const e = expr();
      need(")");
      return e;
    }
    if (x === "!") {
      const e = primary();
      return (s) => (truth(e(s)) ? 0 : 1);
    }
    if (x === "-") {
      const e = primary();
      return (s) => -num(e(s));
    }
    if (x === "++" || x === "--") {
      const p = place(t[i++]!);
      return (s) => {
        const v = num(p.get(s)) + (x === "++" ? 1 : -1);
        p.set(s, v);
        return v;
      };
    }
    if (x.startsWith('"')) {
      const text = x.slice(1, -1).replace(/\\(.)/g, (_, c: string) => ({ n: "\n", t: "\t" })[c] ?? c);
      return () => text;
    }
    if (/^[\d.]/.test(x)) return () => Number(x);
    if (x.startsWith("/") && x.length > 1) {
      const test = toRegExp(x.slice(1, -1).replace(/\\\//g, "/"), { extended: true });
      return (s) => (test.test(s.fields[0]!) ? 1 : 0);
    }
    if ((x === "length" || x === "tolower" || x === "toupper") && (is("(") || x === "length")) {
      let e: Expr = (s) => s.fields[0]!;
      if (take("(") && !take(")")) {
        e = expr();
        need(")");
      }
      return (s) => (x === "length" ? str(e(s)).length : x === "tolower" ? str(e(s)).toLowerCase() : str(e(s)).toUpperCase());
    }
    const p = place(x);
    if (is("++") || is("--")) {
      const up = t[i++] === "++" ? 1 : -1;
      return (s) => {
        const v = num(p.get(s));
        p.set(s, v + up);
        return v;
      };
    }
    return p.get;
  };
  const place = (x: string): Place => {
    if (x === "$") {
      const e = primary();
      return {
        get: (s) => field(s, num(e(s))),
        set: (s, v) => {
          const n = num(e(s));
          if (n === 0) return split(s, str(v));
          while (s.fields.length <= n) s.fields.push("");
          s.fields[n] = str(v);
          s.fields[0] = s.fields.slice(1).join(str(get(s, "OFS")));
          s.vars.set("NF", s.fields.length - 1);
        },
      };
    }
    if (!/^[A-Za-z_]\w*$/.test(x) || is("(")) throw new NotKnown(x);
    if (take("[")) {
      const key = expr();
      need("]");
      return { get: (s) => list(s, x).get(str(key(s))) ?? "", set: (s, v) => void list(s, x).set(str(key(s)), v) };
    }
    return { get: (s) => get(s, x), set: (s, v) => void s.vars.set(x, v) };
  };
  const chain = (next: () => Expr, ops: Record<string, (a: Value, b: Value) => Value>) => (): Expr => {
    let left = next();
    while (t[i] !== undefined && Object.hasOwn(ops, t[i]!)) {
      const op = ops[t[i++]!]!;
      const [a, b] = [left, next()];
      left = (s) => op(a(s), b(s));
    }
    return left;
  };
  const product = chain(primary, { "*": (a, b) => num(a) * num(b), "/": (a, b) => num(a) / num(b), "%": (a, b) => num(a) % num(b) });
  const sum = chain(product, { "+": (a, b) => num(a) + num(b), "-": (a, b) => num(a) - num(b) });
  const startsValue = () => t[i] !== undefined && /^(?:["$(\d.]|[A-Za-z_])/.test(t[i]!) && t[i] !== "in";
  const joinedText = (): Expr => {
    let left = sum();
    while (startsValue()) {
      const [a, b] = [left, sum()];
      left = (s) => str(a(s)) + str(b(s));
    }
    return left;
  };
  const order = (a: Value, b: Value) => (looksNumeric(a) && looksNumeric(b) ? num(a) - num(b) : str(a) < str(b) ? -1 : str(a) > str(b) ? 1 : 0);
  let inPrint = false;
  const compared = (): Expr => {
    const left = joinedText();
    const op = t[i];
    if (op === "~" || op === "!~") {
      i++;
      const raw = t[i]?.startsWith("/") ? toRegExp(t[i++]!.slice(1, -1).replace(/\\\//g, "/"), { extended: true }) : null;
      const e = raw ? null : joinedText();
      return (s) => (raw ?? toRegExp(str(e!(s)), { extended: true })).test(str(left(s))) === (op === "~") ? 1 : 0;
    }
    if (op === undefined || !["==", "!=", "<", "<=", ">", ">="].includes(op)) return left;
    if (op === ">" && inPrint) throw new NotKnown("> inside awk");
    i++;
    const right = joinedText();
    return (s) => {
      const d = order(left(s), right(s));
      return { "==": d === 0, "!=": d !== 0, "<": d < 0, "<=": d <= 0, ">": d > 0, ">=": d >= 0 }[op] ? 1 : 0;
    };
  };
  const and = (): Expr => {
    let left = compared();
    while (take("&&")) {
      const [a, b] = [left, compared()];
      left = (s) => (truth(a(s)) && truth(b(s)) ? 1 : 0);
    }
    return left;
  };
  const or = (): Expr => {
    let left = and();
    while (take("||")) {
      const [a, b] = [left, and()];
      left = (s) => (truth(a(s)) || truth(b(s)) ? 1 : 0);
    }
    return left;
  };
  const expr = (): Expr => {
    const from = i;
    if (/^[A-Za-z_$]/.test(t[i] ?? "")) {
      try {
        const p = place(t[i++]!);
        const op = t[i];
        if (op !== undefined && ["=", "+=", "-=", "*=", "/="].includes(op)) {
          i++;
          const e = expr();
          return (s) => {
            const [a, b] = [num(p.get(s)), e(s)];
            const v = op === "=" ? b : op === "+=" ? a + num(b) : op === "-=" ? a - num(b) : op === "*=" ? a * num(b) : a / num(b);
            p.set(s, v);
            return v;
          };
        }
      } catch (e) {
        if (!(e instanceof NotKnown)) throw e;
      }
      i = from;
    }
    return or();
  };
  const block = (): Stmt => {
    if (!take("{")) return statement();
    const all: Stmt[] = [];
    for (gap(); !take("}"); gap()) all.push(statement());
    return (s, out) => all.forEach((x) => x(s, out));
  };
  const statement = (): Stmt => {
    if (is("{")) return block();
    if (take("print")) {
      const bracket = is("(") && /^(?:[;}\n]|$)/.test(t[t.indexOf(")", i) + 1] ?? "");
      if (bracket) i++;
      const items: Expr[] = [];
      inPrint = !bracket;
      if (!(is(";") || is("}") || is("\n") || t[i] === undefined)) do items.push(expr()); while (take(","));
      inPrint = false;
      if (bracket) need(")");
      return (s, out) => out(`${items.length === 0 ? s.fields[0] : items.map((e) => str(e(s))).join(str(get(s, "OFS")))}\n`);
    }
    if (take("next")) return () => { throw new Next(); };
    if (take("if")) {
      need("(");
      const test = expr();
      need(")");
      const yes = block();
      const at = i;
      gap();
      const no = take("else") ? block() : null;
      if (!no) i = at;
      return (s, out) => (truth(test(s)) ? yes(s, out) : no?.(s, out));
    }
    if (take("for")) {
      need("(");
      const name = t[i++]!;
      if (!take("in")) throw new NotKnown("for, except for (x in list)");
      const from = t[i++]!;
      need(")");
      const body = block();
      return (s, out) => {
        for (const key of [...list(s, from).keys()]) {
          s.vars.set(name, key);
          body(s, out);
        }
      };
    }
    const e = expr();
    return (s) => void e(s);
  };

  const rules: Rule[] = [];
  for (gap(); i < t.length; gap()) {
    if (is("BEGIN") || is("END")) {
      const when = t[i++] as "BEGIN" | "END";
      if (!is("{")) throw new NotKnown(when);
      rules.push({ when, run: block() });
      continue;
    }
    const test = is("{") ? null : expr();
    const run: Stmt = is("{") ? block() : (s, out) => out(`${s.fields[0]}\n`);
    rules.push({ when: test ? (s) => truth(test(s)) : () => true, run });
  }
  return rules;
}

function split(s: Scope, line: string): void {
  const sep = str(s.vars.get("FS") ?? " ");
  const parts = line === "" ? [] : sep === " " ? line.trim().split(/\s+/) : sep.length === 1 ? line.split(sep) : line.split(toRegExp(sep, { extended: true }));
  s.fields = [line, ...parts];
  s.vars.set("NF", parts.length);
}

function runAwk(c: Ctx): number {
  const o = options(c, "F:v:");
  const [program, ...files] = o.rest;
  if (program === undefined) {
    c.err("usage: awk [-F fs][-v var=value][prog | -f progfile][file ...]\n");
    return 2;
  }
  let rules: Rule[];
  try {
    rules = read(program);
  } catch (e) {
    if (!(e instanceof NotKnown)) throw e;
    c.err(`Not in this terminal: this awk program, at \`${e.message.replace("\n", "a new line")}\`. Here awk knows patterns, print, sums, and lists with for (x in list).\n`);
    throw new Refused(2);
  }
  const s: Scope = { fields: [""], vars: new Map<string, Value>([["FS", (o.value("F") ?? " ").replace("\\t", "\t")], ["OFS", " "], ["NR", 0], ["NF", 0]]), lists: new Map() };
  for (const v of o.all("v")) {
    const [name, value] = v.split(/=(.*)/s) as [string, string];
    s.vars.set(name, value);
  }
  for (const r of rules) if (r.when === "BEGIN") r.run(s, c.out);
  if (rules.every((r) => r.when === "BEGIN")) return 0;
  const { texts, failed } = inputs(c, files, (n, why) => `awk: cannot open "${n}" (${why})`);
  let n = 0;
  for (const { text } of texts) {
    for (const line of linesOf(text)) {
      s.vars.set("NR", ++n);
      split(s, line);
      try {
        for (const r of rules) if (typeof r.when === "function" && r.when(s)) r.run(s, c.out);
      } catch (e) {
        if (!(e instanceof Next)) throw e;
      }
    }
  }
  for (const r of rules) if (r.when === "END") r.run(s, c.out);
  return failed ? 2 : 0;
}

export const awk: Tool = { use: "awk [-F sign] '{print $1}' [file...]   awk '$9 == 404 {print $7}'", says: "works with the columns of a text", run: runAwk };
