/**
 * Compares a typed shell command with the accepted ones. It only reads the text: nothing is ever run.
 *
 * Two commands count as the same when a shell would treat them the same: spaces, quotes that change nothing, the order of options,
 * joined options (-la) and long names (--all) do not matter. What a question accepts beyond that is listed in the question.
 */

type Spec = {
  /** Short options that take a value, such as n in "head -n 5". */
  value?: string;
  /** Long names of short options. */
  long?: Record<string, string>;
  /** Short options that mean the same. */
  same?: Record<string, string>;
  /** The order of the words matters, and words with one dash are not joined options. */
  raw?: true;
  /** Words that are not paths, where a "/" at the end means something. */
  noPaths?: true;
  /** What the command works on when nothing is given. */
  implied?: string;
  /** Runs the command that follows its own options. */
  wraps?: true;
};

const SPECS: Record<string, Spec> = {
  ls: { long: { all: "a", "almost-all": "A", "human-readable": "h", recursive: "R", reverse: "r", directory: "d", inode: "i" }, implied: "." },
  cd: { implied: "~" },
  mkdir: { value: "m", long: { parents: "p", mode: "m", verbose: "v" } },
  rmdir: { long: { parents: "p" } },
  cp: { long: { recursive: "r", archive: "a", interactive: "i", verbose: "v", "no-clobber": "n", force: "f", update: "u" }, same: { R: "r" } },
  mv: { long: { interactive: "i", verbose: "v", "no-clobber": "n", force: "f" } },
  rm: { long: { recursive: "r", force: "f", interactive: "i", verbose: "v", dir: "d" }, same: { R: "r" } },
  ln: { long: { symbolic: "s", force: "f" } },
  touch: {},
  cat: { long: { number: "n" } },
  less: { long: { "LINE-NUMBERS": "N" } },
  head: { value: "nc", long: { lines: "n", bytes: "c" } },
  tail: { value: "nc", long: { lines: "n", bytes: "c", follow: "f" } },
  wc: { long: { lines: "l", words: "w", bytes: "c", chars: "m" } },
  sort: { value: "kto", long: { "numeric-sort": "n", reverse: "r", unique: "u", key: "k", "field-separator": "t", "human-numeric-sort": "h", output: "o", "ignore-case": "f" } },
  uniq: { value: "fsw", long: { count: "c", repeated: "d", unique: "u", "ignore-case": "i" } },
  cut: { value: "dfcb", long: { delimiter: "d", fields: "f", characters: "c", bytes: "b" } },
  tr: { long: { delete: "d", "squeeze-repeats": "s", complement: "c" }, noPaths: true },
  grep: {
    value: "emABCf",
    long: {
      "ignore-case": "i", "invert-match": "v", count: "c", "line-number": "n", recursive: "r", "files-with-matches": "l", "word-regexp": "w",
      "extended-regexp": "E", "fixed-strings": "F", "only-matching": "o", quiet: "q", silent: "q", "max-count": "m", "after-context": "A",
      "before-context": "B", context: "C", regexp: "e", "no-filename": "h", "with-filename": "H",
    },
    same: { y: "i" },
  },
  zgrep: { value: "emABC", long: { "ignore-case": "i", count: "c", "line-number": "n", "invert-match": "v" } },
  truncate: { value: "s", long: { size: "s" } },
  sed: { value: "ef", long: { quiet: "n", silent: "n", expression: "e", "regexp-extended": "E" }, same: { r: "E" }, noPaths: true },
  awk: { value: "Fvf", long: { "field-separator": "F", assign: "v" }, noPaths: true },
  tee: { long: { append: "a" } },
  diff: { long: { unified: "u", recursive: "r", brief: "q" } },
  find: { raw: true, implied: "." },
  file: {},
  stat: { value: "c", long: { format: "c" } },
  chmod: { long: { recursive: "R", verbose: "v" } },
  chown: { long: { recursive: "R", verbose: "v" } },
  chgrp: { long: { recursive: "R" } },
  useradd: { value: "sGgudc", long: { "create-home": "m", shell: "s", groups: "G", gid: "g", system: "r", "home-dir": "d", uid: "u" } },
  usermod: { value: "sGgudcl", long: { append: "a", groups: "G", shell: "s", lock: "L", unlock: "U" } },
  userdel: { long: { remove: "r" } },
  passwd: { long: { lock: "l", unlock: "u" } },
  sudo: { value: "ugU", long: { user: "u", group: "g", login: "i", list: "l" }, wraps: true },
  xargs: { value: "nIPLd", long: { null: "0", "max-args": "n", "max-procs": "P", replace: "I", "no-run-if-empty": "r" }, wraps: true },
  nohup: { wraps: true },
  time: { wraps: true },
  nice: { value: "n", long: { adjustment: "n" }, wraps: true },
  renice: { value: "npu", long: { priority: "n", pid: "p" } },
  ps: { value: "oCup", long: { sort: "sort", format: "o", forest: "forest" } },
  pgrep: { value: "u", long: { "list-name": "l", "list-full": "a", full: "f", euid: "u" } },
  kill: { value: "s", long: { signal: "s" } },
  pkill: { value: "su", long: { signal: "s", full: "f", euid: "u" } },
  killall: { value: "su", long: { signal: "s", user: "u" } },
  systemctl: { value: "tn", long: { type: "t", lines: "n" } },
  journalctl: {
    value: "unpSUotg",
    long: { unit: "u", lines: "n", priority: "p", since: "S", until: "U", follow: "f", boot: "b", reverse: "r", dmesg: "k", "pager-end": "e", output: "o", catalog: "x", identifier: "t", grep: "g" },
  },
  apt: { long: { yes: "y", "assume-yes": "y" } },
  dpkg: { long: { list: "l", listfiles: "L", search: "S", install: "i", status: "s" } },
  ssh: { value: "piLRDoFJl" },
  scp: { value: "PioF", noPaths: true },
  rsync: { value: "e", long: { archive: "a", verbose: "v", compress: "z", "dry-run": "n", rsh: "e", "human-readable": "h", recursive: "r" }, noPaths: true },
  "ssh-keygen": { value: "tfbCRlN" },
  "ssh-copy-id": { value: "ip" },
  curl: { value: "oXHdumwA", long: { output: "o", "remote-name": "O", head: "I", silent: "s", "show-error": "S", fail: "f", location: "L", verbose: "v", request: "X", header: "H", data: "d", "max-time": "m", "write-out": "w", user: "u" }, noPaths: true },
  wget: { value: "O", long: { "output-document": "O", quiet: "q", continue: "c" }, noPaths: true },
  ping: { value: "ciWw" },
  traceroute: { value: "qwmfp", long: { "max-hops": "m", queries: "q" } },
  tracepath: { value: "m" },
  mtr: { value: "cim", long: { report: "r", "report-cycles": "c", "no-dns": "n", "report-wide": "w" } },
  tcpdump: { value: "icwrs", long: { interface: "i" } },
  nc: { value: "wp" },
  openssl: { raw: true },
  ss: { long: { tcp: "t", udp: "u", listening: "l", numeric: "n", processes: "p", all: "a" } },
  df: { value: "t", long: { "human-readable": "h", inodes: "i", "print-type": "T", type: "t" } },
  du: { value: "d", long: { "human-readable": "h", summarize: "s", "max-depth": "d", all: "a", "one-file-system": "x" }, implied: "." },
  lsblk: { value: "o", long: { fs: "f", output: "o" } },
  mount: { value: "to", long: { types: "t", options: "o", all: "a" } },
  free: { long: { human: "h", mebi: "m" } },
  uname: { long: { all: "a", "kernel-release": "r", machine: "m" } },
  tar: {
    value: "fC",
    long: { create: "c", extract: "x", get: "x", list: "t", gzip: "z", file: "f", verbose: "v", directory: "C" },
  },
  gzip: { long: { decompress: "d", keep: "k" } },
  crontab: { value: "u", long: {} },
  ufw: { raw: true },
  bash: { value: "c" },
  shellcheck: {},
  echo: { noPaths: true },
  printf: { raw: true, noPaths: true },
  date: { value: "d", long: { date: "d", utc: "u" }, noPaths: true },
  dd: { raw: true },
  test: { raw: true },
  "[": { raw: true },
  "[[": { raw: true },
  dig: { raw: true },
  export: { raw: true, noPaths: true },
  alias: { raw: true, noPaths: true },
};

