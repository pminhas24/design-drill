import { Fault } from "../machine.js";
import { CLASSES, escape, toRegExp, TooSlow } from "../regex.js";
import type { Ctx } from "../run.js";
import { awk } from "./awk.js";
import { inputs, joined, linesOf, options, Refused, tryHelp, WAITS, type Tool } from "./options.js";

const cat: Tool = {
  use: "cat [-n] [file...]",
  says: "shows whole files",
  run(c) {
    const o = options(c, "nbA", { number: "n", "show-all": "A" });
    let n = 0;
    let failed = false;
    for (const name of o.rest.length > 0 ? o.rest : ["-"]) {
      const one = inputs(c, [name]);
      failed ||= one.failed;
      const text = one.texts[0]?.text ?? "";
      if (!o.has("n") && !o.has("b") && !o.has("A")) c.out(text);
      else
        for (const line of text.split(/(?<=\n)/)) {
          if (line === "") continue;
          const number = o.has("n") || (o.has("b") && line !== "\n") ? `${String(++n).padStart(6)}\t` : "";
          c.out(number + (o.has("A") ? line.replace(/\t/g, "^I").replace(/\r/g, "^M").replace(/\n/, "$\n") : line));
        }
    }
    return failed ? 1 : 0;
  },
};

const less: Tool = {
  use: "less file",
  says: "shows a file. Here it prints all of it, and you scroll",
  run(c) {
    const { texts, failed } = inputs(c, options(c, "NS").rest);
    for (const { text } of texts) c.out(text);
    return failed ? 1 : 0;
  },
};

/** "-20" is short for "-n 20". */
const short = (args: string[]) => args.map((a, i) => (args[i - 1] === "-n" || args[i - 1] === "-c" ? a : a.replace(/^-(\d+)$/, "-n$1")));

const head: Tool = {
  use: "head [-n number] [file...]",
  says: "shows the first lines",
  run(c) {
    const end = c.name === "tail";
    if (end && c.args.some((a) => /^-[a-z]*[fF]/.test(a) || a.startsWith("--follow"))) {
      c.err("Not in this terminal: tail with -f, as nothing is written while you wait. Leave out -f to see the last lines.\n");
      return 1;
    }
    const o = options(c, "n:c:qv", { lines: "n", bytes: "c", quiet: "q", verbose: "v" }, short(c.args));
    const bytes = o.value("c");
    const wish = bytes ?? o.value("n") ?? "10";
    const read = /^([-+]?)(\d+)([kKM]?)$/.exec(wish);
    if (!read) {
      c.err(`${c.name}: invalid number of ${bytes === undefined ? "lines" : "bytes"}: ‘${wish}’\n`);
      return 1;
    }
    const n = Number(read[2]) * ({ k: 1024, K: 1024, M: 1048576 }[read[3]!] ?? 1);
    const { texts, failed } = inputs(c, o.rest, (name, why) => (why === "Is a directory" ? `${c.name}: error reading '${name}': ${why}` : `${c.name}: cannot open '${name}' for reading: ${why}`));
    texts.forEach(({ name, text }, i) => {
      if ((o.rest.length > 1 && !o.has("q")) || o.has("v")) c.out(`${i > 0 ? "\n" : ""}==> ${name === "-" ? "standard input" : name} <==\n`);
      const parts = bytes === undefined ? text.split(/(?<=\n)/).filter((l) => l !== "") : [...text];
      const cut = end ? (read[1] === "+" ? parts.slice(Math.max(0, n - 1)) : n === 0 ? [] : parts.slice(-n)) : read[1] === "-" ? (n === 0 ? parts : parts.slice(0, -n)) : parts.slice(0, n);
      c.out(cut.join(""));
    });
    return failed ? 1 : 0;
  },
};

