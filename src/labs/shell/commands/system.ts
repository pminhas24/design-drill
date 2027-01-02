import { DENIED, Fault, type LogLine, type Machine, MISSING, type Process, ROOT, type Service } from "../machine.js";
import { ClearScreen, type Ctx, ExitScript, OpenEditor, type Program } from "../run.js";
import { toRegExp } from "../regex.js";
import { linesOf, options, Refused, tryHelp, type Tool } from "./options.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (n: number) => String(n).padStart(2, "0");
const clock = (d: Date) => `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
const logTime = (at: number) => {
  const d = new Date(at);
  return `${MONTHS[d.getUTCMonth()]} ${two(d.getUTCDate())} ${clock(d)}`;
};
const fullTime = (at: number) => `${DAYS[new Date(at).getUTCDay()]} ${new Date(at).toISOString().slice(0, 10)} ${clock(new Date(at))} UTC`;

// ---------- people ----------

const id: Tool = {
  use: "id [-u -g -G -n] [user]",
  says: "shows a user's number and groups",
  run(c) {
    const o = options(c, "ugGn", { user: "u", group: "g", groups: "G", name: "n" });
    const who = o.rest[0];
    const u = who === undefined ? c.user : c.m.person(who);
    if (!u) {
      c.err(`id: ‘${who}’: no such user\n`);
      return 1;
    }
    const gid = (g: string) => c.m.gidOf(g);
    const groups = [u.group, ...u.groups.filter((g) => g !== u.group).sort((a, b) => gid(a) - gid(b))];
    if (o.has("u")) c.out(`${o.has("n") ? u.name : u.uid}\n`);
    else if (o.has("g")) c.out(`${o.has("n") ? u.group : gid(u.group)}\n`);
    else if (o.has("G")) c.out(`${groups.map((g) => (o.has("n") ? g : gid(g))).join(" ")}\n`);
    else c.out(`uid=${u.uid}(${u.name}) gid=${gid(u.group)}(${u.group}) groups=${groups.map((g) => `${gid(g)}(${g})`).join(",")}\n`);
    return 0;
  },
};
const whoami: Tool = { use: "whoami", says: "shows your user name", run: (c) => (c.out(`${c.user.name}\n`), 0) };
const groups: Tool = {
  use: "groups [user]",
  says: "shows a user's groups",
  run(c) {
    const who = c.args[0];
    const u = who === undefined ? c.user : c.m.person(who);
    if (!u) {
      c.err(`groups: ‘${who}’: no such user\n`);
      return 1;
    }
    const list = [u.group, ...u.groups.filter((g) => g !== u.group).sort((a, b) => c.m.gidOf(a) - c.m.gidOf(b))].join(" ");
    c.out(who === undefined ? `${list}\n` : `${who} : ${list}\n`);
    return 0;
  },
};

const sudo: Tool = {
  use: "sudo [-u user] command",
  says: "runs one command as root, or as another user. Here it asks for no password",
  run(c) {
    let who = ROOT;
    const args = [...c.args];
    while (args[0]?.startsWith("-")) {
      const o = args.shift()!;
      if (o === "-u" || o.startsWith("-u") || o.startsWith("--user=")) {
        const name = o === "-u" ? args.shift() : o.replace(/^-u|^--user=/, "");
        const u = c.m.person(name ?? "");
        if (!u) {
          c.err(`sudo: unknown user ${name}\nsudo: error initializing audit plugin sudoers_audit\n`);
          return 1;
        }
        who = u;
      } else if (o === "-i" || o === "-s") {
        c.err("Not in this terminal: staying root. Put sudo before each command that needs it.\n");
        return 1;
      } else if (o !== "-n") {
        c.err(`Not in this terminal: sudo with ${o}. It knows: -u user\n`);
        return 1;
      }
    }
    if (args.length === 0) {
      c.err("usage: sudo [-u user] command\n");
      return 1;
    }
    if (c.user.uid !== 0 && !c.user.groups.includes("sudo")) {
      c.err(`${c.user.name} is not in the sudoers file.\n`);
      return 1;
    }
    if (args[0] === "cd" || args[0] === "export" || args[0] === "history") {
      c.err(`sudo: ${args[0]}: command not found\n`);
      return 1;
    }
    const known = args[0]!.includes("/") || exists(c, args[0]!);
    if (!known) {
      c.err(`sudo: ${args[0]}: command not found\n`);
      return 1;
    }
    return c.call(args, { user: who });
  },
};

const exists = (c: Ctx, name: string) => Object.hasOwn(TABLE.all, name) || Object.hasOwn(TABLE.elsewhere, name) || ["/usr/local/bin", "/usr/bin", "/bin"].some((d) => c.m.at(`${d}/${name}`)?.type === "file");
/** Filled in by index.ts, which knows all commands. */
export const TABLE: { all: Record<string, Tool>; elsewhere: Record<string, string> } = { all: {}, elsewhere: {} };

const rootOnly = (c: Ctx, message: string): boolean => {
  if (c.user.uid === 0) return true;
  c.err(`${message}\n`);
  return false;
};

const usermod: Tool = {
  use: "usermod -aG group user",
  says: "puts a user into a group",
  run(c) {
    const o = options(c, "aG:", { append: "a", groups: "G" });
    const u = c.m.person(o.rest[0] ?? "");
    const wish = o.value("G")?.split(",") ?? [];
    if (!o.rest[0]) return c.err("Usage: usermod [options] LOGIN\n"), 2;
    if (!u) return c.err(`usermod: user '${o.rest[0]}' does not exist\n`), 6;
    const wrong = wish.find((g) => !c.m.groups.some((x) => x.name === g));
    if (wrong !== undefined) return c.err(`usermod: group '${wrong}' does not exist\n`), 6;
    if (!rootOnly(c, "usermod: Permission denied.\nusermod: cannot lock /etc/passwd; try again later.")) return 1;
    u.groups = [...new Set([u.group, ...(o.has("a") ? u.groups : []), ...wish])];
    return 0;
  },
};
const groupadd: Tool = {
  use: "groupadd group",
  says: "makes a group",
  run(c) {
    const { rest } = options(c, "");
    if (rest.length !== 1) return c.err("Usage: groupadd [options] GROUP\n"), 2;
    if (!rootOnly(c, "groupadd: Permission denied.\ngroupadd: cannot lock /etc/group; try again later.")) return 10;
    if (c.m.groups.some((g) => g.name === rest[0])) return c.err(`groupadd: group '${rest[0]}' already exists\n`), 9;
    c.m.addGroup(rest[0]!);
    return 0;
  },
};
const getent: Tool = {
  use: "getent group|passwd [name]",
  says: "looks up a group or a user",
  run(c) {
    const [what, ...names] = c.args;
    const lines =
      what === "group"
        ? c.m.groups.map((g) => `${g.name}:x:${g.gid}:${c.m.users.filter((u) => u.group !== g.name && u.groups.includes(g.name)).map((u) => u.name).join(",")}`)
        : what === "passwd"
          ? c.m.users.map((u) => `${u.name}:x:${u.uid}:${c.m.gidOf(u.group)}:${u.name === "root" || u.name === "www-data" ? u.name : ""}:${u.home}:${u.shell}`)
          : null;
    if (!lines) return c.err(`Not in this terminal: getent ${what ?? "alone"}. It knows group and passwd.\n`), 1;
    const found = names.length === 0 ? lines : names.flatMap((name) => lines.filter((l) => l.startsWith(`${name}:`)));
    c.out(found.map((l) => `${l}\n`).join(""));
    return found.length > 0 ? 0 : 2;
  },
};

// ---------- processes ----------

const sorted = (m: Machine) => [...m.processes].sort((a, b) => a.pid - b.pid);

const ps: Tool = {
  use: "ps aux   ps -ef   ps -p number   ps -u user",
  says: "shows running programs",
  run(c) {
    const { m } = c;
    const args = [...c.args];
    let sortBy = "";
    const rest: string[] = [];
    let only: ((p: Process) => boolean) | null = null;
    let style: "aux" | "ef" | "short" = "short";
    let all = false;
    while (args.length > 0) {
      const a = args.shift()!;
      const sort = /^--sort(?:=(.*))?$/.exec(a);
      if (sort) sortBy = sort[1] ?? args.shift() ?? "";
      else if (/^-?[auxwf]+$/.test(a) && a.includes("u") && a.includes("a")) [style, all] = ["aux", true];
      else if (/^-[efFlAw]+$/.test(a)) {
        all ||= /[eA]/.test(a);
        if (/[fF]/.test(a)) style = "ef";
      } else if (a === "-p" || a === "-u" || a === "-C") {
        const list = (args.shift() ?? "").split(",");
        only = (p) => (a === "-p" ? list.includes(String(p.pid)) : a === "-u" ? list.includes(p.user) : list.includes(short(p)));
      } else if (a === "-o" || a.startsWith("-eo")) {
        c.err("Not in this terminal: ps with columns of your own. Use ps aux.\n");
        return 1;
      } else rest.push(a);
    }
    if (rest.length > 0) {
      c.err(`Not in this terminal: ps with ${rest[0]}. Use ps aux, ps -ef, ps -p number or ps -u user.\n`);
      return 1;
    }
    let list = sorted(m).filter((p) => only?.(p) ?? (all || (p.user === c.user.name && p.command === "-bash")));
    const key = sortBy.replace(/^[-+]/, "");
    if (key) {
      const field = ({ "%cpu": "cpu", pcpu: "cpu", cpu: "cpu", "%mem": "mem", pmem: "mem", rss: "mem", pid: "pid" } as const)[key];
      if (!field) {
        c.err("error: unknown sort specifier\n");
        return 1;
      }
      list = list.sort((a, b) => (sortBy.startsWith("-") ? b[field] - a[field] : a[field] - b[field]));
    }
    if (!only) list.push({ pid: m.nextPid, ppid: 2044, user: c.user.name, cpu: 0, mem: 0.1, command: `ps ${c.args.join(" ")}`.trim() });
    const start = (p: Process) => (p.pid >= 2000 ? two(new Date(m.clock).getUTCHours()) + ":" + two(new Date(m.clock).getUTCMinutes()) : "08:02");
    const time = (p: Process) => `${Math.floor((p.cpu * 4) / 60)}:${two(Math.floor((p.cpu * 4) % 60))}`;
    if (style === "aux") {
      c.out("USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n");
      for (const p of list) {
        const rss = Math.round(p.mem * 40_000);
        c.out(`${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(rss * 2 + 3100).padStart(6)} ${String(rss).padStart(5)} ${(p.pid > 2000 && !p.service ? "pts/0" : "?").padEnd(8)} ${p.cpu > 50 ? "R   " : "S   "} ${start(p)} ${time(p).padStart(6)} ${p.command}\n`);
      }
    } else if (style === "ef") {
      c.out("UID          PID    PPID  C STIME TTY          TIME CMD\n");
      for (const p of list) c.out(`${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${String(p.ppid).padStart(7)} ${String(Math.round(p.cpu)).padStart(2)} ${start(p)} ${(p.pid > 2000 && !p.service ? "pts/0" : "?").padEnd(8)} 00:0${time(p).padStart(4, "0")} ${p.command}\n`);
    } else {
      c.out("    PID TTY          TIME CMD\n");
      for (const p of list) c.out(`${String(p.pid).padStart(7)} ${(p.pid > 2000 && !p.service ? "pts/0" : "?").padEnd(8)} 00:0${time(p).padStart(4, "0")} ${short(p)}\n`);
    }
    return only && list.length === 0 ? 1 : 0;
  },
};
/** The name of the program, without its path and arguments. */
const short = (p: Process) => p.command.split(" ")[0]!.replace(/^-/, "").split("/").at(-1)!.slice(0, 15);

const matching = (c: Ctx, pattern: string, full: boolean, user?: string) => {
  const test = toRegExp(pattern, { extended: true });
  return sorted(c.m).filter((p) => test.test(full ? p.command : short(p)) && (user === undefined || p.user === user));
};

const pgrep: Tool = {
  use: "pgrep [-a -l -f] [-u user] name",
  says: "finds running programs by name",
  run(c) {
    const o = options(c, "alfxu:", { "list-full": "a", "list-name": "l", full: "f", exact: "x", euid: "u" });
    if (o.rest.length === 0 && !o.has("u")) return tryHelp(c, "no matching criteria specified", 2);
    const found = matching(c, o.has("x") ? `^(${o.rest[0]})$` : (o.rest[0] ?? "."), o.has("f"), o.value("u"));
    for (const p of found) c.out(`${p.pid}${o.has("a") ? ` ${p.command}` : o.has("l") ? ` ${short(p)}` : ""}\n`);
    return found.length > 0 ? 0 : 1;
  },
};

const SIGNALS: Record<string, number> = { HUP: 1, INT: 2, QUIT: 3, KILL: 9, TERM: 15, STOP: 19, CONT: 18 };
/** Takes the signal out of the arguments: -9, -KILL, -s KILL. Null when there is no such signal. */
function signalIn(args: string[]): { signal: number | null; rest: string[] } {
  const rest = [...args];
  let text: string | undefined;
  const s = rest.findIndex((a) => a === "-s" || a === "--signal");
  if (s !== -1) [, text] = rest.splice(s, 2);
  else {
    const at = rest.findIndex((a) => /^-(?:\d+|(?:SIG)?[A-Z]{3,4})$/.test(a));
    if (at !== -1) text = rest.splice(at, 1)[0]!.slice(1);
  }
  if (text === undefined) return { signal: 15, rest };
  const signal = /^\d+$/.test(text) ? Number(text) : SIGNALS[text.replace(/^SIG/, "")];
  return { signal: signal ?? null, rest };
}
function end(c: Ctx, p: Process, signal: number): void {
  if (signal === 0 || signal === 18 || signal === 19 || (p.stubborn && signal !== 9) || p.pid === 1) return;
  if (p.command === "-bash" && signal !== 9 && signal !== 1) return;
  c.m.processes = c.m.processes.filter((x) => x !== p);
  c.m.processGone(p);
}

const kill: Tool = {
  use: "kill [-9] number...",
  says: "asks a running program to end; -9 ends it at once",
  run(c) {
    if (c.args[0] === "-l") return c.out("HUP INT QUIT KILL TERM CONT STOP\n"), 0;
    const { signal, rest } = signalIn(c.args);
    if (signal === null) return c.err(`bash: kill: ${c.args[0]!.slice(1)}: invalid signal specification\n`), 1;
    if (rest.length === 0) return c.err("kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n"), 2;
    let status = 0;
    for (const a of rest) {
      const p = c.m.processes.find((x) => x.pid === Number(a));
      const says = !/^\d+$/.test(a) ? `${a}: arguments must be process or job IDs` : !p ? `(${a}) - No such process` : c.user.uid !== 0 && p.user !== c.user.name ? `(${a}) - Operation not permitted` : null;
      if (says) {
        c.err(`bash: kill: ${says}\n`);
        status = 1;
      } else end(c, p!, signal);
    }
    return status;
  },
};
const pkill: Tool = {
  use: "pkill [-9 -f] name",
  says: "ends running programs by name",
  run(c) {
    const { signal, rest } = signalIn(c.args);
    if (signal === null) return c.err(`${c.name}: invalid signal\n`), 2;
    const o = options(c, "fxu:", { full: "f", exact: "x", euid: "u" }, rest);
    if (o.rest.length === 0) return tryHelp(c, "no matching criteria specified", 2);
    const exact = c.name === "killall" || o.has("x");
    const found = matching(c, exact ? `^(${o.rest[0]})$` : o.rest[0]!, o.has("f"), o.value("u"));
    if (found.length === 0) {
      if (c.name === "killall") c.err(`${o.rest[0]}: no process found\n`);
      return 1;
    }
    let status = 0;
    for (const p of found) {
      if (c.user.uid !== 0 && p.user !== c.user.name) {
        c.err(c.name === "killall" ? `${short(p)}(${p.pid}): Operation not permitted\n` : `pkill: killing pid ${p.pid} failed: Operation not permitted\n`);
        status = 1;
      } else end(c, p, signal);
    }
    return status;
  },
};

// ---------- services ----------

const logLine = (c: Ctx, l: LogLine) => `${logTime(l.at)} ${c.m.host} ${l.from}[${l.pid}]: ${l.text}\n`;
/** Only root and the group adm may read the log of the system. */
const mayReadLog = (c: Ctx) => c.user.uid === 0 || c.user.groups.includes("adm") || c.user.groups.includes("sudo");

const systemctl: Tool = {
  use: "systemctl status|start|stop|restart|reload|enable|disable|is-active|is-enabled|cat name   systemctl --failed",
  says: "shows and controls services",
  run(c) {
    const o = options(c, "nlat:", { now: "n", failed: "F", "no-pager": "P", full: "l", all: "a", type: "t", state: "S", quiet: "q" }, c.args.filter((a) => a !== "--no-pager" && a !== "-l" && a !== "--full"));
    const { m } = c;
    const [verb = "list-units", ...names] = o.rest;
    const unit = (name: string) => `${name.replace(/\.service$/, "")}.service`;
    const list = (show: Service[]) => {
      if (show.length === 0) return c.out("  UNIT LOAD ACTIVE SUB DESCRIPTION\n\n0 loaded units listed.\n"), 0;
      const width = Math.max(...show.map((s) => s.name.length + 8));
      const failed = show.some((s) => s.state === "failed");
      const wide = failed ? 6 : Math.max(...show.map((s) => s.state.length));
      c.out(`  ${"UNIT".padEnd(width)} LOAD   ${"ACTIVE".padEnd(Math.max(6, wide))} SUB     DESCRIPTION\n`);
      for (const s of show) c.out(`${s.state === "failed" ? "●" : " "} ${unit(s.name).padEnd(width)} loaded ${s.state.padEnd(Math.max(6, wide))} ${{ active: "running", failed: "failed ", inactive: "dead   " }[s.state]} ${s.description}\n`);
      c.out(`\n${show.length} loaded units listed.\n`);
      return 0;
    };
    if (o.has("F")) return list(m.services.filter((s) => s.state === "failed"));
    if (verb === "list-units" || verb === "list-unit-files") return list(m.services.filter((s) => o.has("a") || verb === "list-unit-files" || s.state !== "inactive"));
    if (verb === "daemon-reload") return c.user.uid === 0 ? 0 : denied(c, "reload daemon");
    const known = ["status", "start", "stop", "restart", "reload", "enable", "disable", "is-active", "is-enabled", "is-failed", "cat", "reset-failed", "show"];
    if (!known.includes(verb)) return c.err(`Unknown command verb '${verb}'.\n`), 1;
    if (names.length === 0 && verb === "status") return list(m.services);
    if (names.length === 0) return c.err("Too few arguments.\n"), 1;
    let status = 0;
    for (const name of names) {
      const s = m.service(name);
      if (!s) {
        if (verb === "status" || verb === "cat") c.err(verb === "cat" ? `No files found for ${unit(name)}.\n` : `Unit ${unit(name)} could not be found.\n`);
        else if (verb === "is-active" || verb === "is-failed") c.out("inactive\n");
        else if (verb === "is-enabled") c.out("not-found\n");
        else if (verb === "enable" || verb === "disable") c.err(`Failed to ${verb} unit: Unit file ${unit(name)} does not exist.\n`);
        else c.err(`Failed to ${verb} ${unit(name)}: Unit ${unit(name)} not found.\n`);
        status = verb === "status" || verb === "is-active" || verb === "is-enabled" ? 4 : verb === "start" || verb === "stop" || verb === "restart" || verb === "reload" ? 5 : 1;
        continue;
      }
      if (verb === "status") {
        showStatus(c, s);
        if (s.state !== "active") status = 3;
      } else if (verb === "is-active" || verb === "is-failed") {
        c.out(`${s.state}\n`);
        if ((s.state === "active") !== (verb === "is-active")) status = verb === "is-active" ? 3 : 1;
        if (verb === "is-failed") status = s.state === "failed" ? 0 : 1;
      } else if (verb === "is-enabled") {
        c.out(s.enabled ? "enabled\n" : "disabled\n");
        if (!s.enabled) status = 1;
      } else if (verb === "cat") {
        c.out(`# /usr/lib/systemd/system/${s.name}.service\n[Unit]\nDescription=${s.description}\n\n[Service]\nUser=${s.user}\nExecStart=${s.exec}\n\n[Install]\nWantedBy=multi-user.target\n`);
      } else if (c.user.uid !== 0) return denied(c, `${verb} ${unit(name)}`);
      else if (verb === "enable" || verb === "disable") {
        const on = verb === "enable";
        const link = `/etc/systemd/system/multi-user.target.wants/${s.name}.service`;
        if (on && !s.enabled) c.err(`Created symlink ${link} → /usr/lib/systemd/system/${s.name}.service.\n`);
        if (!on && s.enabled) c.err(`Removed "${link}".\n`);
        s.enabled = on;
        if (o.has("n") && on && s.state !== "active") m.startService(s);
        if (o.has("n") && !on) m.stopService(s);
      } else if (verb === "stop") m.stopService(s);
      else if (verb === "start") {
        // As with most services, systemctl only says that it was started. That it stopped right away is in its status and its log.
        if (s.state !== "active") m.startService(s);
      }
      else if (verb === "restart") {
        m.stopService(s);
        m.startService(s);
      } else if (verb === "reload") {
        if (s.state === "active") {
          c.err(`Failed to reload ${unit(name)}: Job type reload is not applicable for unit ${unit(name)}.\n`);
          status = 1;
        } else {
          c.err(`${unit(name)} is not active, cannot reload.\n`);
          status = 1;
        }
      } else if (verb === "reset-failed" && s.state === "failed") s.state = "inactive";
    }
    return status;
  },
};
const denied = (c: Ctx, what: string) => {
  c.err(`Failed to ${what}: Access denied\nPut sudo in front: only root may control services.\n`);
  return 4;
};

