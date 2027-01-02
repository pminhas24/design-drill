/**
 * A pretend Linux computer: files, users, permissions, processes and services, all plain data in memory.
 * Nothing here touches the real computer. The same start and the same commands always give the same result.
 */

export type User = { name: string; uid: number; group: string; groups: string[]; home: string; shell: string };
export type Group = { name: string; gid: number };

type Shared = { mode: number; owner: string; group: string; mtime: number };
export type FileNode = Shared & { type: "file"; text: string; /** What an archive made by tar holds. */ packed?: Packed[] };
export type DirNode = Shared & { type: "dir"; kids: Map<string, Node> };
export type LinkNode = Shared & { type: "link"; to: string };
export type Node = FileNode | DirNode | LinkNode;
export type Packed = { path: string; node: Node };

export type Process = { pid: number; ppid: number; user: string; cpu: number; mem: number; command: string; service?: string; /** Ignores a polite kill. */ stubborn?: true };

export type Service = {
  name: string;
  description: string;
  user: string;
  /** What the service runs, as shown by `systemctl status`. */
  exec: string;
  enabled: boolean;
  state: "active" | "inactive" | "failed";
  pid: number;
  since: number;
  /** Lines to log and null when it starts, or the lines of the error that stops it. */
  start: (m: Machine) => { ok: boolean; log: string[] };
  /** What it listens on while it runs. */
  port?: (m: Machine) => number | undefined;
  /** What `curl` gets from it while it runs. */
  answer?: (m: Machine, path: string) => { status: number; body: string };
};

export type LogLine = { at: number; unit: string; from: string; pid: number; text: string; priority: number };
export type Disk = { device: string; mount: string; /** In blocks of 1 KB. */ size: number; used: number; available: number };

/** How a file system is written down in a lab: a path that ends in "/" is a folder, and " -> " makes a link. */
export type Entry = { path: string; text?: string; mode?: number; owner?: string; group?: string; at?: string };

export type MachineSpec = {
  user: string;
  host?: string;
  /** Where the person starts. Default: their home folder. */
  cwd?: string;
  /** The time on the machine's clock, as "2026-03-12 14:30". */
  now: string;
  people?: { name: string; groups?: string[]; system?: true }[];
  groups?: string[];
  files: Entry[];
  processes?: Omit<Process, "ppid">[];
  services?: Omit<Service, "state" | "pid" | "since">[];
  /** Runs once after everything is set up, for what a list of files cannot say. */
  ready?: (m: Machine) => void;
  disks?: Disk[];
};

/** Why something did not work, in the words of the system. */
export class Fault extends Error {}
export const MISSING = "No such file or directory";
export const DENIED = "Permission denied";
export const NOT_DIR = "Not a directory";
export const IS_DIR = "Is a directory";
export const NOT_ALLOWED = "Operation not permitted";

export const timeOf = (text: string) => Date.parse(`${text.replace(" ", "T")}:00Z`);

export const ROOT: User = { name: "root", uid: 0, group: "root", groups: ["root"], home: "/root", shell: "/bin/bash" };

/** What new things are made without: on Ubuntu, people share with their own group, and root does not. */
export const umaskOf = (user: User) => (user.uid === 0 ? 0o022 : 0o002);

export type Place = { node: Node | null; parent: DirNode; name: string; /** The full path without links or dots. */ path: string };

const encoder = new TextEncoder();
/** In bytes, as Linux counts. */
export const sizeOf = (n: Node): number =>
  n.type === "dir" ? 4096 : n.type === "link" ? encoder.encode(n.to).length : n.packed ? 512 + n.packed.length * 180 : encoder.encode(n.text).length;
/** The space on the disk in KB, which is given out in blocks of 4 KB. */
export const blocksOf = (n: Node): number => (n.type === "link" ? 0 : Math.ceil(sizeOf(n) / 4096) * 4);

export class Machine {
  root: DirNode;
  users: User[] = [ROOT];
  groups: Group[] = [{ name: "root", gid: 0 }];
  host: string;
  user: User;
  cwd: string;
  clock: number;
  env = new Map<string, string>();
  /** The exit status of the last command. */
  status = 0;
  history: string[] = [];
  processes: Process[] = [];
  services: Service[] = [];
  journal: LogLine[] = [];
  disks: Disk[];
  nextPid = 2101;
  /** Programs started by the line now running. */
  starts = 0;
  /** Every command that ran, with the user it ran as, for goals that ask whether something was tried. */
  ran: { user: string; line: string; status: number }[] = [];