const wc: Tool = {
  use: "wc [-l -w -c] [file...]",
  says: "counts lines, words and bytes",
  run(c) {
    const o = options(c, "lwcm", { lines: "l", words: "w", bytes: "c", chars: "m" });
    const shown = ["l", "w", "m", "c"].filter((x) => (o.has("l") || o.has("w") || o.has("c") || o.has("m") ? o.has(x) : x !== "m"));
    const counts = (text: string): Record<string, number> => ({ l: text.split("\n").length - 1, w: text.split(/\s+/).filter(Boolean).length, c: new TextEncoder().encode(text).length, m: [...text].length });
    let folder = false;
    const rows: { name: string; n: Record<string, number> }[] = [];
    let failed = false;
    for (const name of o.rest.length > 0 ? o.rest : ["-"]) {
      const one = inputs(c, [name], (n, why) => ((folder ||= why === "Is a directory"), `wc: ${n}: ${why}`));
      failed ||= one.failed;
      if (one.texts[0]) rows.push({ name, n: counts(one.texts[0].text) });
      else if (folder) rows.push({ name, n: { l: 0, w: 0, c: 0, m: 0 } });
    }
    const many = o.rest.length > 1;
    const total = { l: 0, w: 0, c: 0, m: 0 } as Record<string, number>;
    for (const r of rows) for (const k of Object.keys(total)) total[k]! += r.n[k]!;
    // As wide as the number of bytes in all files, or 7 when the size is not known before.
    const width = shown.length === 1 && !many ? 1 : o.rest.length === 0 || folder || o.rest.includes("-") ? 7 : String(total.c).length;
    const print = (n: Record<string, number>, name: string) => c.out(`${shown.map((k) => String(n[k]).padStart(width)).join(" ")}${name ? ` ${name}` : ""}\n`);
    for (const r of rows) print(r.n, o.rest.length === 0 ? "" : r.name);
    if (many) print(total, "total");
    return failed ? 1 : 0;
  },
};

const numberIn = (text: string) => Number(/^\s*(-?\d*\.?\d+)/.exec(text)?.[1] ?? 0);
const sizeIn = (text: string) => {
  const read = /^\s*(-?\d*\.?\d+)([KMGT]?)/.exec(text);
  return read ? Number(read[1]) * 1024 ** " KMGT".indexOf(read[2] || " ") : 0;
};
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const sort: Tool = {
  use: "sort [-n -r -u -h -f] [-k field] [-t sign] [file...]",
  says: "sorts lines",
  run(c) {
    const o = options(c, "nruhfbk:t:o:c", { "numeric-sort": "n", reverse: "r", unique: "u", "human-numeric-sort": "h", "ignore-case": "f", key: "k", "field-separator": "t", output: "o" });
    const { texts, failed } = inputs(c, o.rest, (n, why) => (why === "Is a directory" ? `sort: read failed: ${n}: ${why}` : `sort: cannot read: ${n}: ${why}`));
    if (failed) return 2;
    const sign = o.value("t");
    type Key = { from: number; to: number; letters: string };
    const keys: Key[] = o.all("k").map((k) => {
      const read = /^(\d+)(?:\.\d+)?([a-zA-Z]*)(?:,(\d+)(?:\.\d+)?([a-zA-Z]*))?$/.exec(k);
      if (!read || read[1] === "0") {
        c.err(`sort: -k ${k}: invalid field specification ‘${k}’\n`);
        throw new Refused(2);
      }
      return { from: Number(read[1]), to: read[3] ? Number(read[3]) : Infinity, letters: read[2]! + (read[4] ?? "") };
    });
    // Without -t, the spaces before a field belong to it.
    const fields = (line: string) => (sign === undefined ? (line.match(/\s*\S+/g) ?? []) : line.split(sign));
    const by = (a: string, b: string, letters: string) => {
      const has = (x: string) => (letters.replace(/b/g, "") === "" ? o.has(x) : letters.includes(x));
      const trim = has("b") || letters.includes("b");
      const [x, y] = trim ? [a.trimStart(), b.trimStart()] : [a, b];
      const order = has("n") ? numberIn(x) - numberIn(y) : has("h") ? sizeIn(x) - sizeIn(y) : has("f") ? compare(x.toUpperCase(), y.toUpperCase()) : compare(x, y);
      return has("r") ? -order : order;
    };
    const sameAs = (a: string, b: string) => {
      if (keys.length === 0) return by(a, b, "");
      const [x, y] = [fields(a), fields(b)];
      for (const k of keys) {
        const pick = (f: string[]) => f.slice(k.from - 1, k.to).join(sign ?? "");
        const order = by(pick(x), pick(y), k.letters);
        if (order !== 0) return order;
      }
      return 0;
    };
    let lines = texts.flatMap((t) => linesOf(t.text));
    lines = lines.map((line) => ({ line })).sort((a, b) => sameAs(a.line, b.line) || (o.has("u") ? 0 : (o.has("r") ? -1 : 1) * compare(a.line, b.line))).map((x) => x.line);
    if (o.has("u")) lines = lines.filter((l, i) => i === 0 || sameAs(lines[i - 1]!, l) !== 0);
    const to = o.value("o");
    if (to === undefined) c.out(joined(lines));
    else c.m.write(to, joined(lines), c.user);
    return 0;
  },
};