function showStatus(c: Ctx, s: Service): void {
  const mark = { active: "●", failed: "×", inactive: "○" }[s.state];
  const unit = `${s.name}.service`;
  c.out(`${mark} ${unit} - ${s.description}\n     Loaded: loaded (/usr/lib/systemd/system/${unit}; ${s.enabled ? "enabled" : "disabled"}; preset: enabled)\n`);
  const ago = Math.max(0, Math.round((c.m.clock - s.since) / 1000));
  const age = ago < 60 ? `${ago}s ago` : ago < 3600 ? `${Math.floor(ago / 60)}min ago` : `${Math.floor(ago / 3600)}h ago`;
  if (s.state === "active") c.out(`     Active: active (running) since ${fullTime(s.since)}; ${age}\n   Main PID: ${s.pid} (${s.exec.split(" ")[0]!.split("/").at(-1)})\n`);
  else if (s.state === "failed") c.out(`     Active: failed (Result: exit-code) since ${fullTime(s.since)}; ${age}\n   Main PID: ${s.pid} (code=exited, status=1/FAILURE)\n`);
  else c.out("     Active: inactive (dead)\n");
  const all = c.m.journal.filter((l) => l.unit === s.name);
  // Only since it was last started, as the real one does.
  const from = all.reduce((last, l, i) => (l.text.startsWith("Started ") ? i : last), 0);
  const log = all.slice(from).slice(-10);
  if (log.length === 0) return;
  c.out("\n");
  if (mayReadLog(c)) for (const l of log) c.out(logLine(c, l));
  else c.out("Warning: some journal files were not opened due to insufficient permissions.\n");
}