/** Commands people use in place of each other. */
const NAMES: Record<string, string> = { "apt-get": "apt" };
/** Commands that read the files they are given, or else what is piped in, with the same output either way. */
const FILTERS = new Set(["grep", "sort", "head", "tail", "uniq", "cut", "awk", "sed", "less"]);
const SIGNALS: Record<string, string> = { HUP: "1", INT: "2", QUIT: "3", KILL: "9", TERM: "15", CONT: "18", STOP: "19", TSTP: "20" };

/** Put before a sign that the shell leaves alone because it is quoted, as in '*.log'. */
const QUOTED = "\u0001";

type Token = { op: string } | { word: string };
export type Reading = { ok: true; key: string } | { ok: false; problem: string };

/** What a phone keyboard or a copied text may have put in place of the plain signs. */
function plain(line: string): string {
  return line
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/\u2014/g, "--")
    .replace(/[\u2010-\u2013\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, " ")
    .replace(/[\u200B-\u200D\uFEFF\u0001]/g, "")
    .trim()
    .replace(/^\$\s+/, "");
}

function tokens(line: string): Token[] | string {
  const out: Token[] = [];
  let word: string | null = null;
  const end = () => {
    if (word !== null) out.push({ word });
    word = null;
  };
  const isName = (c: string | undefined) => c !== undefined && /[A-Za-z0-9_({?@#*!$]/.test(c);
  for (let i = 0; i < line.length; ) {
    const c = line[i]!;
    if (/\s/.test(c)) {
      end();
      i++;
    } else if (c === "'") {
      const close = line.indexOf("'", i + 1);
      if (close === -1) return "A single quote is not closed.";
      word ??= "";
      for (let j = i + 1; j < close; j++) word += /[*?[~`]/.test(line[j]!) || (line[j] === "$" && isName(line[j + 1])) ? QUOTED + line[j]! : line[j]!;
      i = close + 1;
    } else if (c === '"') {
      word ??= "";
      for (i++; line[i] !== '"'; i++) {
        if (i >= line.length) return "A double quote is not closed.";
        if (line[i] === "\\" && /[$`"\\]/.test(line[i + 1] ?? "")) word += (line[i + 1] === "$" && isName(line[i + 2])) || line[i + 1] === "`" ? QUOTED + line[++i]! : line[++i]!;
        else word += /[*?[~]/.test(line[i]!) ? QUOTED + line[i]! : line[i]!;
      }
      i++;
    } else if (c === "\\") {
      if (i + 1 >= line.length) return "The command ends with a backslash, so the shell would wait for more.";
      word = (word ?? "") + (/[*?[~$`]/.test(line[i + 1]!) ? QUOTED : "") + line[i + 1]!;
      i += 2;
    } else if (c === "$" && line[i + 1] === "(") {
      const close = closing(line, i + 1);
      if (close === -1) return "A bracket is not closed.";
      const inner = line.slice(i + 2, close);
      const read = inner.startsWith("(") ? null : readCommand(inner);
      word = (word ?? "") + `$(${read?.ok ? read.key : inner.replace(/\s+/g, "")})`;
      i = close + 1;
    } else {
      const op: string | undefined = (word === null || /^\d$/.test(word) ? /^(?:&>>|&>|>>|>&|>\||>|<<<|<<|<)/.exec(line.slice(i)) : null)?.[0] ?? /^(?:\|\||\|&|\||&&|&>>|&>|&|;|>>|>&|>|<|\(|\))/.exec(line.slice(i))?.[0];
      if (op) {
        // A digit right before ">" or "<" says which stream is meant.
        if (/[<>]/.test(op) && op[0] !== "&" && word !== null && /^\d$/.test(word)) {
          out.push({ op: (word === "1" && op[0] === ">" ? "" : word === "0" && op[0] === "<" ? "" : word) + op });
          word = null;
        } else {
          end();
          out.push({ op });
        }
        i += op.length;
      } else {
        word = (word ?? "") + c;
        i++;
      }
    }
  }
  end();
  return out;
}

function closing(line: string, open: number): number {
  let depth = 0;
  for (let i = open; i < line.length; i++) {
    if (line[i] === "(") depth++;
    if (line[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** A path in its shortest form. The lessons are about someone called noor, so /home/noor is the home folder. */
const path = (word: string): string => {
  let w = word.replace(/^(?:\$HOME\b|\$\{HOME\}|\/home\/noor(?=\/|$))/, "~");
  if (w.length > 1) w = w.replace(/\/+$/, "") || "/";
  return w.replace(/^(?:\.\/+)+(?=.)/, "");
};

/** The tests of "find" can stand in any order, as long as nothing but "and" joins them. What is done with the results comes last. */
function findInOrder(words: string[]): string[] {
  const tests = words.findIndex((w) => /^[-(!]/.test(w));
  const places = tests === -1 ? words : words.slice(0, tests);
  const rest = tests === -1 ? [] : words.slice(tests);
  const from = places.length > 0 ? places : ["."];
  if (rest.some((w) => /^(?:-o|-or|-not|!|\(|\))$/.test(w))) return [...from, ...rest];
  const pairs: string[] = [];
  while (rest.length > 0 && !/^-(?:exec|execdir|ok|delete|print|print0|printf|ls|prune)$/.test(rest[0]!)) {
    const test = rest.shift()!;
    pairs.push(/^-(?:empty|readable|writable|executable|xdev|mount|depth|daystart)$/.test(test) ? test : `${test} ${rest.shift() ?? ""}`);
  }
  if (rest.length === 1 && rest[0] === "-print") rest.pop();
  return [...from, ...pairs.sort(), ...rest];
}

type Simple = { name: string; options: string[]; words: string[]; redirects: string[] };

function simple(words: string[]): Simple {
  const assigned: string[] = [];
  while (words.length > 1 && /^[A-Za-z_]\w*=/.test(words[0]!)) assigned.push(words.shift()!);
  const typed = words.shift() ?? "";
  const name = NAMES[typed] ?? typed;
  const spec = SPECS[name] ?? {};
  const options: string[] = [];
  const rest: string[] = [];
  const isSignal = name === "kill" || name === "pkill" || name === "killall";
  if (name === "tar" && words[0] && /^[a-zA-Z]+$/.test(words[0])) words[0] = `-${words[0]}`;
  if (spec.raw) {
    rest.push(...words.splice(0));
  }
  const short = (o: string) => spec.same?.[o] ?? o;
  while (words.length > 0) {
    const w = words.shift()!;
    const signal = isSignal ? /^-(?:SIG)?([A-Z]{2,}|\d+)$/.exec(w)?.[1] : undefined;
    if (w === "--") {
      rest.push(...words.splice(0));
    } else if (signal) {
      options.push(`s=${signal}`);
    } else if (w.startsWith("--")) {
      const [, long, value] = /^--([^=]+)(?:=(.*))?$/s.exec(w) ?? [, w.slice(2)];
      const known = spec.long?.[long!];
      if (known === undefined) options.push(w);
      else if (value !== undefined) options.push(`${known}=${value}`);
      else options.push(known.length === 1 && spec.value?.includes(known) && !(name === "tail" && known === "f") ? `${known}=${words.shift() ?? ""}` : known);
    } else if (w.length > 1 && w.startsWith("-")) {
      const count = name === "head" || name === "tail" ? /^-(\d+)$/.exec(w)?.[1] : undefined;
      if (count) options.push(`n=${count}`);
      else
        for (let i = 1; i < w.length; i++) {
          const o = w[i]!;
          if (spec.value?.includes(o)) {
            options.push(`${short(o)}=${w.slice(i + 1) || (words.shift() ?? "")}`);
            break;
          }
          options.push(short(o));
        }
    } else if (spec.wraps) {
      const inner = simple([w, ...words.splice(0)]);
      rest.push(keyOf(inner));
    } else {
      rest.push(w);
    }
  }
  let clean = spec.noPaths ? rest : rest.map(path);
  if (isSignal) {
    for (const [i, o] of options.entries()) if (o.startsWith("s=")) options[i] = `s=${SIGNALS[o.slice(2).replace(/^SIG/, "")] ?? o.slice(2)}`;
    for (let i; (i = options.indexOf("s=15")) !== -1; ) options.splice(i, 1);
  }
  if (name === "systemctl" || name === "journalctl") {
    clean = clean.map((w) => w.replace(/\.service$/, ""));
    for (const [i, o] of options.entries()) options[i] = o.replace(/^(u=.*)\.service$/, "$1");
  }
  // The folder after "tar -C" is a path as well.
  if (name === "tar") for (const [i, o] of options.entries()) if (o.startsWith("C=")) options[i] = `C=${path(o.slice(2))}`;
  if (name === "chmod") clean = clean.map((w, i) => (i === 0 ? w.replace(/^0(?=[0-7]{3}$)/, "") : w));
  // A single "sed -e program" is the same as "sed program", and spaces around the signs of an awk program change nothing.
  if (name === "sed" && options.filter((o) => o.startsWith("e=")).length === 1) clean.unshift(options.splice(options.findIndex((o) => o.startsWith("e=")), 1)[0]!.slice(2));
  if (name === "awk" && clean[0] && !clean[0].includes('"')) clean[0] = clean[0].trim().replace(/\s*([{},;]|==|>|<)\s*/g, "$1");
  if (name === "echo") clean = clean.length > 0 ? [clean.join(" ")] : [];
  if (name === "find") {
    clean = findInOrder(clean);
  } else if (spec.implied && clean.length === 1 && clean[0] === spec.implied) clean = [];
  return { name: [...assigned, name].join(" "), options: [...new Set(options)].sort(), words: clean, redirects: [] };
}

const keyOf = (c: Simple) => JSON.stringify([c.name, c.options, c.words, c.redirects]);

/** One form for all ways to write the same command, or what stops a shell from reading it. */
export function readCommand(line: string): Reading {
  const list = tokens(plain(line));
  if (typeof list === "string") return { ok: false, problem: list };
  if (list.length === 0) return { ok: false, problem: "Type a command first." };
  const parts: { before: string; words: string[]; redirects: string[] }[] = [{ before: "", words: [], redirects: [] }];
  for (let i = 0; i < list.length; i++) {
    const t = list[i]!;
    const now = parts.at(-1)!;
    if ("word" in t) now.words.push(t.word);
    else if (/[<>]/.test(t.op)) {
      const to = list[++i];
      if (!to || !("word" in to)) return { ok: false, problem: `Something is missing after ${t.op}.` };
      // "&> file" and ">& file" are short for "> file 2>&1".
      const both = t.op.startsWith("&") || (t.op === ">&" && !/^[\d-]+$/.test(to.word));
      if (both) now.redirects.push(`${t.op === "&>>" ? ">>" : ">"} ${path(to.word)}`, "2>&1");
      else now.redirects.push(t.op.endsWith("&") ? `${t.op}${to.word}` : `${t.op} ${path(to.word)}`);
    } else {
      if (now.words.length === 0 && now.redirects.length === 0 && t.op !== "(") return { ok: false, problem: `There is no command before ${t.op}.` };
      parts.push({ before: t.op, words: [], redirects: [] });
    }
  }
  const last = parts.at(-1)!;
  if (last.words.length === 0 && last.redirects.length === 0 && parts.length > 1) {
    if (/^[|&]{2}$|^\||^\($/.test(last.before)) return { ok: false, problem: `Something is missing after ${last.before}.` };
    if (last.before === ";") parts.pop();
  }
  const commands = parts.map((p) => ({ before: p.before, ...simple([...p.words]), redirects: p.redirects }));
  // "cat file | sort" and "sort < file" do the same as "sort file".
  const [one, two] = commands;
  if (one && two?.before === "|" && one.name === "cat" && one.options.length === 0 && one.words.length === 1 && one.redirects.length === 0 && (FILTERS.has(two.name) || two.name === "tr" || two.name === "wc") && !two.redirects.some((r) => r.startsWith("<"))) {
    two.redirects.unshift(`< ${one.words[0]}`);
    two.before = "";
    commands.shift();
  }
  const first = commands[0]!;
  const input = first.redirects.findIndex((r) => r.startsWith("< "));
  if (FILTERS.has(first.name) && input !== -1) first.words.push(first.redirects.splice(input, 1)[0]!.slice(2));
  return { ok: true, key: commands.map((c) => `${c.before}${keyOf(c)}`).join("") };
}

/** In the home folder, "~/notes.txt" and "notes.txt" are the same file. */
const fromHome = (key: string) => key.replace(/"~\/(?=[^"])/g, '"').replace(/([<>] )~\/(?=[^"])/g, "$1");

export type Checked = { correct: boolean; /** Why it is not accepted, when that is easy to say. */ hint?: string };

/**
 * Whether a typed command is one of the accepted ones. Ask `readCommand` first whether it can be read at all.
 * `home` says that the person is in their home folder.
 */
export function checkCommand(typed: string, accept: string[], home = false): Checked {
  const key = (line: string) => {
    const r = readCommand(line);
    return r.ok ? (home ? fromHome(r.key) : r.key) : null;
  };
  const mine = key(typed);
  const keys = accept.map(key);
  if (mine !== null && keys.includes(mine)) return { correct: true };
  const lower = key(typed.toLowerCase());
  if (lower !== null && accept.some((a) => key(a.toLowerCase()) === lower)) return { correct: false, hint: "Capital and small letters are different things in Linux. Yours differ from the command." };
  if (keys.includes(key(`sudo ${typed}`))) return { correct: false, hint: "This needs the rights of the administrator, so it has to start with `sudo`." };
  return { correct: false };
}