const uniq: Tool = {
  use: "uniq [-c -d -u -i] [file]",
  says: "joins equal lines that follow each other",
  run(c) {
    const o = options(c, "cdui", { count: "c", repeated: "d", unique: "u", "ignore-case": "i" });
    const { texts, failed } = inputs(c, o.rest.slice(0, 1));
    if (failed) return 1;
    const groups: { line: string; n: number }[] = [];
    const key = (l: string) => (o.has("i") ? l.toLowerCase() : l);
    for (const line of linesOf(texts[0]!.text)) {
      const last = groups.at(-1);
      if (last && key(last.line) === key(line)) last.n++;
      else groups.push({ line, n: 1 });
    }
    const text = joined(groups.filter((g) => (!o.has("d") || g.n > 1) && (!o.has("u") || g.n === 1)).map((g) => (o.has("c") ? `${String(g.n).padStart(7)} ${g.line}` : g.line)));
    if (o.rest[1] === undefined) c.out(text);
    else c.m.write(o.rest[1], text, c.user);
    return 0;
  },
};

const cut: Tool = {
  use: "cut -d sign -f fields [file...]   cut -c places [file...]",
  says: "cuts columns out of lines",
  run(c) {
    const o = options(c, "d:f:c:b:s", { delimiter: "d", fields: "f", characters: "c", "only-delimited": "s" });
    const list = o.value("f") ?? o.value("c") ?? o.value("b");
    if (list === undefined) return tryHelp(c, "you must specify a list of bytes, characters, or fields");
    const sign = o.value("d") ?? "\t";
    if ([...sign].length !== 1) return tryHelp(c, "the delimiter must be a single character");
    const ranges = list.split(",").map((r) => {
      const read = /^(\d*)(-?)(\d*)$/.exec(r);
      if (!read || r === "-" || r === "" || read[1] === "0") {
        c.err(`cut: ${o.value("f") === undefined ? "byte/character positions are" : "fields are"} numbered from 1\nTry 'cut --help' for more information.\n`);
        throw new Refused(1);
      }
      const from = read[1] ? Number(read[1]) : 1;
      return [from, read[2] ? (read[3] ? Number(read[3]) : Infinity) : from] as const;
    });
    const wanted = (i: number) => ranges.some(([a, b]) => i + 1 >= a && i + 1 <= b);
    const { texts, failed } = inputs(c, o.rest);
    for (const { text } of texts)
      for (const line of linesOf(text)) {
        if (o.value("f") === undefined) c.out(`${[...line].filter((_, i) => wanted(i)).join("")}\n`);
        else if (line.includes(sign)) c.out(`${line.split(sign).filter((_, i) => wanted(i)).join(sign)}\n`);
        else if (!o.has("s")) c.out(`${line}\n`);
      }
    return failed ? 1 : 0;
  },
};

/** The signs in a set of tr, such as a-z, [:upper:] or \n. */
function signs(set: string): string[] {
  const text = set
    .replace(/\[:(\w+):\]/g, (whole, name: string) => (name === "punct" ? "!-/:-@[-`{-~" : name === "space" ? " \t\n\r" : (CLASSES[name] ?? whole)))
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\r/g, "\r")
    .replace(/\\\\/g, "\\");
  const all = [...text];
  const out: string[] = [];
  for (let i = 0; i < all.length; i++) {
    if (all[i + 1] === "-" && all[i + 2] !== undefined) {
      for (let x = all[i]!.charCodeAt(0); x <= all[i + 2]!.charCodeAt(0); x++) out.push(String.fromCharCode(x));
      i += 2;
    } else out.push(all[i]!);
  }
  return out;
}

const tr: Tool = {
  use: "tr [-d -s -c] signs [signs]",
  says: "replaces or removes single signs in what comes through a pipe",
  run(c) {
    const o = options(c, "dsc", { delete: "d", "squeeze-repeats": "s", complement: "c" });
    const [a, b] = o.rest;
    if (a === undefined) return tryHelp(c, "missing operand");
    if (b === undefined && !o.has("d") && !o.has("s")) return tryHelp(c, `missing operand after ‘${a}’\nTwo strings must be given when translating.`);
    if (o.rest.length > 2 || (b !== undefined && o.has("d") && !o.has("s"))) return tryHelp(c, `extra operand ‘${o.rest[o.has("d") ? 1 : 2]}’`);
    if (c.stdin === null) {
      c.err(`Not in this terminal: tr ${WAITS}\n`);
      return 1;
    }
    const from = signs(a);
    const to = b === undefined ? [] : signs(b);
    const inFirst = (x: string) => from.includes(x) !== o.has("c");
    let out = "";
    const squeeze = o.has("s") ? (b === undefined ? inFirst : (x: string) => to.includes(x)) : () => false;
    for (const x of c.stdin) {
      let y = x;
      if (o.has("d") && inFirst(x)) continue;
      if (!o.has("d") && b !== undefined && inFirst(x)) y = o.has("c") ? to.at(-1)! : (to[from.indexOf(x)] ?? to.at(-1)!);
      if (squeeze(y) && out.endsWith(y)) continue;
      out += y;
    }
    c.out(out);
    return 0;
  },
};