const journalctl: Tool = {
  use: "journalctl [-u service] [-n number] [-p err] [-r]",
  says: "shows the log of the system",
  run(c) {
    const o = options(c, "u:n:p:rexbkfg:S:", { unit: "u", lines: "n", priority: "p", reverse: "r", "pager-end": "e", catalog: "x", boot: "b", follow: "f", grep: "g", since: "S", "no-pager": "P" }, c.args.filter((a) => a !== "--no-pager"));
    if (o.has("f")) return c.err("Not in this terminal: journalctl with -f, as nothing is written while you wait. Leave out -f.\n"), 1;
    if (!mayReadLog(c)) return c.err("No journal files were opened due to insufficient permissions.\n"), 1;
    let log = c.m.journal;
    const unit = o.value("u")?.replace(/\.service$/, "");
    if (unit !== undefined) log = log.filter((l) => l.unit === unit);
    const level = o.value("p");
    if (level !== undefined) {
      const at = ["emerg", "alert", "crit", "err", "warning", "notice", "info", "debug"].indexOf(level);
      const most = at === -1 ? Number(level) : at;
      if (Number.isNaN(most)) return c.err(`Unknown log level ${level}\n`), 1;
      log = log.filter((l) => l.priority <= most);
    }
    const since = o.value("S");
    if (since !== undefined) {
      const ago = /^(\d+) ?(min|minutes?|hours?|h|m)(?: ago)?$/.exec(since.replace(/^-/, ""));
      const day = new Date(c.m.clock).toISOString().slice(0, 10);
      const from = since === "today" ? Date.parse(`${day}T00:00:00Z`) : since === "yesterday" ? Date.parse(`${day}T00:00:00Z`) - 86_400_000 : ago ? c.m.clock - Number(ago[1]) * (ago[2]!.startsWith("h") ? 3_600_000 : 60_000) : Date.parse(`${since.replace(" ", "T")}${since.includes(":") ? "Z" : "T00:00:00Z"}`);
      if (Number.isNaN(from)) return c.err(`Failed to parse timestamp: ${since}\n`), 1;
      log = log.filter((l) => l.at >= from);
    }
    const pattern = o.value("g");
    if (pattern !== undefined) log = log.filter((l) => toRegExp(pattern, { extended: true, ignoreCase: pattern === pattern.toLowerCase() }).test(l.text));
    const n = o.value("n");
    if (n !== undefined) log = log.slice(-Number(n) || log.length);
    if (log.length === 0) return c.out("-- No entries --\n"), 0;
    for (const l of o.has("r") ? [...log].reverse() : log) c.out(logLine(c, l));
    return 0;
  },
};