  constructor(spec: MachineSpec) {
    this.clock = timeOf(spec.now);
    this.host = spec.host ?? "studio";
    this.disks = spec.disks ?? [{ device: "/dev/sda1", mount: "/", size: 20_466_256, used: 6_213_408, available: 13_187_892 }];
    this.root = this.folder(0o755, "root", "root");
    for (const name of ["adm", "sudo", "www-data"]) this.addGroup(name, { adm: 4, sudo: 27, "www-data": 33 }[name]);
    for (const name of spec.groups ?? []) this.addGroup(name);
    this.users.push({ name: "www-data", uid: 33, group: "www-data", groups: ["www-data"], home: "/var/www", shell: "/usr/sbin/nologin" });
    for (const p of spec.people ?? [{ name: spec.user, groups: ["sudo"] }]) this.addPerson(p.name, p.groups, p.system);
    for (const path of ["/bin/", "/dev/", "/etc/", "/home/", "/opt/", "/srv/", "/usr/", "/usr/bin/", "/var/", "/var/log/"]) this.place({ path });
    this.place({ path: "/dev/null", mode: 0o666 });
    this.place({ path: "/root/", mode: 0o700 });
    this.place({ path: "/tmp/", mode: 0o1777 });
    for (const u of this.users) if (u.uid >= 1000) this.place({ path: `${u.home}/`, mode: 0o750, owner: u.name, group: u.group });
    this.place({ path: "/etc/hostname", text: `${this.host}\n` });
    for (const entry of spec.files) this.place(entry);
    this.user = this.person(spec.user)!;
    this.cwd = spec.cwd ?? this.user.home;
    for (const [k, v] of [["HOME", this.user.home], ["USER", this.user.name], ["PATH", "/usr/local/bin:/usr/bin:/bin"], ["SHELL", this.user.shell], ["LANG", "C.UTF-8"]] as const) this.env.set(k, v);
    this.processes.push({ pid: 1, ppid: 0, user: "root", cpu: 0, mem: 0.3, command: "/sbin/init" });
    for (const p of spec.processes ?? []) this.processes.push({ ppid: 1, ...p });
    this.processes.push({ pid: 2044, ppid: 1, user: spec.user, cpu: 0, mem: 0.1, command: "-bash" });
    for (const s of spec.services ?? []) this.services.push({ ...s, state: "inactive", pid: 0, since: this.clock });
    spec.ready?.(this);
  }

  // ---------- people ----------

  person = (name: string) => this.users.find((u) => u.name === name);
  gidOf = (name: string) => this.groups.find((g) => g.name === name)?.gid ?? 0;
  addGroup(name: string, gid?: number): void {
    if (!this.groups.some((g) => g.name === name)) this.groups.push({ name, gid: gid ?? Math.max(999, ...this.groups.map((g) => g.gid)) + 1 });
  }
  addPerson(name: string, groups: string[] = [], system = false): void {
    const uid = system ? Math.min(999, ...this.users.filter((u) => u.uid > 100).map((u) => u.uid)) - 1 : Math.max(999, ...this.users.map((u) => u.uid)) + 1;
    this.addGroup(name, system ? uid : undefined);
    for (const g of groups) this.addGroup(g);
    this.users.push({ name, uid, group: name, groups: [name, ...groups], home: system ? "/nonexistent" : `/home/${name}`, shell: system ? "/usr/sbin/nologin" : "/bin/bash" });
  }

  // ---------- files ----------

  folder = (mode: number, owner: string, group: string): DirNode => ({ type: "dir", mode, owner, group, mtime: this.clock, kids: new Map() });