const grep: Tool = {
  use: "grep [-i -v -c -n -r -l -w -x -o -E -F -q -h -H] [-A n -B n -C n] pattern [file...]",
  says: "shows the lines that contain something",
  run(c) {
    const o = options(c, "ivcnrRlLwxoEFGqhHsA:B:C:e:m:", {
      "ignore-case": "i", "invert-match": "v", count: "c", "line-number": "n", recursive: "r", "files-with-matches": "l", "files-without-match": "L", "word-regexp": "w", "line-regexp": "x", "only-matching": "o",
      "extended-regexp": "E", "fixed-strings": "F", quiet: "q", silent: "q", "no-filename": "h", "with-filename": "H", "no-messages": "s", "after-context": "A", "before-context": "B", context: "C", regexp: "e", "max-count": "m", color: "G", colour: "G",
    });
    const patterns = o.all("e");
    const rest = [...o.rest];
    if (patterns.length === 0) {
      const p = rest.shift();
      if (p === undefined) {
        c.err("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n");
        return 2;
      }
      patterns.push(...p.split("\n"));
    }
    let tests: RegExp[];
    try {
      tests = patterns.map((p) => toRegExp(o.has("F") ? escape(p) : p, { extended: o.has("E") || o.has("F") || c.name === "egrep", ignoreCase: o.has("i"), word: o.has("w"), line: o.has("x"), all: true }));
    } catch (e) {
      if (e instanceof TooSlow) throw e;
      c.err(`grep: ${(e as Error).message.replace(/^Invalid regular expression: .*$/s, "Invalid regular expression")}\n`);
      return 2;
    }
    const deep = o.has("r") || o.has("R");
    let status = 1;
    let trouble = false;
    const files: { name: string; text: string }[] = [];
    const complain = (name: string, why: string) => {
      trouble = true;
      if (!o.has("s")) c.err(`grep: ${name}: ${why}\n`);
    };
    const add = (name: string) => {
      try {
        const { node } = c.m.get(name, c.user);
        if (node.type === "dir" && deep) {
          if (!c.m.may(c.user, node, 4) || !c.m.may(c.user, node, 1)) throw new Fault("Permission denied");
          for (const [kid, n] of [...node.kids].sort(([a], [b]) => (a < b ? -1 : 1))) if (n.type !== "link") add(`${name.replace(/\/$/, "")}/${kid}`);
        } else files.push({ name, text: c.m.read(name, c.user) });
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        complain(name, e.message);
      }
    };
    if (rest.length === 0 && !deep) {
      if (c.stdin === null) {
        c.err(`Not in this terminal: grep ${WAITS}\n`);
        return 2;
      }
      files.push({ name: "(standard input)", text: c.stdin });
    } else if (rest.length === 0) {
      const from = files.length;
      add(".");
      for (const f of files.slice(from)) f.name = f.name.replace(/^\.\//, "");
    } else for (const name of rest) if (name === "-") files.push({ name: "(standard input)", text: c.stdin ?? "" }); else add(name);

    const withName = o.has("H") || (!o.has("h") && (rest.length > 1 || deep));
    const after = Number(o.value("A") ?? o.value("C") ?? 0);
    const before = Number(o.value("B") ?? o.value("C") ?? 0);
    const most = Number(o.value("m") ?? Infinity);
    let printed = false;
    for (const { name, text } of files) {
      const lines = linesOf(text);
      const hit = (l: string) => tests.some((t) => ((t.lastIndex = 0), t.test(l))) !== o.has("v");
      let hits: number[] = [];
      for (let i = 0; i < lines.length && hits.length < most; i++) if (hit(lines[i]!)) hits.push(i);
      if (hits.length > 0) status = 0;
      if (o.has("q")) continue;
      const label = withName ? `${name}:` : "";
      if (o.has("l") || o.has("L")) {
        if (hits.length > 0 === o.has("l")) c.out(`${name}\n`);
      } else if (o.has("c")) c.out(`${label}${hits.length}\n`);
      else if (o.has("o")) {
        for (const i of hits) for (const t of tests) for (const m of ((t.lastIndex = 0), lines[i]!.matchAll(t))) if (m[0]) c.out(`${label}${o.has("n") ? `${i + 1}:` : ""}${m[0]}\n`);
      } else {
        let last = -1;
        const isHit = new Set(hits);
        const show = [...new Set(hits.flatMap((i) => Array.from({ length: before + after + 1 }, (_, k) => i - before + k)))].filter((i) => i >= 0 && i < lines.length).sort((a, b) => a - b);
        for (const i of show) {
          if ((before || after) && printed && (last === -1 || i > last + 1)) c.out("--\n");
          const sign = isHit.has(i) ? ":" : "-";
          c.out(`${withName ? name + sign : ""}${o.has("n") ? `${i + 1}${sign}` : ""}${lines[i]}\n`);
          last = i;
          printed = true;
        }
      }
    }
    return trouble ? 2 : status;
  },
};

// ---------- sed ----------

type Address = { first: RegExp | number | "$"; second?: RegExp | number | "$"; not: boolean; open?: boolean };
type SedStep = { at: Address | null; run: (line: string, at: { n: number; last: boolean }) => { line?: string; print?: string; drop?: true; stop?: true } };

function readSed(c: Ctx, program: string, extended: boolean): SedStep[] {
  const bad = (why: string): never => {
    c.err(`sed: -e expression #1, char ${program.length}: ${why}\n`);
    throw new Refused(1);
  };
  const steps: SedStep[] = [];
  let i = 0;
  const upTo = (sign: string): string => {
    let out = "";
    for (; i < program.length && program[i] !== sign; i++) {
      if (program[i] === "\\" && program[i + 1] === sign) out += sign === "/" || /[\w,|#@:!%]/.test(sign) ? program[++i]! : `\\${program[++i]!}`;
      else if (program[i] === "\\") out += program[i]! + (program[++i] ?? "");
      else out += program[i]!;
    }
    if (program[i] !== sign) bad("unterminated `s' command");
    i++;
    return out;
  };
  const address = (): Address["first"] | undefined => {
    const n = /^\d+/.exec(program.slice(i))?.[0];
    if (n) {
      i += n.length;
      return Number(n);
    }
    if (program[i] === "$") {
      i++;
      return "$";
    }
    if (program[i] === "/") {
      i++;
      return toRegExp(upTo("/"), { extended });
    }
    return undefined;
  };
  while (i < program.length) {
    if (/[\s;]/.test(program[i]!)) {
      i++;
      continue;
    }
    const first = address();
    let at: Address | null = null;
    if (first !== undefined) {
      at = { first, not: false };
      if (program[i] === ",") {
        i++;
        const second = address();
        if (second === undefined) bad("unexpected `,'");
        at.second = second!;
      }
      while (program[i] === " ") i++;
      if (program[i] === "!") {
        at.not = true;
        i++;
      }
    }
    const what = program[i++];
    if (what === "d") steps.push({ at, run: () => ({ drop: true }) });
    else if (what === "p") steps.push({ at, run: (line) => ({ print: line }) });
    else if (what === "q") steps.push({ at, run: () => ({ stop: true }) });
    else if (what === "s") {
      const sign = program[i++] ?? bad("unterminated `s' command");
      const pattern = upTo(sign);
      const to = upTo(sign);
      const flags = /^[gpiI0-9]*/.exec(program.slice(i))![0];
      i += flags.length;
      if (i < program.length && !/[\s;}]/.test(program[i]!)) bad("unknown option to `s'");
      const which = Number(/\d+/.exec(flags)?.[0] ?? 1);
      const test = toRegExp(pattern, { extended, ignoreCase: /i/i.test(flags), all: true });
      const fill = (m: RegExpMatchArray) => to.replace(/\\(.)|&/gs, (whole, x?: string) => (whole === "&" ? m[0] : /\d/.test(x!) ? (x === "0" ? m[0] : (m[Number(x)] ?? "")) : x === "n" ? "\n" : x === "t" ? "\t" : x!));
      steps.push({
        at,
        run(line) {
          let n = 0;
          let changed = false;
          const next = line.replace(test, (...args) => {
            n++;
            const groups = args.slice(0, args.findIndex((a) => typeof a === "number")) as unknown as RegExpMatchArray;
            if (flags.includes("g") ? n < which : n !== which) return args[0] as string;
            changed = true;
            return fill(groups);
          });
          return changed && flags.includes("p") ? { line: next, print: next } : { line: next };
        },
      });
    } else if (what === "a" || what === "i" || what === "c" || what === "y" || what === "{") {
      c.err(`Not in this terminal: sed with \`${what}\`. It knows s, p, d and q. Use nano for larger changes.\n`);
      throw new Refused(1);
    } else bad(what === undefined ? "missing command" : `unknown command: \`${what}'`);
  }
  return steps;
}

const sed: Tool = {
  use: "sed [-n -E] [-i[.ending]] 's/old/new/g' [file...]   sed -n '5,9p'   sed '/text/d'",
  says: "changes, shows or drops lines",
  run(c) {
    // "-i" takes an ending only when it is joined to it.
    let ending: string | null = null;
    const args = c.args.flatMap((a) => {
      const read = /^(?:-([nEr]*)i(.*)|--in-place(?:=(.*))?)$/s.exec(a);
      if (!read || (ending !== null && !a.startsWith("-"))) return [a];
      ending = read[2] ?? read[3] ?? "";
      return read[1] ? [`-${read[1]}`] : [];
    });
    const o = options(c, "nErse:", { quiet: "n", silent: "n", "regexp-extended": "E", expression: "e" }, args);
    const rest = [...o.rest];
    const programs = o.all("e");
    if (programs.length === 0) {
      const p = rest.shift();
      if (p === undefined) {
        c.err("Usage: sed [OPTION]... {script-only-if-no-other-script} [input-file]...\n");
        return 1;
      }
      programs.push(p);
    }
    const extended = o.has("E") || o.has("r");
    const apply = (text: string): string => {
      const steps = programs.flatMap((p) => readSed(c, p, extended));
      const lines = linesOf(text);
      const ends = text === "" || text.endsWith("\n");
      let out = "";
      const print = (line: string, last: boolean) => void (out += line + (last && !ends ? "" : "\n"));
      for (let n = 1; n <= lines.length; n++) {
        let line = lines[n - 1]!;
        const last = n === lines.length;
        let drop = false;
        let stop = false;
        for (const { at, run } of steps) {
          const fits = (a: Address["first"]) => (typeof a === "number" ? n === a : a === "$" ? last : a.test(line));
          let on = at === null;
          if (at && at.second === undefined) on = fits(at.first);
          else if (at) {
            if (at.open) {
              on = true;
              if (typeof at.second === "number" ? n >= at.second : fits(at.second!)) at.open = false;
            } else if (fits(at.first)) {
              on = true;
              at.open = !(typeof at.second === "number" && at.second <= n) && !(at.second === "$" && last);
            }
          }
          if (at?.not) on = !on;
          if (!on) continue;
          const result = run(line, { n, last });
          if (result.print !== undefined) print(result.print, false);
          if (result.line !== undefined) line = result.line;
          if (result.drop) {
            drop = true;
            break;
          }
          if (result.stop) {
            stop = true;
            break;
          }
        }
        if (!drop && !o.has("n")) print(line, last);
        if (stop) break;
      }
      return out;
    };
    if (ending === null) {
      const { texts, failed } = inputs(c, rest, (n, why) => (why === "Is a directory" ? `sed: couldn't edit ${n}: not a regular file` : `sed: can't read ${n}: ${why}`));
      c.out(apply(texts.map((t) => t.text).join("")));
      return failed ? 2 : 0;
    }
    if (rest.length === 0) {
      c.err("sed: no input files\n");
      return 1;
    }
    let status = 0;
    for (const name of rest) {
      try {
        const text = c.m.read(name, c.user);
        const { node, parent, name: base } = c.m.get(name, c.user);
        const next = apply(text);
        // sed writes a new file beside the old one, so the folder must allow that.
        if (!c.m.may(c.user, parent, 2)) {
          c.err(`sed: couldn't open temporary file ${name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : "."}/sedXXXXXX: Permission denied\n`);
          status = 4;
          continue;
        }
        if (ending !== "") parent.kids.set(base + ending, { ...node });
        if (node.type === "file") Object.assign(node, { text: next, mtime: c.m.clock, ...(c.user.uid !== 0 && { owner: c.user.name }) });
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        c.err(e.message === "Is a directory" ? `sed: couldn't edit ${name}: not a regular file\n` : `sed: can't read ${name}: ${e.message}\n`);
        status = e.message === "Is a directory" ? 4 : 2;
      }
    }
    return status;
  },
};

// ---------- the rest ----------

const tee: Tool = {
  use: "tee [-a] file...",
  says: "writes what comes through a pipe into a file, and shows it too",
  run(c) {
    const o = options(c, "a", { append: "a" });
    if (c.stdin === null) {
      c.err(`Not in this terminal: tee ${WAITS}\n`);
      return 1;
    }
    let status = 0;
    for (const name of o.rest) {
      try {
        c.m.write(name, c.stdin, c.user, { append: o.has("a") });
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        c.err(`tee: ${name}: ${e.message}\n`);
        status = 1;
      }
    }
    c.out(c.stdin);
    return status;
  },
};

const xargs: Tool = {
  use: "xargs [-n number] [-I {}] command [arguments]",
  says: "hands what comes through a pipe to a command as arguments",
  run(c) {
    // Only the options before the command belong to xargs.
    let split = 0;
    while (split < c.args.length && c.args[split]!.startsWith("-")) split += /^-[nILPd]$/.test(c.args[split]!) ? 2 : 1;
    const o = options(c, "n:I:0rtL:", { "max-args": "n", replace: "I", null: "0", "no-run-if-empty": "r" }, c.args.slice(0, split));
    const command = c.args.slice(split);
    if (c.stdin === null) {
      c.err(`Not in this terminal: xargs ${WAITS}\n`);
      return 1;
    }
    if (command.length === 0) command.push("echo");
    const mark = o.value("I");
    const items =
      mark !== undefined ? linesOf(c.stdin).map((l) => l.trim()).filter(Boolean) : o.has("0") ? c.stdin.split("\0").filter(Boolean) : [...c.stdin.matchAll(/(?:"[^"\n]*"|'[^'\n]*'|\\.|[^\s"'\\])+/g)].map((m) => m[0].replace(/"([^"]*)"|'([^']*)'|\\(.)/g, (_, a, b, d) => a ?? b ?? d));
    if (items.length === 0 && (o.has("r") || mark !== undefined)) return 0;
    const size = Number(o.value("n") ?? o.value("L") ?? Infinity);
    const calls: string[][] = [];
    if (mark !== undefined) for (const item of items) calls.push(command.map((a) => a.replaceAll(mark, item)));
    else if (items.length === 0) calls.push(command);
    else for (let i = 0; i < items.length; i += size === Infinity ? items.length : size) calls.push([...command, ...items.slice(i, size === Infinity ? undefined : i + size)]);
    let status = 0;
    for (const args of calls) {
      const s = c.call(args, { stdin: "", tty: false });
      if (s === 127) return 127;
      if (s !== 0) status = 123;
    }
    return status;
  },
};

/** The lines that differ, as steps: kept, only in the first, only in the second. */
function compareLines(a: string[], b: string[]): { sign: " " | "-" | "+"; line: string }[] {
  let from = 0;
  while (from < a.length && from < b.length && a[from] === b[from]) from++;
  let end = 0;
  while (end < a.length - from && end < b.length - from && a.at(-1 - end) === b.at(-1 - end)) end++;
  const [x, y] = [a.slice(from, a.length - end), b.slice(from, b.length - end)];
  const best = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) best[i]![j] = x[i] === y[j] ? best[i + 1]![j + 1]! + 1 : Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
  const out: { sign: " " | "-" | "+"; line: string }[] = a.slice(0, from).map((line) => ({ sign: " ", line }));
  let [i, j] = [0, 0];
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      out.push({ sign: " ", line: x[i++]! });
      j++;
    } else if (i < x.length && (j >= y.length || best[i + 1]![j]! >= best[i]![j + 1]!)) out.push({ sign: "-", line: x[i++]! });
    else out.push({ sign: "+", line: y[j++]! });
  }
  return [...out, ...a.slice(a.length - end).map((line) => ({ sign: " " as const, line }))];
}