const listening = (m: Machine) => m.services.flatMap((s) => (s.state === "active" && s.port ? [{ s, port: s.port(m) }] : [])).filter((x): x is { s: Service; port: number } => x.port !== undefined);

const ss: Tool = {
  use: "ss -tlnp",
  says: "shows which programs listen on which ports",
  run(c) {
    const o = options(c, "tulnpa", { tcp: "t", udp: "u", listening: "l", numeric: "n", processes: "p", all: "a" });
    c.out("State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess\n");
    if (o.has("u") && !o.has("t")) return 0;
    for (const { s, port } of listening(c.m)) {
      const who = o.has("p") && c.user.uid === 0 ? `users:(("${s.exec.split(" ")[0]!.split("/").at(-1)}",pid=${s.pid},fd=5))` : "";
      c.out(`LISTEN 0      128    ${`0.0.0.0:${port}`.padStart(18)} ${"0.0.0.0:*".padStart(17)} ${who}`.trimEnd() + "\n");
    }
    return 0;
  },
};

const WORDS: Record<number, string> = { 200: "OK", 403: "Forbidden", 404: "Not Found", 500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable" };
const curl: Tool = {
  use: "curl [-I -i -s -f] http://localhost:port/",
  says: "asks a web address of this pretend computer. It never uses the internet",
  run(c) {
    const o = options(c, "IisSfLvo:w:m:", { head: "I", include: "i", silent: "s", "show-error": "S", fail: "f", location: "L", output: "o", "write-out": "w", "max-time": "m" });
    const url = o.rest[0];
    if (url === undefined) return c.err("curl: (2) no URL specified\ncurl: try 'curl --help' for more information\n"), 2;
    const read = /^(?:(https?):\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(url);
    const host = read?.[2];
    const quiet = o.has("s") && !o.has("S");
    if (!host || !["localhost", "127.0.0.1", "0.0.0.0", c.m.host].includes(host)) {
      c.err(`Not in this terminal: the internet. curl reaches only this pretend computer, as in curl http://localhost:8080/\n`);
      return 6;
    }
    const port = Number(read[3] ?? (read[1] === "https" ? 443 : 80));
    const found = listening(c.m).find((x) => x.port === port);
    if (!found?.s.answer) {
      if (!quiet) c.err(`curl: (7) Failed to connect to ${host} port ${port} after 0 ms: Couldn't connect to server\n`);
      return 7;
    }
    const { status, body } = found.s.answer(c.m, read[4] ?? "/");
    const headers = `HTTP/1.1 ${status} ${WORDS[status] ?? ""}\r\nContent-Type: text/html\r\nContent-Length: ${new TextEncoder().encode(body).length}\r\n\r\n`.replace(/\r/g, "");
    if (o.has("f") && status >= 400) {
      if (!quiet) c.err(`curl: (22) The requested URL returned error: ${status}\n`);
      return 22;
    }
    const text = o.has("I") ? headers : (o.has("i") || o.has("v") ? headers : "") + body;
    const to = o.value("o");
    if (to === undefined) c.out(text);
    else c.m.write(to, text, c.user);
    const format = o.value("w");
    if (format !== undefined) c.out(format.replace(/%\{(?:http_code|response_code)\}/g, String(status)).replace(/\\n/g, "\n"));
    return 0;
  },
};

// ---------- the shell itself ----------

const date: Tool = {
  use: "date [+format]",
  says: "shows the date and time of this pretend computer",
  run(c) {
    const d = new Date(c.m.clock);
    const format = c.args.find((a) => a.startsWith("+"));
    if (c.args.some((a) => !a.startsWith("+") && a !== "-u")) return c.err("Not in this terminal: date with other options than +format, as in date +%F\n"), 1;
    const part: Record<string, () => string> = {
      F: () => d.toISOString().slice(0, 10), T: () => clock(d), Y: () => String(d.getUTCFullYear()), y: () => two(d.getUTCFullYear() % 100), m: () => two(d.getUTCMonth() + 1), d: () => two(d.getUTCDate()), H: () => two(d.getUTCHours()),
      M: () => two(d.getUTCMinutes()), S: () => two(d.getUTCSeconds()), R: () => clock(d).slice(0, 5), a: () => DAYS[d.getUTCDay()]!, b: () => MONTHS[d.getUTCMonth()]!, e: () => String(d.getUTCDate()).padStart(2), s: () => String(Math.floor(c.m.clock / 1000)), Z: () => "UTC", "%": () => "%",
      A: () => d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }), B: () => d.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }), u: () => String(d.getUTCDay() || 7),
    };
    c.out(`${(format?.slice(1) ?? "%a %b %e %T UTC %Y").replace(/%(.)/g, (whole, k: string) => part[k]?.() ?? whole)}\n`);
    return 0;
  },
};
const hostname: Tool = { use: "hostname", says: "shows the name of this computer", run: (c) => (c.out(`${c.m.host}\n`), 0) };
const uname: Tool = {
  use: "uname [-a -r -s -m -n]",
  says: "shows the system",
  run(c) {
    const o = options(c, "arsmn", { all: "a" });
    const all: Record<string, string> = { s: "Linux", n: c.m.host, r: "6.8.0-60-generic", m: "x86_64" };
    c.out(`${o.has("a") ? `Linux ${c.m.host} ${all.r} #63-Ubuntu SMP x86_64 GNU/Linux` : ["s", "n", "r", "m"].filter(o.has).map((k) => all[k]).join(" ") || "Linux"}\n`);
    return 0;
  },
};
const env: Tool = {
  use: "env",
  says: "shows the variables that programs get",
  run(c) {
    if (c.args.length > 0 && c.name === "env") return c.err("Not in this terminal: env with a command. Write NAME=value command.\n"), 1;
    const names = c.args;
    if (names.length === 0) for (const [k, v] of c.m.env) c.out(`${k}=${v}\n`);
    let status = 0;
    for (const n of names) if (c.m.env.has(n)) c.out(`${c.m.env.get(n)}\n`); else status = 1;
    return status;
  },
};
const exportIt: Tool = {
  use: "export NAME=value",
  says: "sets a variable",
  run(c) {
    for (const a of c.args) {
      const [name, value] = a.split(/=(.*)/s) as [string, string | undefined];
      if (!/^[A-Za-z_]\w*$/.test(name)) return c.err(`bash: export: \`${a}': not a valid identifier\n`), 1;
      if (value !== undefined) c.m.env.set(name, value);
    }
    return 0;
  },
};
const unset: Tool = { use: "unset NAME", says: "removes a variable", run: (c) => (c.args.forEach((a) => c.m.env.delete(a)), 0) };
const history: Tool = {
  use: "history [number]",
  says: "shows the commands you typed",
  run(c) {
    const all = c.m.history.map((l, i) => `${String(i + 1).padStart(5)}  ${l}\n`);
    c.out(all.slice(-(Number(c.args[0]) || all.length)).join(""));
    return 0;
  },
};
const which: Tool = {
  use: "which name",
  says: "shows where a command is",
  run(c) {
    let status = 0;
    for (const name of c.args.filter((a) => !a.startsWith("-"))) {
      const builtin = ["cd", "echo", "export", "history", "type", "command", "exit", "pwd", "kill", "printf", "test", "true", "false", "unset", "help"].includes(name);
      const file = ["/usr/local/bin", "/usr/bin", "/bin"].map((d) => `${d}/${name}`).find((p) => c.m.at(p)?.type === "file");
      const path = file ?? (Object.hasOwn(TABLE.all, name) && !(builtin && ["cd", "export", "history", "type", "command", "exit", "unset", "help"].includes(name)) ? `/usr/bin/${name}` : undefined);
      if (c.name === "type" && builtin) c.out(`${name} is a shell builtin\n`);
      else if (path) c.out(c.name === "type" ? `${name} is ${path}\n` : `${path}\n`);
      else if (c.name === "command" && builtin) c.out(`${name}\n`);
      else {
        if (c.name === "type") c.err(`bash: type: ${name}: not found\n`);
        status = 1;
      }
    }
    return status;
  },
};
const help: Tool = {
  use: "help [command]",
  says: "lists what this practice terminal can do",
  run(c) {
    const name = c.args[0];
    if (name !== undefined) {
      const tool = Object.hasOwn(TABLE.all, name) ? TABLE.all[name] : undefined;
      if (tool) return c.out(`${name}: ${tool.says}.\n\n  ${tool.use.split("   ").join("\n  ")}\n`), 0;
      c.err(Object.hasOwn(TABLE.elsewhere, name) ? `Not in this terminal: ${TABLE.elsewhere[name]}\n` : `There is no command ${name} here. Type help to see all.\n`);
      return 1;
    }
    c.out(`This is a practice terminal. Nothing you type runs on a real computer.\n\nIt knows these commands:\n${Object.keys(TABLE.all).sort().join(" ")}\n\nAlso: pipes with |, files with > >> < 2>, several commands with && || ;,\npatterns such as *.txt, variables such as $HOME, and $( ).\nType help and a name, as in "help grep", to see how a command is written here.\n`);
    return 0;
  },
};
const bash: Tool = {
  use: "bash script.sh   bash -c 'commands'",
  says: "runs a script",
  run(c) {
    const args = [...c.args];
    while (/^-[ex]+$/.test(args[0] ?? "")) args.shift();
    if (args.length === 0) return c.err("Not in this terminal: a shell inside the shell. Name a script.\n"), 1;
    if (args[0] === "-c") return args[1] === undefined ? (c.err(`${c.name}: -c: option requires an argument\n`), 2) : c.script(args[1], { args: args.slice(2) });
    try {
      return c.script(c.m.read(args[0]!, c.user), { args });
    } catch (e) {
      if (!(e instanceof Fault)) throw e;
      c.err(`${c.name}: ${args[0]}: ${e.message}\n`);
      return e.message === MISSING ? 127 : 126;
    }
  },
};
const nano: Tool = {
  use: "nano file",
  says: "opens a file to change it",
  run(c) {
    const path = c.args.filter((a) => !a.startsWith("-")).at(-1);
    if (path === undefined) return c.err("Name the file to open, as in nano notes.txt\n"), 1;
    if (!c.tty) return c.err("Not in this terminal: nano inside a pipe.\n"), 1;
    let text = "";
    let isNew = false;
    let locked: string | null = null;
    try {
      const at = c.m.find(path, c.user);
      if (at.node?.type === "dir") return c.err(`[ "${path}" is a directory ]\n`), 1;
      if (at.node) {
        text = c.m.read(path, c.user);
        if (!c.m.may(c.user, at.node, 2)) locked = DENIED;
      } else {
        isNew = true;
        if (!c.m.may(c.user, at.parent, 2)) locked = DENIED;
      }
    } catch (e) {
      if (!(e instanceof Fault)) throw e;
      return c.err(`[ Error reading ${path}: ${e.message} ]\n`), 1;
    }
    throw new OpenEditor({ path, text, isNew, locked });
  },
};
const test: Tool = {
  use: "test -f name   [ -d name ]",
  says: "checks something, for && and ||",
  run(c) {
    const a = [...c.args];
    if (c.name === "[" && a.pop() !== "]") return c.err("bash: [: missing `]'\n"), 2;
    const not = a[0] === "!";
    if (not) a.shift();
    let yes: boolean;
    if (a.length === 0) yes = false;
    else if (a.length === 1) yes = a[0] !== "";
    else if (a.length === 2) {
      const [o, name] = a as [string, string];
      const node = () => {
        try {
          return c.m.find(name, c.user).node;
        } catch {
          return null;
        }
      };
      const n = o === "-z" || o === "-n" ? null : node();
      const tests: Record<string, () => boolean> = { "-e": () => n !== null, "-f": () => n?.type === "file", "-d": () => n?.type === "dir", "-s": () => n?.type === "file" && n.text !== "", "-r": () => n !== null && c.m.may(c.user, n, 4), "-w": () => n !== null && c.m.may(c.user, n, 2), "-x": () => n !== null && c.m.may(c.user, n, 1), "-z": () => name === "", "-n": () => name !== "" };
      if (!tests[o]) return c.err(`bash: ${c.name}: ${o}: unary operator expected\n`), 2;
      yes = tests[o]();
    } else {
      const [x, o, y] = a as [string, string, string];
      const tests: Record<string, () => boolean> = { "=": () => x === y, "==": () => x === y, "!=": () => x !== y, "-eq": () => Number(x) === Number(y), "-ne": () => Number(x) !== Number(y), "-gt": () => Number(x) > Number(y), "-lt": () => Number(x) < Number(y), "-ge": () => Number(x) >= Number(y), "-le": () => Number(x) <= Number(y) };
      if (!tests[o]) return c.err(`bash: ${c.name}: ${o}: binary operator expected\n`), 2;
      yes = tests[o]();
    }
    return yes === not ? 1 : 0;
  },
};
const says = (use: string, what: string, run: Program): Tool => ({ use, says: what, run });

export const SYSTEM: Record<string, Tool> = {
  id, whoami, groups, sudo, usermod, groupadd, getent, ps, pgrep, kill, pkill, systemctl, journalctl, ss, curl, date, hostname, uname, env, unset, history, which, help, bash, nano, test,
  export: exportIt,
  killall: { ...pkill, use: "killall name" },
  printenv: { ...env, use: "printenv NAME", says: "shows a variable" },
  type: { ...which, use: "type name", says: "says what a command is" },
  command: says("command -v name", "shows where a command is", (c) => (c.args[0] === "-v" || c.args[0] === "-V" ? which.run({ ...c, args: c.args.slice(1) }) : c.call(c.args))),
  sh: { ...bash, use: "sh script.sh" },
  "[": { ...test, use: "[ -f name ]" },
  clear: says("clear", "empties the screen", () => {
    throw new ClearScreen();
  }),
  true: says("true", "does nothing, and works", () => 0),
  ":": says(":", "does nothing", () => 0),
  false: says("false", "does nothing, and fails", () => 1),
  sleep: says("sleep seconds", "waits. Here the time passes at once", (c) => ((c.m.clock += (Number(c.args[0]?.replace(/s$/, "")) || 0) * 1000), 0)),
  exit: says("exit [number]", "ends a script. The terminal itself stays open", (c) => {
    throw new ExitScript(Number(c.args[0] ?? c.m.status) || 0);
  }),
  sync: says("sync", "writes everything to the disk", () => 0),
};

/** Real commands that are missing here, and what to do instead. */
export const ELSEWHERE: Record<string, string> = {
  vim: "vim. Use nano to change a file.", vi: "vi. Use nano to change a file.", emacs: "emacs. Use nano to change a file.", sudoedit: "sudoedit. Use sudo nano.", visudo: "visudo.",
  man: "the manual. Type help and the name of a command, as in help grep.", info: "the manual. Type help and the name of a command.", top: "top, as nothing moves here. Use ps aux --sort=-%cpu.", htop: "htop. Use ps aux --sort=-%cpu.", watch: "watch. Run the command again instead.",
  ssh: "ssh. There is only this one pretend computer.", scp: "scp. There is only this one pretend computer.", rsync: "rsync. Use cp -r or tar.", ping: "ping. There is no network here.", wget: "wget. Try curl, which reaches this pretend computer only.", dig: "dig. There is no network here.", nslookup: "nslookup. There is no network here.", ip: "ip. There is no network here.",
  apt: "installing software. Everything the labs need is there.", "apt-get": "installing software. Everything the labs need is there.", dpkg: "dpkg. Everything the labs need is there.", snap: "installing software.",
  su: "su. Use sudo, or sudo -u name for another user.", passwd: "passwords.", adduser: "adduser.", useradd: "useradd.", userdel: "userdel.", gpasswd: "gpasswd. Use sudo usermod -aG group user.", newgrp: "newgrp.", chattr: "chattr.", umask: "umask.",
  gzip: "gzip. Use tar -czf to pack files.", gunzip: "gunzip. Use tar -xzf to unpack.", zip: "zip. Use tar -czf to pack files.", unzip: "unzip. Use tar -xzf to unpack.", zcat: "zcat.", dd: "dd.", mount: "mount.", umount: "umount.", lsblk: "lsblk. Use df -h.", mkfs: "mkfs.", reboot: "restarting.", shutdown: "shutting down.",
  python: "python.", python3: "python3.", node: "node.", perl: "perl.", git: "git.", make: "make.", gcc: "gcc.", crontab: "crontab.", at: "at.", screen: "screen.", tmux: "tmux.", jobs: "jobs, as nothing runs in the background here.", bg: "bg.", fg: "fg.", service: "service. Use systemctl.", free: "free.", uptime: "uptime.", lsof: "lsof. Use ss -tlnp for ports.", netstat: "netstat. Use ss -tlnp.", nohup: "nohup.", tree: "tree. Use find, or ls -R.", locate: "locate. Use find.", split: "split.", paste: "paste.", comm: "comm. Use diff.", join: "join.", column: "column.", source: "source. Run the script with bash.", ".": "the dot command. Run the script with bash.", alias: "alias.", set: "set.", read: "read.", logger: "logger.", who: "who.", w: "w.", last: "last.", md5sum: "md5sum.", sha256sum: "sha256sum.", xxd: "xxd.", vimtutor: "vimtutor.",
};