  /** Puts a file, folder or link in place when the machine is set up, with the folders above it. */
  place({ path, text = "", mode, owner, group, at }: Entry): void {
    const [where, to] = path.split(" -> ") as [string, string | undefined];
    const names = where.split("/").filter(Boolean);
    let dir = this.root;
    const last = names.pop();
    for (const name of names) {
      const next = dir.kids.get(name) ?? this.folder(0o755, dir.owner, dir.group);
      if (next.type !== "dir") throw new Error(`${where}: ${name} is no folder`);
      dir.kids.set(name, next);
      dir = next;
    }
    if (last === undefined) return;
    const shared = { owner: owner ?? dir.owner, group: group ?? (owner === undefined ? dir.group : (this.person(owner)?.group ?? owner)), mtime: at === undefined ? this.clock - 86_400_000 : timeOf(at) };
    const old = dir.kids.get(last);
    if (to !== undefined) dir.kids.set(last, { type: "link", mode: 0o777, to, ...shared });
    else if (where.endsWith("/")) dir.kids.set(last, { type: "dir", mode: mode ?? 0o755, kids: old?.type === "dir" ? old.kids : new Map(), ...shared });
    else dir.kids.set(last, { type: "file", mode: mode ?? 0o644, text, ...shared });
  }

  /** Whether `user` may read (4), write (2) or execute (1) this. */
  may(user: User, n: Node, bit: 4 | 2 | 1): boolean {
    if (user.uid === 0) return bit !== 1 || n.type === "dir" || (n.mode & 0o111) !== 0;
    const shift = n.owner === user.name ? 6 : user.groups.includes(n.group) ? 3 : 0;
    return ((n.mode >> shift) & bit) !== 0;
  }

  /** The full path of what someone typed. Does not look whether it exists. */
  absolute(path: string): string {
    const out: string[] = [];
    for (const part of (path.startsWith("/") ? path : `${this.cwd}/${path}`).split("/")) {
      if (part === "..") out.pop();
      else if (part !== "" && part !== ".") out.push(part);
    }
    return `/${out.join("/")}`;
  }

  /** Follows a path as `user`. The last part may be missing. Throws when the way there is missing or closed. */
  find(path: string, user: User, follow = true, depth = 0): Place {
    if (path === "") throw new Fault(MISSING);
    if (depth > 20) throw new Fault("Too many levels of symbolic links");
    const names = (path.startsWith("/") ? path : `${this.cwd}/${path}`).split("/").filter((n) => n !== "" && n !== ".");
    const trail: { name: string; dir: DirNode }[] = [];
    let here: DirNode = this.root;
    for (let i = 0; i < names.length; i++) {
      const name = names[i]!;
      const last = i === names.length - 1;
      if (name === "..") {
        here = trail.pop()?.dir ?? this.root;
        if (last) break;
        continue;
      }
      if (!this.may(user, here, 1)) throw new Fault(DENIED);
      const at = `/${[...trail.map((t) => t.name), name].join("/")}`;
      const node = here.kids.get(name) ?? null;
      if (node?.type === "link" && (!last || follow || path.endsWith("/"))) {
        const to = node.to.startsWith("/") ? node.to : `/${[...trail.map((t) => t.name), node.to].join("/")}`;
        return this.find([to, ...names.slice(i + 1)].join("/"), user, follow, depth + 1);
      }
      if (last) {
        if (path.endsWith("/") && node && node.type !== "dir") throw new Fault(NOT_DIR);
        return { node, parent: here, name, path: at };
      }
      if (!node) throw new Fault(MISSING);
      if (node.type !== "dir") throw new Fault(NOT_DIR);
      trail.push({ name, dir: here });
      here = node;
    }
    const top = trail.at(-1);
    return { node: here, parent: top?.dir ?? this.root, name: top?.name ?? "/", path: `/${trail.map((t) => t.name).join("/")}` };
  }

  /** Like `find`, for something that must be there. */
  get(path: string, user: User, follow = true): Place & { node: Node } {
    const at = this.find(path, user, follow);
    if (!at.node) throw new Fault(MISSING);
    return at as Place & { node: Node };
  }

  read(path: string, user: User): string {
    if (path === "/dev/null") return "";
    const { node } = this.get(path, user);
    if (!this.may(user, node, 4)) throw new Fault(DENIED);
    if (node.type === "dir") throw new Fault(IS_DIR);
    return node.type === "file" ? node.text : "";
  }