const diff: Tool = {
  use: "diff [-u] file file",
  says: "shows how two files differ",
  run(c) {
    const o = options(c, "uq", { unified: "u", brief: "q" });
    if (o.rest.length !== 2) {
      c.err(`diff: ${o.rest.length < 2 ? `missing operand after '${o.rest.at(-1) ?? "diff"}'` : `extra operand '${o.rest[2]}'`}\ndiff: Try 'diff --help' for more information.\n`);
      return 2;
    }
    const { texts, failed } = inputs(c, o.rest);
    if (failed) return 2;
    const [a, b] = texts as [{ name: string; text: string }, { name: string; text: string }];
    if (a.text === b.text) return 0;
    if (o.has("q")) return c.out(`Files ${a.name} and ${b.name} differ\n`), 1;
    const steps = compareLines(linesOf(a.text), linesOf(b.text));
    let [n, k] = [0, 0];
    const at = steps.map((s) => ({ ...s, n: s.sign === "+" ? n : ++n, k: s.sign === "-" ? k : ++k }));
    const blocks: (typeof at)[] = [];
    const room = o.has("u") ? 3 : 0;
    at.forEach((s, i) => {
      if (!at.slice(Math.max(0, i - room), i + room + 1).some((x) => x.sign !== " ")) return;
      const last = blocks.at(-1);
      if (last && at[i - 1] === last.at(-1)) last.push(s);
      else blocks.push([s]);
    });
    const range = (first: number, count: number, comma = true) => (count === 1 ? String(first) : comma ? `${first},${first + count - 1}` : `${first},${count}`);
    if (o.has("u")) {
      const date = (name: string) => `${new Date(c.m.get(name, c.user).node.mtime).toISOString().slice(0, 19).replace("T", " ")}.000000000 +0000`;
      c.out(`--- ${a.name}\t${date(a.name)}\n+++ ${b.name}\t${date(b.name)}\n`);
    }
    for (const block of blocks) {
      const old = block.filter((s) => s.sign !== "+");
      const now = block.filter((s) => s.sign !== "-");
      const from = old[0]?.n ?? block[0]!.n;
      const to = now[0]?.k ?? block[0]!.k;
      if (o.has("u")) {
        c.out(`@@ -${range(from, old.length, false)} +${range(to, now.length, false)} @@\n${block.map((s) => `${s.sign}${s.line}\n`).join("")}`);
        continue;
      }
      c.out(`${range(from, old.length || 1)}${old.length === 0 ? "a" : now.length === 0 ? "d" : "c"}${range(to, now.length || 1)}\n`);
      c.out(old.map((s) => `< ${s.line}\n`).join("") + (old.length > 0 && now.length > 0 ? "---\n" : "") + now.map((s) => `> ${s.line}\n`).join(""));
    }
    return 1;
  },
};

