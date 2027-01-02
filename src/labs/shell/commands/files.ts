import { blocksOf, DENIED, Fault, IS_DIR, type Machine, MISSING, type DirNode, type Node, NOT_ALLOWED, NOT_DIR, type Packed, type Place, sizeOf, timeOf, type User, umaskOf } from "../machine.js";
import type { Ctx } from "../run.js";
import { globToRegExp } from "../regex.js";
import { linesOf, options, quoted, Refused, tryHelp, type Tool } from "./options.js";

const why = (e: unknown): string => {
  if (e instanceof Fault) return e.message;
  throw e;
};
const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const join = (dir: string, name: string) => (dir.endsWith("/") ? dir + name : `${dir}/${name}`);
const baseOf = (path: string) => path.replace(/\/+$/, "").split("/").at(-1) || "/";

/** As in "-rw-r-----". */
export function modeText(n: Node): string {
  const bits = [6, 3, 0].map((s) => ((n.mode >> s) & 4 ? "r" : "-") + ((n.mode >> s) & 2 ? "w" : "-") + ((n.mode >> s) & 1 ? "x" : "-"));
  const special = (i: number, bit: number, on: string) => {
    if (n.mode & bit) bits[i] = bits[i]!.slice(0, 2) + (bits[i]!.endsWith("x") ? on : on.toUpperCase());
  };
  special(0, 0o4000, "s");
  special(1, 0o2000, "s");
  special(2, 0o1000, "t");
  return { dir: "d", link: "l", file: "-" }[n.type] + bits.join("");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");
export const shortDate = (at: number, now: number): string => {
  const d = new Date(at);
  const old = now - at > 15_778_476_000 || at > now + 3_600_000;
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${old ? ` ${d.getUTCFullYear()}` : `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`}`;
};

/** As in 4.0K or 12M: rounded up, with one digit after the point below ten. `bytes` is the size in bytes. */
export function human(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < 4) {
    value /= 1024;
    unit++;
  }
  if (unit === 0) return String(bytes);
  const tenth = Math.ceil(value * 10 - 1e-9) / 10;
  if (tenth < 10) return `${tenth.toFixed(1)}${" KMGT"[unit]}`;
  const whole = Math.ceil(value - 1e-9);
  return whole >= 1024 && unit < 4 ? `1.0${" KMGT"[unit + 1]}` : `${whole}${" KMGT"[unit]}`;
}

// ---------- looking ----------

const ls: Tool = {
  use: "ls [-l -a -A -h -R -r -t -S -d -1 -F] [name...]",
  says: "lists files and folders",
  run(c) {
    const o = options(c, "laAhRrtSd1F", { all: "a", "almost-all": "A", "human-readable": "h", recursive: "R", reverse: "r", directory: "d" });
    const { m, user } = c;
    let status = 0;
    type Item = { name: string; node: Node };
    const order = (items: Item[]) => {
      items.sort((a, b) => (o.has("S") ? sizeOf(b.node) - sizeOf(a.node) : 0) || (o.has("t") ? b.node.mtime - a.node.mtime : 0) || byName(a.name, b.name));
      return o.has("r") ? items.reverse() : items;
    };
    const mark = (n: Node) => (!o.has("F") ? "" : n.type === "dir" ? "/" : n.type === "link" ? (o.has("l") ? "" : "@") : n.mode & 0o111 ? "*" : "");
    const label = (name: string) => (c.tty ? quoted(name) : name);
    const show = (items: Item[], total: boolean, /** Not shown here, but they count for the width of the columns. */ others: Item[] = []) => {
      if (!o.has("l")) {
        const names = items.map((i) => label(i.name) + mark(i.node));
        if (names.length > 0) c.out(c.tty && !o.has("1") ? `${names.join("  ")}\n` : `${names.join("\n")}\n`);
        return;
      }
      if (total) {
        const sum = items.reduce((n, i) => n + blocksOf(i.node), 0);
        c.out(`total ${o.has("h") ? (sum === 0 ? "0" : human(sum * 1024)) : sum}\n`);
      }
      const row = ({ name, node }: Item) => ({
        mode: modeText(node),
        links: String(node.type === "dir" ? 2 + [...node.kids.values()].filter((k) => k.type === "dir").length : 1),
        owner: node.owner,
        group: node.group,
        size: o.has("h") ? human(sizeOf(node)) : String(sizeOf(node)),
        date: shortDate(node.mtime, m.clock),
        name: label(name) + mark(node) + (node.type === "link" ? ` -> ${node.to}` : ""),
      });
      const rows = items.map(row);
      const all = [...rows, ...others.map(row)];
      const width = (key: "links" | "owner" | "group" | "size") => Math.max(0, ...all.map((r) => r[key].length));
      for (const r of rows) c.out(`${r.mode} ${r.links.padStart(width("links"))} ${r.owner.padEnd(width("owner"))} ${r.group.padEnd(width("group"))} ${r.size.padStart(width("size"))} ${r.date} ${r.name}\n`);
    };
    const places = o.rest.length > 0 ? o.rest : ["."];
    const single: Item[] = [];
    const folders: { name: string; node: DirNode }[] = [];
    for (const name of places) {
      try {
        const { node } = m.get(name, user, !o.has("l") && !o.has("d"));
        if (node.type === "dir" && !o.has("d")) folders.push({ name, node });
        else single.push({ name, node });
      } catch (e) {
        c.err(`ls: cannot access '${name}': ${why(e)}\n`);
        status = 2;
      }
    }
    show(order(single), false, folders);
    let first = single.length === 0;
    const many = places.length > 1 || o.has("R");
    const open = (name: string, node: DirNode) => {
      if (!m.may(user, node, 4)) {
        c.err(`ls: cannot open directory '${name}': ${DENIED}\n`);
        status = Math.max(status, places.includes(name) ? 2 : 1);
        return;
      }
      if (!first) c.out("\n");
      first = false;
      if (many) c.out(`${label(name)}:\n`);
      const all = [...node.kids].map(([n, k]) => ({ name: n, node: k }));
      const items = order([
        ...(o.has("a") ? [{ name: ".", node: node as Node }, { name: "..", node: m.get(`${m.absolute(name)}/..`, { ...user, uid: 0 }).node }] : []),
        ...all.filter((i) => o.has("a") || o.has("A") || !i.name.startsWith(".")),
      ]);
      show(items, true);
      if (o.has("R")) for (const i of items) if (i.node.type === "dir" && i.name !== "." && i.name !== "..") open(join(name, i.name), i.node);
    };
    for (const f of order(folders as Item[])) open(f.name, f.node as DirNode);
    return status;
  },
};

const cd: Tool = {
  use: "cd [folder]",
  says: "goes to a folder; without one, to your home folder",
  run({ m, args, user, out, err }) {
    if (args.length > 1) {
      err("bash: cd: too many arguments\n");
      return 1;
    }
    const to = args[0] === "-" ? (m.env.get("OLDPWD") ?? m.cwd) : (args[0] ?? m.env.get("HOME")!);
    try {
      const { node } = m.get(to === "" ? "." : to, user);
      if (node.type !== "dir") throw new Fault(NOT_DIR);
      if (!m.may(user, node, 1)) throw new Fault(DENIED);
      m.env.set("OLDPWD", m.cwd);
      m.cwd = m.absolute(to);
      if (args[0] === "-") out(`${m.cwd}\n`);
      return 0;
    } catch (e) {
      err(`bash: cd: ${to}: ${why(e)}\n`);
      return 1;
    }
  },
};

const pwd: Tool = { use: "pwd", says: "shows the folder you are in", run: ({ m, out }) => (out(`${m.cwd}\n`), 0) };

const stat: Tool = {
  use: "stat [-c format] name...",
  says: "shows details of a file",
  run(c) {
    const o = options(c, "c:", { format: "c", printf: "c" });
    if (o.rest.length === 0) return tryHelp(c, "missing operand");
    let status = 0;
    for (const name of o.rest) {
      try {
        const { node: n } = c.m.get(name, c.user, false);
        const gid = c.m.gidOf(n.group);
        const uid = c.m.person(n.owner)?.uid ?? 0;
        const octal = (n.mode & 0o7777).toString(8);
        const kind = n.type === "dir" ? "directory" : n.type === "link" ? "symbolic link" : sizeOf(n) === 0 ? "regular empty file" : "regular file";
        const date = `${new Date(n.mtime).toISOString().slice(0, 19).replace("T", " ")}.000000000 +0000`;
        const format = o.value("c");
        if (format !== undefined) {
          const values: Record<string, string> = { a: octal, A: modeText(n), U: n.owner, G: n.group, u: String(uid), g: String(gid), n: name, s: String(sizeOf(n)), F: kind, y: date, Y: String(Math.floor(n.mtime / 1000)), "%": "%" };
          c.out(`${format.replace(/%([aAUGugnsFyY%])/g, (_, k: string) => values[k]!)}\n`);
          continue;
        }
        c.out(`  File: ${name}${n.type === "link" ? ` -> ${n.to}` : ""}\n  Size: ${sizeOf(n)}\t${kind}\nAccess: (${octal.padStart(4, "0")}/${modeText(n)})  Uid: (${String(uid).padStart(5)}/${n.owner.padStart(8)})   Gid: (${String(gid).padStart(5)}/${n.group.padStart(8)})\nModify: ${date}\n`);
      } catch (e) {
        c.err(`stat: cannot statx '${name}': ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

const file: Tool = {
  use: "file name...",
  says: "says what kind of file it is",
  run(c) {
    const { rest } = options(c, "");
    const width = Math.max(...rest.map((n) => n.length)) + 2;
    for (const name of rest) {
      let says: string;
      try {
        const { node } = c.m.get(name, c.user, false);
        if (node.type === "dir") says = node.mode & 0o1000 ? "sticky, directory" : "directory";
        else if (node.type === "link") says = `symbolic link to ${node.to}`;
        else if (node.packed) says = "gzip compressed data, from Unix";
        else if (node.text === "") says = "empty";
        else if (!c.m.may(c.user, node, 4)) says = "regular file, no read permission";
        else {
          const text = /[^\x00-\x7F]/.test(node.text) ? "Unicode text, UTF-8 text" : "ASCII text";
          says = /^#!.*\bbash/.test(node.text) ? `Bourne-Again shell script, ${text} executable` : /^#!.*\bsh/.test(node.text) ? `POSIX shell script, ${text} executable` : text;
        }
      } catch {
        says = `cannot open \`${name}' (${MISSING})`;
      }
      c.out(`${`${name}:`.padEnd(width)}${says}\n`);
    }
    return 0;
  },
};

const readlink: Tool = {
  use: "readlink [-f] link",
  says: "shows where a link leads",
  run(c) {
    const o = options(c, "f", { canonicalize: "f" });
    if (o.rest.length === 0) return tryHelp(c, "missing operand");
    let status = 0;
    for (const name of o.rest) {
      try {
        if (o.has("f") || c.name === "realpath") {
          c.out(`${c.m.find(name, c.user).path}\n`);
          continue;
        }
        const { node } = c.m.get(name, c.user, false);
        if (node.type === "link") c.out(`${node.to}\n`);
        else status = 1;
      } catch (e) {
        if (c.name === "realpath") c.err(`realpath: ${name}: ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

// ---------- changing ----------

const mkdir: Tool = {
  use: "mkdir [-p -v] [-m mode] folder...",
  says: "makes a folder",
  run(c) {
    const o = options(c, "pvm:", { parents: "p", mode: "m", verbose: "v" });
    if (o.rest.length === 0) return tryHelp(c, "missing operand");
    const wish = o.value("m");
    const mode = wish === undefined ? undefined : newMode(wish, 0o777, true, 0);
    if (mode === null) {
      c.err(`mkdir: invalid mode ‘${wish}’\n`);
      return 1;
    }
    let status = 0;
    const make = (path: string, last: boolean) => {
      const { node, parent, name } = c.m.find(path.replace(/\/+$/, "") || "/", c.user);
      if (node) {
        if (o.has("p") && node.type === "dir") return;
        throw new Fault("File exists");
      }
      c.m.mayChange(c.user, parent);
      const made = c.m.folder((last && mode !== undefined ? mode : 0o777 & ~umaskOf(c.user)) | (parent.mode & 0o2000), c.user.name, c.m.groupIn(parent, c.user));
      parent.kids.set(name, made);
      parent.mtime = c.m.clock;
      if (o.has("v")) c.out(`mkdir: created directory '${path}'\n`);
    };
    for (const path of o.rest) {
      let at = path;
      try {
        if (o.has("p")) {
          const names = path.split("/").filter(Boolean);
          names.forEach((_, i) => {
            at = (path.startsWith("/") ? "/" : "") + names.slice(0, i + 1).join("/");
            make(at, i === names.length - 1);
          });
        } else make(path, true);
      } catch (e) {
        c.err(`mkdir: cannot create directory ‘${at}’: ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

const rmdir: Tool = {
  use: "rmdir folder...",
  says: "removes an empty folder",
  run(c) {
    const { rest } = options(c, "");
    if (rest.length === 0) return tryHelp(c, "missing operand");
    let status = 0;
    for (const path of rest) {
      try {
        const { node, parent, name } = c.m.get(path, c.user, false);
        if (node.type !== "dir") throw new Fault(NOT_DIR);
        if (node.kids.size > 0) throw new Fault("Directory not empty");
        c.m.mayRemove(c.user, parent, node);
        parent.kids.delete(name);
      } catch (e) {
        c.err(`rmdir: failed to remove '${path}': ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

const touch: Tool = {
  use: "touch file...",
  says: "creates an empty file, or renews its date",
  run(c) {
    const o = options(c, "c", { "no-create": "c" });
    if (o.rest.length === 0) return tryHelp(c, "missing file operand");
    let status = 0;
    for (const path of o.rest) {
      try {
        const { node } = c.m.find(path, c.user);
        if (node) {
          if (c.user.uid !== 0 && node.owner !== c.user.name && !c.m.may(c.user, node, 2)) throw new Fault(DENIED);
          node.mtime = c.m.clock;
        } else if (!o.has("c")) {
          if (path.endsWith("/")) throw new Fault(MISSING);
          c.m.write(path, "", c.user);
        }
      } catch (e) {
        c.err(`touch: cannot touch '${path}': ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

type Copying = { keep: boolean; recursive: boolean; verbose: boolean; skip: boolean };

function copyInto(c: Ctx, from: string, node: Node, to: string, how: Copying): boolean {
  const { m, user } = c;
  const shared = (old?: Node) => ({
    owner: how.keep && user.uid === 0 ? node.owner : user.name,
    group: how.keep && user.uid === 0 ? node.group : user.group,
    mtime: how.keep ? node.mtime : m.clock,
    mode: old && !how.keep ? old.mode : how.keep ? node.mode : node.mode & 0o777 & ~umaskOf(user),
  });
  let at: Place;
  try {
    at = m.find(to, user);
  } catch (e) {
    c.err(`cp: cannot create ${node.type === "dir" ? "directory" : "regular file"} '${to}': ${why(e)}\n`);
    return false;
  }
  try {
    if (node.type === "dir") {
      if (!m.may(user, node, 4) || !m.may(user, node, 1)) {
        c.err(`cp: cannot open directory '${from}' for reading: ${DENIED}\n`);
        return false;
      }
      let target = at.node;
      if (!target) {
        m.mayChange(user, at.parent);
        target = { type: "dir", kids: new Map(), ...shared() };
        if (!how.keep) target.group = m.groupIn(at.parent, user);
        at.parent.kids.set(at.name, target);
        if (how.verbose) c.out(`'${from}' -> '${to}'\n`);
      } else if (target.type !== "dir") {
        c.err(`cp: cannot overwrite non-directory '${to}' with directory '${from}'\n`);
        return false;
      }
      // Copied first, so that a folder can be copied into itself without an end.
      return [...node.kids].map(([name, kid]) => copyInto(c, join(from, name), kid, join(to, name), how)).every(Boolean);
    }
    if (node.type === "file" && !m.may(user, node, 4)) {
      c.err(`cp: cannot open '${from}' for reading: ${DENIED}\n`);
      return false;
    }
    if (at.node === node) {
      c.err(`cp: '${from}' and '${to}' are the same file\n`);
      return false;
    }
    if (at.node?.type === "dir") {
      c.err(`cp: cannot overwrite directory '${to}' with non-directory\n`);
      return false;
    }
    if (at.node && how.skip) {
      c.err(`cp: not replacing '${to}'\n`);
      return false;
    }
    if (at.node?.type === "file" && node.type === "file") {
      if (!m.may(user, at.node, 2)) throw new Fault(DENIED);
      at.node.text = node.text;
      if (node.packed) at.node.packed = node.packed;
      else delete at.node.packed;
      Object.assign(at.node, { mtime: shared(at.node).mtime, ...(how.keep && { mode: node.mode }) });
    } else {
      m.mayChange(user, at.parent);
      const copy = { ...node, ...shared() };
      if (!how.keep) copy.group = m.groupIn(at.parent, user);
      at.parent.kids.set(at.name, copy);
      at.parent.mtime = m.clock;
    }
    if (how.verbose) c.out(`'${from}' -> '${to}'\n`);
    return true;
  } catch (e) {
    c.err(`cp: cannot create ${node.type === "dir" ? "directory" : "regular file"} '${to}': ${why(e)}\n`);
    return false;
  }
}

/** Where cp, mv and ln put things: into the last argument when it is a folder, else under that name. */
function targets(c: Ctx, names: string[], folder?: string): { from: string; to: string }[] | number {
  if (names.length === 0) return tryHelp(c, "missing file operand");
  if (folder === undefined && names.length === 1) return tryHelp(c, `missing destination file operand after '${names[0]}'`);
  const sources = folder === undefined ? names.slice(0, -1) : names;
  const last = folder ?? names.at(-1)!;
  let into: Node | null = null;
  let problem = MISSING;
  try {
    into = c.m.find(last, c.user).node;
    if (into) problem = NOT_DIR;
  } catch (e) {
    problem = why(e);
  }
  if (into?.type === "dir") return sources.map((from) => ({ from, to: join(last, baseOf(from)) }));
  if (sources.length > 1 || folder !== undefined) {
    c.err(`${c.name}: target '${last}': ${problem}\n`);
    return 1;
  }
  if (last.endsWith("/") && into === null && c.m.find(sources[0]!, c.user).node?.type !== "dir") {
    c.err(c.name === "cp" ? `cp: cannot create regular file '${last}': Not a directory\n` : `${c.name}: cannot move '${sources[0]}' to '${last}': Not a directory\n`);
    return 1;
  }
  return [{ from: sources[0]!, to: last.replace(/(.)\/+$/, "$1") }];
}

const cp: Tool = {
  use: "cp [-r -a -p -n -v] from... to",
  says: "copies files; -r also folders",
  run(c) {
    const o = options(c, "rRapnvft:", { recursive: "r", archive: "a", preserve: "p", "no-clobber": "n", verbose: "v", force: "f", "target-directory": "t" });
    const list = targets(c, o.rest, o.value("t"));
    if (typeof list === "number") return list;
    const how: Copying = { keep: o.has("a") || o.has("p"), recursive: o.has("r") || o.has("R") || o.has("a"), verbose: o.has("v"), skip: o.has("n") };
    let status = 0;
    for (const { from, to } of list) {
      let node: Node;
      let path: string;
      try {
        ({ node, path } = c.m.get(from, c.user, !how.recursive));
      } catch (e) {
        c.err(`cp: cannot stat '${from}': ${why(e)}\n`);
        status = 1;
        continue;
      }
      if (node.type === "dir" && !how.recursive) {
        c.err(`cp: -r not specified; omitting directory '${from}'\n`);
        status = 1;
      } else if (node.type === "dir" && `${c.m.absolute(to)}/`.startsWith(`${path}/`)) {
        c.err(`cp: cannot copy a directory, '${from}', into itself, '${to}'\n`);
        status = 1;
      } else if (!copyInto(c, from, node, to, how)) status = 1;
    }
    return status;
  },
};

const mv: Tool = {
  use: "mv [-n -v] from... to",
  says: "moves or renames files and folders",
  run(c) {
    const o = options(c, "nvfit:", { "no-clobber": "n", verbose: "v", force: "f", interactive: "i", "target-directory": "t" });
    let list: ReturnType<typeof targets>;
    try {
      list = targets(c, o.rest, o.value("t"));
    } catch (e) {
      c.err(`mv: cannot stat '${o.rest[0]}': ${why(e)}\n`);
      return 1;
    }
    if (typeof list === "number") return list;
    let status = 0;
    for (const { from, to } of list) {
      let source: Place & { node: Node };
      try {
        source = c.m.get(from, c.user, false);
      } catch (e) {
        c.err(`mv: cannot stat '${from}': ${why(e)}\n`);
        status = 1;
        continue;
      }
      try {
        const target = c.m.find(to, c.user, false);
        if (target.node === source.node) {
          c.err(`mv: '${from}' and '${to}' are the same file\n`);
          status = 1;
          continue;
        }
        if (source.node.type === "dir" && `${target.path}/`.startsWith(`${source.path}/`)) {
          c.err(`mv: cannot move '${from}' to a subdirectory of itself, '${to}'\n`);
          status = 1;
          continue;
        }
        if (target.node && o.has("n")) {
          c.err(`mv: not replacing '${to}'\n`);
          status = 1;
          continue;
        }
        if (target.node?.type === "dir" && source.node.type !== "dir") {
          c.err(`mv: cannot overwrite directory '${to}' with non-directory '${from}'\n`);
          status = 1;
          continue;
        }
        if (source.node.type === "dir" && target.node && target.node.type !== "dir") {
          c.err(`mv: cannot overwrite non-directory '${to}' with directory '${from}'\n`);
          status = 1;
          continue;
        }
        if (target.node?.type === "dir" && target.node.kids.size > 0) throw new Fault("Directory not empty");
        c.m.mayRemove(c.user, source.parent, source.node);
        c.m.mayChange(c.user, target.parent);
        if (target.node) c.m.mayRemove(c.user, target.parent, target.node);
        source.parent.kids.delete(source.name);
        target.parent.kids.set(target.name, source.node);
        source.parent.mtime = target.parent.mtime = c.m.clock;
        if (o.has("v")) c.out(`renamed '${from}' -> '${to}'\n`);
      } catch (e) {
        c.err(`mv: cannot move '${from}' to '${to}': ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

const rm: Tool = {
  use: "rm [-r -f -v] name...",
  says: "deletes files; -r also folders. There is no way back",
  run(c) {
    if (c.args.some((a) => /^-[a-zA-Z]*[iI]/.test(a))) {
      c.err("Not in this terminal: rm with -i, as it cannot ask questions. Look with ls first.\n");
      return 1;
    }
    const o = options(c, "rRfvd", { recursive: "r", force: "f", verbose: "v", dir: "d" });
    if (o.rest.length === 0) return o.has("f") ? 0 : tryHelp(c, "missing operand");
    const deep = o.has("r") || o.has("R");
    let status = 0;
    const refuse = (path: string, text: string) => {
      c.err(`rm: cannot remove '${path}': ${text}\n`);
      status = 1;
      return false;
    };
    const remove = (path: string, name: string, node: Node, parent: DirNode): boolean => {
      if (node.type === "dir") {
        if (!deep && !(o.has("d") && node.kids.size === 0)) return refuse(path, IS_DIR);
        if (node.kids.size > 0 && !(c.m.may(c.user, node, 4) && c.m.may(c.user, node, 1))) return refuse(path, DENIED);
        const gone = [...node.kids].map(([n, k]) => remove(join(path, n), n, k, node));
        if (!gone.every(Boolean)) return false;
      }
      try {
        c.m.mayRemove(c.user, parent, node);
      } catch (e) {
        return refuse(path, why(e));
      }
      parent.kids.delete(name);
      parent.mtime = c.m.clock;
      if (o.has("v")) c.out(`removed ${node.type === "dir" ? "directory " : ""}'${path}'\n`);
      return true;
    };
    for (const path of o.rest) {
      if (deep && /(^|\/)\.\.?\/*$/.test(path)) {
        c.err(`rm: refusing to remove '.' or '..' directory: skipping '${path}'\n`);
        status = 1;
        continue;
      }
      try {
        const { node, parent, name, path: full } = c.m.get(path, c.user, false);
        if (full === "/") {
          c.err("rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe\n");
          status = 1;
        } else remove(path, name, node, parent);
      } catch (e) {
        const text = why(e);
        if (!(o.has("f") && (text === MISSING || text === NOT_DIR))) refuse(path, text);
      }
    }
    return status;
  },
};

const ln: Tool = {
  use: "ln -s [-f] target link",
  says: "makes a link that leads to another place",
  run(c) {
    const o = options(c, "sfn", { symbolic: "s", force: "f", "no-dereference": "n" });
    if (!o.has("s")) {
      c.err("Not in this terminal: ln without -s. It makes only symbolic links.\n");
      return 1;
    }
    const [target, name = target && baseOf(target)] = o.rest;
    if (target === undefined || name === undefined) return tryHelp(c, "missing file operand");
    let link = name;
    try {
      const into = c.m.find(link, c.user, !o.has("n"));
      if (into.node?.type === "dir") link = join(link, baseOf(target));
      const { node, parent, name: last } = c.m.find(link, c.user, false);
      if (node && !o.has("f")) throw new Fault("File exists");
      c.m.mayChange(c.user, parent);
      parent.kids.set(last, { type: "link", mode: 0o777, owner: c.user.name, group: c.m.groupIn(parent, c.user), mtime: c.m.clock, to: target });
      parent.mtime = c.m.clock;
      return 0;
    } catch (e) {
      c.err(`ln: failed to create symbolic link '${link}': ${why(e)}\n`);
      return 1;
    }
  },
};

// ---------- permissions ----------

/** The mode after "755" or "u+x,go-w". Null when it makes no sense. */
export function newMode(text: string, old: number, folder: boolean, umask: number): number | null {
  if (/^[0-7]{1,4}$/.test(text)) {
    const value = parseInt(text, 8);
    // Three digits leave the setgid bit of a folder alone.
    return folder && text.length < 5 ? value | (old & 0o6000) : value;
  }
  let mode = old;
  for (const clause of text.split(",")) {
    const read = /^([ugoa]*)((?:[-+=][rwxXst]*|[-+=][ugo])+)$/.exec(clause);
    if (!read) return null;
    const who = read[1] === "" || read[1]!.includes("a") ? "ugo" : read[1]!;
    // Without a letter for who, the umask holds back what it always does.
    const held = read[1] === "" ? umask : 0;
    for (const [, sign, perms] of read[2]!.matchAll(/([-+=])([rwxXstugo]*)/g)) {
      for (const w of who) {
        const shift = { u: 6, g: 3, o: 0 }[w]!;
        let bits = 0;
        let extra = 0;
        for (const p of perms!) {
          if (p === "r") bits |= 4;
          else if (p === "w") bits |= 2;
          else if (p === "x" || (p === "X" && (folder || mode & 0o111))) bits |= 1;
          else if (p === "s") extra |= w === "u" ? 0o4000 : w === "g" ? 0o2000 : 0;
          else if (p === "t") extra |= 0o1000;
          else if (p !== "X") bits |= (old >> { u: 6, g: 3, o: 0 }[p]!) & 7;
        }
        bits &= ~(held >> shift);
        if (sign === "+") mode |= (bits << shift) | extra;
        else if (sign === "-") mode &= ~((bits << shift) | extra);
        else mode = (mode & ~(7 << shift)) | (bits << shift) | extra;
      }
    }
  }
  return mode;
}

/** Runs `change` on a path and, with -R, on everything below it. */
function each(c: Ctx, path: string, deep: boolean, change: (path: string, node: Node) => boolean): boolean {
  let node: Node;
  try {
    ({ node } = c.m.get(path, c.user, true));
  } catch (e) {
    c.err(`${c.name}: cannot access '${path}': ${why(e)}\n`);
    return false;
  }
  const walk = (at: string, n: Node): boolean => {
    let good = n.type === "link" || change(at, n);
    if (!deep || n.type !== "dir") return good;
    if (!c.m.may(c.user, n, 4)) {
      c.err(`${c.name}: cannot read directory '${at}': ${DENIED}\n`);
      return false;
    }
    for (const [name, kid] of n.kids) good = walk(join(at, name), kid) && good;
    return good;
  };
  return walk(path, node);
}

const chmod: Tool = {
  use: "chmod [-R -v] mode name...",
  says: "changes permissions, as in chmod 640 or chmod u+x",
  run(c) {
    // "-x" and the like are modes and not options.
    const at = c.args.findIndex((a) => /^-[rwxXst,ugoa=+-]+$/.test(a));
    const args = at === -1 ? c.args : [...c.args.slice(0, at), "--", ...c.args.slice(at)];
    const o = options(c, "Rv", { recursive: "R", verbose: "v" }, args);
    const [mode, ...names] = o.rest;
    if (mode === undefined) return tryHelp(c, "missing operand");
    if (names.length === 0) return tryHelp(c, `missing operand after ‘${mode}’`);
    if (newMode(mode, 0, false, 0) === null) return tryHelp(c, `invalid mode: ‘${mode}’`);
    const good = names.map((name) =>
      each(c, name, o.has("R"), (path, n) => {
        if (c.user.uid !== 0 && n.owner !== c.user.name) {
          c.err(`chmod: changing permissions of '${path}': ${NOT_ALLOWED}\n`);
          return false;
        }
        const before = modeText(n).slice(1);
        const old = n.mode;
        n.mode = newMode(mode, n.mode, n.type === "dir", umaskOf(c.user))!;
        if (o.has("v")) {
          const four = (x: number) => x.toString(8).padStart(4, "0");
          c.out(old === n.mode ? `mode of '${path}' retained as ${four(old)} (${before})\n` : `mode of '${path}' changed from ${four(old)} (${before}) to ${four(n.mode)} (${modeText(n).slice(1)})\n`);
        }
        return true;
      }),
    );
    return good.every(Boolean) ? 0 : 1;
  },
};

const chown: Tool = {
  use: "chown [-R] owner[:group] name...",
  says: "changes the owner; only root may",
  run(c) {
    const o = options(c, "Rv", { recursive: "R", verbose: "v" });
    const [who, ...names] = o.rest;
    if (who === undefined) return tryHelp(c, "missing operand");
    if (names.length === 0) return tryHelp(c, `missing operand after ‘${who}’`);
    const { m, user } = c;
    let owner: string | undefined;
    let group: string | undefined;
    if (c.name === "chgrp") group = who;
    else {
      const [a, b] = who.split(/[:.](.*)/s) as [string, string | undefined];
      owner = a || undefined;
      group = b === "" ? m.person(a)?.group : b;
    }
    if (owner !== undefined && !m.person(owner)) {
      c.err(`${c.name}: invalid user: ‘${who}’\n`);
      return 1;
    }
    if (group !== undefined && !m.groups.some((g) => g.name === group)) {
      c.err(`${c.name}: invalid group: ‘${who}’\n`);
      return 1;
    }
    const good = names.map((name) =>
      each(c, name, o.has("R"), (path, n) => {
        const ownGroup = n.owner === user.name && (owner === undefined || owner === n.owner) && (group === undefined || user.groups.includes(group));
        if (user.uid !== 0 && !ownGroup) {
          c.err(`${c.name}: changing ${owner === undefined ? "group" : "ownership"} of '${path}': ${NOT_ALLOWED}\n`);
          return false;
        }
        if (owner !== undefined) n.owner = owner;
        if (group !== undefined) n.group = group;
        return true;
      }),
    );
    return good.every(Boolean) ? 0 : 1;
  },
};

// ---------- find ----------

type Found = { path: string; name: string; node: Node; depth: number; parent: DirNode };
type Test = (f: Found) => boolean;

const find: Tool = {
  use: "find [folder...] [-name pattern] [-type f|d] [-size +1M] [-mtime -7] [-user name] [-perm mode] [-empty] [-maxdepth n] [-exec command {} \\;] [-delete]",
  says: "finds files below a folder",
  run(c) {
    const { m, user } = c;
    const args = [...c.args];
    const places: string[] = [];
    while (args.length > 0 && !/^[-!(]/.test(args[0]!)) places.push(args.shift()!);
    if (places.length === 0) places.push(".");
    let max = Infinity;
    let min = 0;
    let acts = false;
    let status = 0;
    const later: (() => void)[] = [];
    const stop = (text: string): never => {
      c.err(`find: ${text}\n`);
      throw new Refused(1);
    };
    const number = (name: string, text: string): ((n: number) => boolean) => {
      const read = /^([+-]?)(\d+)$/.exec(text);
      if (!read) return stop(`invalid argument \`${text}' to \`${name}'`);
      const n = Number(read[2]);
      return (x) => (read[1] === "+" ? x > n : read[1] === "-" ? x < n : x === n);
    };
    const one = (): Test => {
      const t = args.shift();
      const value = () => args.shift() ?? stop(`missing argument to \`${t}'`);
      switch (t) {
        case "!": case "-not": {
          const inner = one();
          return (f) => !inner(f);
        }
        case "(": {
          const inner = either();
          if (args.shift() !== ")") stop("invalid expression; I was expecting to find a ')' somewhere but did not see one.");
          return inner;
        }
        case "-name": case "-iname": {
          const fits = globToRegExp(value(), t === "-iname");
          return (f) => fits.test(f.name);
        }
        case "-path": {
          const fits = globToRegExp(value());
          return (f) => fits.test(f.path);
        }
        case "-type": {
          const kind = value();
          const type = ({ f: "file", d: "dir", l: "link" } as Record<string, string>)[kind] ?? stop(`Unknown argument to -type: ${kind}`);
          return (f) => f.node.type === type;
        }
        case "-size": {
          const text = value();
          const read = /^([+-]?\d+)([ckMG]?)$/.exec(text) ?? stop(`invalid argument \`${text}' to \`-size'`);
          const unit = { c: 1, k: 1024, M: 1048576, G: 1073741824, "": 512 }[read[2] as "c"];
          const fits = number("-size", read[1]!);
          return (f) => fits(Math.ceil(sizeOf(f.node) / unit));
        }
        case "-mtime": case "-mmin": {
          const fits = number(t, value());
          const unit = t === "-mmin" ? 60_000 : 86_400_000;
          return (f) => fits(Math.floor((m.clock - f.node.mtime) / unit));
        }
        case "-newer": {
          const than = m.get(value(), user).node.mtime;
          return (f) => f.node.mtime > than;
        }
        case "-user": {
          const who = value();
          if (!m.person(who)) stop(`‘${who}’ is not the name of a known user`);
          return (f) => f.node.owner === who;
        }
        case "-group": {
          const who = value();
          if (!m.groups.some((g) => g.name === who)) stop(`‘${who}’ is not the name of an existing group`);
          return (f) => f.node.group === who;
        }
        case "-perm": {
          const text = value();
          const how = /^[-/]/.exec(text)?.[0];
          const mode = newMode(how ? text.slice(1) : text, 0, false, 0) ?? stop(`invalid mode ‘${text}’`);
          return (f) => (how === "-" ? (f.node.mode & mode) === mode : how === "/" ? mode === 0 || (f.node.mode & mode) !== 0 : (f.node.mode & 0o7777) === mode);
        }
        case "-empty":
          return (f) => (f.node.type === "dir" ? f.node.kids.size === 0 : f.node.type === "file" && sizeOf(f.node) === 0);
        case "-readable":
          return (f) => m.may(user, f.node, 4);
        case "-writable":
          return (f) => m.may(user, f.node, 2);
        case "-executable":
          return (f) => m.may(user, f.node, 1);
        case "-maxdepth":
          max = Number(value());
          return () => true;
        case "-mindepth":
          min = Number(value());
          return () => true;
        case "-print":
          acts = true;
          return (f) => (c.out(`${f.path}\n`), true);
        case "-print0":
          acts = true;
          return (f) => (c.out(`${f.path}\0`), true);
        case "-delete":
          acts = true;
          return (f) => {
            if (f.path === ".") return true;
            try {
              if (f.node.type === "dir" && f.node.kids.size > 0) throw new Fault("Directory not empty");
              m.mayRemove(user, f.parent, f.node);
              f.parent.kids.delete(f.name);
              return true;
            } catch (e) {
              c.err(`find: cannot delete ‘${f.path}’: ${why(e)}\n`);
              status = 1;
              return false;
            }
          };
        case "-exec": {
          acts = true;
          const end = args.findIndex((a, i) => a === ";" || (a === "+" && args[i - 1] === "{}"));
          if (end === -1) stop("missing argument to `-exec'");
          const [command, sign] = [args.slice(0, end), args[end]];
          args.splice(0, end + 1);
          if (sign === ";") return (f) => c.call(command.map((a) => a.replaceAll("{}", f.path)), { tty: false }) === 0;
          const all: string[] = [];
          later.push(() => void (all.length > 0 && c.call([...command.slice(0, -1), ...all], { tty: false })));
          return (f) => (all.push(f.path), true);
        }
        case undefined:
          return stop("expected an expression");
        default:
          if (!t.startsWith("-")) return stop(`paths must precede expression: \`${t}'`);
          c.err(`Not in this terminal: find with ${t}. Type help find to see what it knows.\n`);
          throw new Refused(1);
      }
    };
    const both = (): Test => {
      let test = one();
      while (args.length > 0 && !["-o", "-or", ")"].includes(args[0]!)) {
        if (args[0] === "-a" || args[0] === "-and") args.shift();
        const [a, b] = [test, one()];
        test = (f) => a(f) && b(f);
      }
      return test;
    };
    const either = (): Test => {
      let test = both();
      while (args[0] === "-o" || args[0] === "-or") {
        args.shift();
        const [a, b] = [test, both()];
        test = (f) => a(f) || b(f);
      }
      return test;
    };
    const deleting = args.includes("-delete");
    const test: Test = args.length > 0 ? either() : () => true;
    if (args.length > 0) stop(`paths must precede expression: \`${args[0]}'`);

    const visit = (f: Found) => {
      const look = () => {
        if (f.depth >= min && test(f) && !acts) c.out(`${f.path}\n`);
      };
      if (!deleting) look();
      if (f.node.type === "dir" && f.depth < max) {
        if (!m.may(user, f.node, 4) || !m.may(user, f.node, 1)) {
          c.err(`find: ‘${f.path}’: ${DENIED}\n`);
          status = 1;
        } else for (const [name, node] of [...f.node.kids].sort(([a], [b]) => byName(a, b))) visit({ path: join(f.path, name), name, node, depth: f.depth + 1, parent: f.node });
      }
      if (deleting) look();
    };
    for (const path of places) {
      try {
        const { node, parent } = m.get(path, user, path.endsWith("/"));
        visit({ path, name: path === "." ? "." : baseOf(path), node, depth: 0, parent });
      } catch (e) {
        c.err(`find: ‘${path}’: ${why(e)}\n`);
        status = 1;
      }
    }
    for (const run of later) run();
    return status;
  },
};

// ---------- space and archives ----------

const du: Tool = {
  use: "du [-s -h -a -c] [-d depth] [name...]",
  says: "shows how much space folders take up",
  run(c) {
    const o = options(c, "shacd:xk", { summarize: "s", "human-readable": "h", all: "a", total: "c", "max-depth": "d", "one-file-system": "x" });
    const { m, user } = c;
    const size = (kb: number) => (o.has("h") ? (kb === 0 ? "0" : human(kb * 1024)) : String(kb));
    const max = o.has("s") ? 0 : Number(o.value("d") ?? Infinity);
    let status = 0;
    let total = 0;
    const walk = (path: string, n: Node, depth: number): number => {
      let sum = blocksOf(n);
      if (n.type === "dir") {
        if (!m.may(user, n, 4) || !m.may(user, n, 1)) {
          c.err(`du: cannot read directory '${path}': ${DENIED}\n`);
          status = 1;
        } else for (const [name, kid] of [...n.kids].sort(([a], [b]) => byName(a, b))) sum += walk(join(path, name), kid, depth + 1);
      }
      if (depth <= max && (n.type === "dir" || o.has("a") || depth === 0)) c.out(`${size(sum)}\t${path}\n`);
      return sum;
    };
    for (const path of o.rest.length > 0 ? o.rest : ["."]) {
      try {
        total += walk(path, m.get(path, user, false).node, 0);
      } catch (e) {
        c.err(`du: cannot access '${path}': ${why(e)}\n`);
        status = 1;
      }
    }
    if (o.has("c")) c.out(`${size(total)}\ttotal\n`);
    return status;
  },
};

const df: Tool = {
  use: "df [-h] [path...]",
  says: "shows how full the disks are",
  run(c) {
    const o = options(c, "hTk", { "human-readable": "h" });
    const { m } = c;
    let status = 0;
    let disks = [...m.disks];
    if (o.rest.length > 0) {
      disks = o.rest.flatMap((path) => {
        try {
          return [m.diskOf(m.get(path, c.user).path)];
        } catch (e) {
          c.err(`df: ${path}: ${why(e)}\n`);
          status = 1;
          return [];
        }
      });
    }
    if (disks.length === 0) return status;
    const size = (kb: number) => (o.has("h") ? (kb === 0 ? "0" : human(kb * 1024)) : String(kb));
    const rows = disks.map((d) => {
      // What the files of the lab take up comes on top of what the disk itself uses.
      const files = d.mount === "/" ? 0 : m.spaceBelow(m.at(d.mount)!);
      const used = d.used + files;
      const free = Math.max(0, d.available - files);
      return [d.device, size(d.size), size(used), size(free), `${Math.ceil((used * 100) / (used + free))}%`, d.mount];
    });
    const head = ["Filesystem", o.has("h") ? "Size" : "1K-blocks", "Used", o.has("h") ? "Avail" : "Available", "Use%", "Mounted on"];
    const width = head.map((h, i) => Math.max(i === 0 ? 14 : i < 4 && o.has("h") ? 5 : 0, h.length, ...rows.map((r) => r[i]!.length)));
    for (const r of [head, ...rows]) c.out(`${r.map((x, i) => (i === 0 ? x.padEnd(width[i]!) : i === 5 ? x : x.padStart(width[i]!))).join(" ")}\n`);
    return status;
  },
};

const truncate: Tool = {
  use: "truncate -s 0 file...",
  says: "cuts a file off; with 0 it is empty",
  run(c) {
    const o = options(c, "s:", { size: "s" });
    const size = o.value("s");
    if (size === undefined) return tryHelp(c, "you must specify either ‘--size’ or ‘--reference’");
    if (o.rest.length === 0) return tryHelp(c, "missing file operand");
    const bytes = /^(\d+)([KM]?)$/.exec(size);
    if (!bytes) return c.err(`truncate: Invalid number: ‘${size}’\n`), 1;
    let status = 0;
    for (const path of o.rest) {
      try {
        const n = Number(bytes[1]) * { K: 1024, M: 1_048_576, "": 1 }[bytes[2] as ""];
        c.m.fits(n);
        const { node } = c.m.find(path, c.user);
        const text = node?.type === "file" ? node.text : "";
        c.m.write(path, text.slice(0, n).padEnd(n, "\0"), c.user);
      } catch (e) {
        c.err(`truncate: cannot open '${path}' for writing: ${why(e)}\n`);
        status = 1;
      }
    }
    return status;
  },
};

const clone = (n: Node): Node => (n.type === "dir" ? { ...n, kids: new Map([...n.kids].map(([k, v]) => [k, clone(v)])) } : { ...n });

const tar: Tool = {
  use: "tar -czf archive.tar.gz name...   tar -tzf archive   tar -xzf archive [-C folder]",
  says: "packs files into one archive, lists it, or unpacks it",
  run(c) {
    const args = [...c.args];
    if (args[0] && !args[0].startsWith("-")) args[0] = `-${args[0]}`;
    const o = options(c, "cxtzvpf:C:", { create: "c", extract: "x", get: "x", list: "t", gzip: "z", verbose: "v", file: "f", directory: "C" }, args);
    const { m, user } = c;
    const archive = o.value("f");
    const modes = ["c", "x", "t"].filter(o.has);
    if (modes.length !== 1) {
      c.err("tar: You must specify one of the '-Acdtrux', '--delete' or '--test-label' options\nTry 'tar --help' or 'tar --usage' for more information.\n");
      return 2;
    }
    if (archive === undefined) {
      c.err("Not in this terminal: tar without -f. Name the archive, as in tar -czf backup.tar.gz folder\n");
      return 2;
    }
    const cwd = m.cwd;
    const inFolder = <T>(work: () => T): T => {
      const to = o.value("C");
      if (to !== undefined) {
        try {
          const at = m.get(to, user);
          if (at.node.type !== "dir") throw new Fault(NOT_DIR);
          m.cwd = at.path;
        } catch (e) {
          c.err(`tar: ${to}: Cannot open: ${why(e)}\ntar: Error is not recoverable: exiting now\n`);
          throw new Refused(2);
        }
      }
      try {
        return work();
      } finally {
        m.cwd = cwd;
      }
    };
    const line = (p: Packed) => (p.node.type === "dir" ? `${p.path}/` : p.path);
    if (o.has("c")) {
      if (o.rest.length === 0) {
        c.err("tar: Cowardly refusing to create an empty archive\nTry 'tar --help' or 'tar --usage' for more information.\n");
        return 2;
      }
      let failed = false;
      const packed: Packed[] = [];
      inFolder(() => {
        for (const name of o.rest) {
          const add = (path: string, n: Node) => {
            if (n.type !== "link" && !m.may(user, n, 4)) {
              c.err(`tar: ${path}: Cannot open: ${DENIED}\n`);
              failed = true;
              return;
            }
            const p = { path: path.replace(/^\/+/, "").replace(/\/+$/, ""), node: n.type === "dir" ? { ...n, kids: new Map() } : clone(n) };
            packed.push(p);
            if (o.has("v")) c.out(`${line(p)}\n`);
            if (n.type === "dir") for (const [kid, node] of [...n.kids].sort(([a], [b]) => byName(a, b))) add(join(path, kid), node);
          };
          try {
            const { node } = m.get(name, user, false);
            if (name.startsWith("/")) c.err("tar: Removing leading `/' from member names\n");
            add(name, node);
          } catch (e) {
            c.err(`tar: ${name}: Cannot stat: ${why(e)}\n`);
            failed = true;
          }
        }
      });
      try {
        m.write(archive, "", user);
      } catch (e) {
        c.err(`tar (child): ${archive}: Cannot open: ${why(e)}\ntar (child): Error is not recoverable: exiting now\n`);
        return 2;
      }
      const made = m.find(archive, user).node;
      if (made?.type === "file") made.packed = packed;
      if (failed) c.err("tar: Exiting with failure status due to previous errors\n");
      return failed ? 2 : 0;
    }
    let packed: Packed[];
    try {
      const { node } = m.get(archive, user);
      if (!m.may(user, node, 4)) throw new Fault(DENIED);
      if (node.type !== "file" || !node.packed) {
        c.err(`\ngzip: stdin: not in gzip format\ntar: Child returned status 1\ntar: Error is not recoverable: exiting now\n`);
        return 2;
      }
      packed = node.packed;
    } catch (e) {
      c.err(`tar (child): ${archive}: Cannot open: ${why(e)}\ntar (child): Error is not recoverable: exiting now\ntar: Child returned status 2\ntar: Error is not recoverable: exiting now\n`);
      return 2;
    }
    const wanted = packed.filter((p) => o.rest.length === 0 || o.rest.some((r) => p.path === r.replace(/\/+$/, "") || p.path.startsWith(`${r.replace(/\/+$/, "")}/`)));
    if (o.has("t")) {
      for (const p of wanted) c.out(`${line(p)}\n`);
      return 0;
    }
    return inFolder(() => {
      let status = 0;
      for (const p of wanted) {
        try {
          const at = m.find(p.path, user, false);
          if (p.node.type === "dir" && at.node?.type === "dir") continue;
          m.mayChange(user, at.parent);
          at.parent.kids.set(at.name, { ...clone(p.node), owner: user.uid === 0 ? p.node.owner : user.name, group: user.uid === 0 ? p.node.group : user.group });
          if (o.has("v")) c.out(`${line(p)}\n`);
        } catch (e) {
          c.err(`tar: ${p.path}: Cannot open: ${why(e)}\n`);
          status = 2;
        }
      }
      if (status) c.err("tar: Exiting with failure status due to previous errors\n");
      return status;
    });
  },
};

const basename: Tool = {
  use: "basename path [suffix]",
  says: "shows the last part of a path",
  run: (c) => {
    if (c.args.length === 0) return tryHelp(c, "missing operand");
    const base = baseOf(c.args[0]!);
    c.out(`${c.args[1] && base.endsWith(c.args[1]) && base !== c.args[1] ? base.slice(0, -c.args[1].length) : base}\n`);
    return 0;
  },
};
const dirname: Tool = {
  use: "dirname path",
  says: "shows a path without its last part",
  run: (c) => {
    if (c.args.length === 0) return tryHelp(c, "missing operand");
    for (const a of c.args) c.out(`${/^(.*[^/])\/+[^/]+\/*$/.exec(a)?.[1] ?? (a.startsWith("/") ? "/" : ".")}\n`);
    return 0;
  },
};

export const FILES: Record<string, Tool> = {
  ls, cd, pwd, mkdir, rmdir, touch, cp, mv, rm, ln, find, stat, file, truncate, du, df, tar, chmod, chown, basename, dirname, readlink,
  realpath: { ...readlink, use: "realpath name", says: "shows the full path of a file" },
  chgrp: { ...chown, use: "chgrp [-R] group name...", says: "changes the group" },
};

// Used by the labs' goals.
export const modeOf = (m: Machine, path: string): string | null => {
  const n = m.at(path);
  return n && (n.mode & 0o7777).toString(8).padStart(3, "0");
};
export const mayAs = (m: Machine, who: string, path: string, bit: 4 | 2 | 1): boolean => {
  const user = m.person(who) as User;
  try {
    return m.may(user, m.get(path, user).node, bit);
  } catch {
    return false;
  }
};
export { linesOf, timeOf };