  /** Writes a file, and creates it when it is missing. */
  write(path: string, text: string, user: User, { append = false, mode = 0o666 & ~umaskOf(user) } = {}): void {
    if (path === "/dev/null") return;
    const { node, parent, name } = this.find(path, user);
    if (!node) {
      if (path.endsWith("/")) throw new Fault(IS_DIR);
      this.mayChange(user, parent);
      this.fits(text.length);
      parent.kids.set(name, { type: "file", mode, owner: user.name, group: this.groupIn(parent, user), mtime: this.clock, text });
      parent.mtime = this.clock;
      return;
    }
    if (node.type === "dir") throw new Fault(IS_DIR);
    if (!this.may(user, node, 2)) throw new Fault(DENIED);
    if (node.type !== "file") return;
    this.fits(text.length + (append ? node.text.length : 0));
    node.text = append ? node.text + text : text;
    delete node.packed;
    node.mtime = this.clock;
  }

  /** No file may grow without end. */
  fits(size: number): void {
    if (size > 8_000_000) throw new Fault("No space left on device");
  }

  /** In a folder with the setgid bit, new things belong to the folder's group. */
  groupIn = (dir: DirNode, user: User) => (dir.mode & 0o2000 ? dir.group : user.group);

  /** Adding or removing a name needs the right to write in the folder. */
  mayChange(user: User, dir: DirNode): void {
    if (!this.may(user, dir, 2) || !this.may(user, dir, 1)) throw new Fault(DENIED);
  }
  /** In /tmp only the owner may remove a name. */
  mayRemove(user: User, dir: DirNode, node: Node): void {
    this.mayChange(user, dir);
    if (dir.mode & 0o1000 && user.uid !== 0 && node.owner !== user.name && dir.owner !== user.name) throw new Fault(NOT_ALLOWED);
  }

  /** For a lab's goals: what is at a path, whoever may see it. */
  at(path: string): Node | null {
    try {
      return this.find(path, ROOT).node;
    } catch {
      return null;
    }
  }
  textAt(path: string): string | null {
    const n = this.at(path);
    return n?.type === "file" ? n.text : null;
  }

  // ---------- services ----------

  service = (name: string) => this.services.find((s) => s.name === name.replace(/\.service$/, ""));
  log(unit: string, from: string, pid: number, text: string, priority = 6): void {
    this.journal.push({ at: this.clock, unit, from, pid, text, priority });
  }
  startService(s: Service): boolean {
    const pid = this.nextPid++;
    const { ok, log } = s.start(this);
    const program = s.exec.split(" ")[0]!.split("/").at(-1)!;
    s.since = this.clock;
    s.pid = pid;
    this.log(s.name, "systemd", 1, `Started ${s.name}.service - ${s.description}.`);
    for (const line of log) this.log(s.name, program, pid, line, ok ? 6 : 3);
    if (ok) {
      s.state = "active";
      this.processes.push({ pid, ppid: 1, user: s.user, cpu: 0, mem: 0.6, command: s.exec, service: s.name });
      return true;
    }
    s.state = "failed";
    this.log(s.name, "systemd", 1, `${s.name}.service: Main process exited, code=exited, status=1/FAILURE`, 5);
    this.log(s.name, "systemd", 1, `${s.name}.service: Failed with result 'exit-code'.`, 4);
    return false;
  }
  stopService(s: Service): void {
    if (s.state === "active") {
      this.log(s.name, "systemd", 1, `Stopping ${s.name}.service - ${s.description}...`);
      this.log(s.name, "systemd", 1, `${s.name}.service: Deactivated successfully.`);
      this.log(s.name, "systemd", 1, `Stopped ${s.name}.service - ${s.description}.`);
    }
    this.processes = this.processes.filter((p) => p.service !== s.name);
    s.state = "inactive";
    s.since = this.clock;
  }
  /** A service whose process was killed from outside. */
  processGone(p: Process): void {
    const s = p.service && this.service(p.service);
    if (!s) return;
    s.state = "inactive";
    s.since = this.clock;
    this.log(s.name, "systemd", 1, `${s.name}.service: Deactivated successfully.`);
  }

  /** The disk a path is on, with what is used now. */
  diskOf(path: string): Disk {
    return this.disks.filter((d) => d.mount === "/" || path === d.mount || path.startsWith(`${d.mount}/`)).sort((a, b) => b.mount.length - a.mount.length)[0]!;
  }
  /** KB of everything below a path, as du counts it. */
  spaceBelow(n: Node): number {
    return blocksOf(n) + (n.type === "dir" ? [...n.kids.values()].reduce((sum, k) => sum + this.spaceBelow(k), 0) : 0);
  }
}