const unescape = (text: string) => text.replace(/\\(n|t|r|\\|e|0?[0-7]{3})/g, (_, x: string) => ({ n: "\n", t: "\t", r: "\r", "\\": "\\", e: "\x1b" })[x] ?? String.fromCharCode(parseInt(x, 8)));

const echo: Tool = {
  use: "echo [-n -e] text",
  says: "prints a text",
  run(c) {
    const args = [...c.args];
    let line = true;
    let signs = false;
    while (/^-[neE]+$/.test(args[0] ?? "")) {
      const o = args.shift()!;
      if (o.includes("n")) line = false;
      if (o.includes("e")) signs = true;
    }
    const text = args.join(" ");
    c.out((signs ? unescape(text) : text) + (line ? "\n" : ""));
    return 0;
  },
};

const printf: Tool = {
  use: "printf 'text\\n' [values]",
  says: "prints a text with values in it",
  run(c) {
    const [format, ...values] = c.args[0] === "--" ? c.args.slice(1) : c.args;
    if (format === undefined) return c.err("printf: usage: printf [-v var] format [arguments]\n"), 2;
    const left = [...values];
    do {
      c.out(
        unescape(format).replace(/%(-?0?\d*)([sdi%])/g, (_, width: string, kind: string) => {
          if (kind === "%") return "%";
          let value = left.shift() ?? (kind === "s" ? "" : "0");
          if (kind !== "s" && !/^-?\d+$/.test(value)) {
            c.err(`bash: printf: ${value}: invalid number\n`);
            value = "0";
          }
          const n = Math.abs(Number(width) || 0);
          return width.startsWith("-") ? value.padEnd(Math.min(n, 1000)) : value.padStart(Math.min(n, 1000), width.startsWith("0") && kind !== "s" ? "0" : " ");
        }),
      );
    } while (left.length > 0 && /%-?0?\d*[sdi]/.test(format));
    return 0;
  },
};

const seq: Tool = {
  use: "seq [from] to",
  says: "counts",
  run(c) {
    const n = c.args.map(Number);
    if (n.length === 0 || n.length > 3 || n.some(Number.isNaN)) return tryHelp(c, n.length === 0 ? "missing operand" : `invalid floating point argument: ‘${c.args.find((a) => Number.isNaN(Number(a))) ?? c.args[3]}’`);
    const [from, step, to] = n.length === 1 ? [1, 1, n[0]!] : n.length === 2 ? [n[0]!, 1, n[1]!] : (n as [number, number, number]);
    const out: string[] = [];
    for (let i = from; step > 0 ? i <= to : step < 0 && i >= to; i += step) if (out.push(String(i)) > 10_000) break;
    c.out(joined(out));
    return 0;
  },
};

const tac: Tool = {
  use: "tac [file...]",
  says: "shows the last line first",
  run(c) {
    const { texts, failed } = inputs(c, options(c, "").rest);
    for (const { text } of texts) c.out(joined(linesOf(text).reverse()));
    return failed ? 1 : 0;
  },
};

const nl: Tool = {
  use: "nl [file]",
  says: "numbers the lines",
  run(c) {
    const { texts, failed } = inputs(c, options(c, "").rest);
    let n = 0;
    for (const { text } of texts) for (const line of linesOf(text)) c.out(line === "" ? "       \n" : `${String(++n).padStart(6)}\t${line}\n`);
    return failed ? 1 : 0;
  },
};

export const TEXT: Record<string, Tool> = {
  cat, less, head, wc, sort, uniq, cut, tr, grep, sed, awk, tee, xargs, diff, echo, printf, seq, tac, nl,
  more: { ...less, use: "more file" },
  tail: { ...head, use: "tail [-n number] [file...]", says: "shows the last lines" },
  egrep: { ...grep, use: "egrep pattern [file...]", says: "the same as grep -E" },
};
