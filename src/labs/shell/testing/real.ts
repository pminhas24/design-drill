/**
 * Runs the commands of cases.ts and of the labs in a throwaway Ubuntu 24.04 and keeps what it printed in real.json. The tests
 * then compare the practice terminal with that, also where there is no Docker. Run it by hand after adding commands:
 *   npx tsx src/labs/shell/testing/real.ts
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { MachineSpec } from "../machine.js";
import { normal, type Real } from "./normal.js";
import type { World } from "./cases.js";
import { worlds } from "./worlds.js";

const IMAGE = "design-drill-lab-check";
/** Runs bash with a script as its input. */
const inContainer = (args: string[], input: string) =>
  new Promise<{ status: number | null; stdout: string; stderr: string }>((done, fail) => {
    const child = spawn("docker", ["run", "--rm", "-i", "--network", "none", ...args, IMAGE, "bash"]);
    let [stdout, stderr] = ["", ""];
    child.stdout.setEncoding("utf8").on("data", (d: string) => (stdout += d));
    child.stderr.setEncoding("utf8").on("data", (d: string) => (stderr += d));
    child.on("error", fail).on("close", (status) => done({ status, stdout, stderr }));
    child.stdin.end(input);
  });
const MARK = "@@design-drill@@";
const sh = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;
const octal = (n: number) => n.toString(8);

/** What was saved in the editor is written by a command instead. */
const inReal = (line: string) => {
  const [, sudo, file, text] = /^(sudo )?nano (\S+)\n([\s\S]*)$/.exec(line) ?? [];
  return file === undefined ? line : `printf %s ${sh(text!)} | ${sudo ?? ""}tee ${file} >/dev/null`;
};

/** Makes the same users, groups and files as a lab. */
function setup(spec: MachineSpec): { people: string; files: string } {
  const people = spec.people ?? [{ name: spec.user, groups: ["sudo"] }];
  const out = ["set -e", ...(spec.groups ?? []).map((g) => `groupadd ${g}`)];
  for (const p of people) {
    for (const g of p.groups ?? []) out.push(`getent group ${g} >/dev/null || groupadd ${g}`);
    out.push(`useradd -M ${"system" in p && p.system ? "-r -s /usr/sbin/nologin" : "-s /bin/bash"} -U ${p.name}${p.groups?.length ? ` -G ${p.groups.join(",")}` : ""}`);
  }
  const files = ["set -e", "rm -rf /home/* /srv/* /opt/* /tmp/* /var/www"];
  for (const p of people) if (!("system" in p && p.system)) files.push(`install -d -m 750 -o ${p.name} -g ${p.name} /home/${p.name}`);
  const owners = new Map<string, [string, string]>(people.map((p) => [`/home/${p.name}`, [p.name, p.name]]));
  const ownerOf = (p: string): [string, string] => owners.get(p) ?? (p === "/" ? ["root", "root"] : ownerOf(path.posix.dirname(p)));
  const dates: string[] = [];
  for (const { path: at, text = "", mode, owner, group, at: date } of spec.files) {
    const [where, to] = at.split(" -> ") as [string, string | undefined];
    const clean = where.replace(/\/$/, "");
    const above = ownerOf(path.posix.dirname(clean));
    const own: [string, string] = [owner ?? above[0], group ?? (owner === undefined ? above[1] : owner)];
    owners.set(clean, own);
    const steps: string[] = [];
    let dir = path.posix.dirname(clean);
    while (dir !== "/") {
      steps.unshift(`[ -e ${sh(dir)} ] || install -d -o ${ownerOf(dir)[0]} -g ${ownerOf(dir)[1]} ${sh(dir)}`);
      dir = path.posix.dirname(dir);
    }
    files.push(...steps);
    if (to !== undefined) files.push(`ln -sfn ${sh(to)} ${sh(clean)}`);
    else if (where.endsWith("/")) files.push(`mkdir -p ${sh(clean)}`);
    else files.push(`base64 -d > ${sh(clean)} <<'X'\n${Buffer.from(text).toString("base64")}\nX`);
    files.push(`chown -h ${own.join(":")} ${sh(clean)}`);
    if (to === undefined) files.push(`chmod ${octal(mode ?? (where.endsWith("/") ? 0o755 : 0o644))} ${sh(clean)}`);
    dates.unshift(`touch -h -d ${sh(`${date ?? "2026-03-11 14:30"} UTC`)} ${sh(clean)}`);
  }
  return { people: out.join("\n"), files: [...files, ...dates].join("\n") };
}

const folder = mkdtempSync(path.join(tmpdir(), "lab-check-"));
try {
  writeFileSync(path.join(folder, "Dockerfile"), 'FROM ubuntu:24.04\nRUN apt-get update -qq && apt-get install -y -qq sudo file faketime >/dev/null && userdel -r ubuntu && echo "%sudo ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/lab\n');
  execFileSync("docker", ["build", "-q", "-t", IMAGE, folder], { stdio: ["ignore", "ignore", "inherit"] });
  const only = process.argv[2];
  const real: Real = {};
  const compare = async ([name, { spec, cases }]: [string, World]) => {
    const { people, files } = setup(spec);
    const lib = "$(ls /usr/lib/*/faketime/libfaketime.so.1)";
    const script = [people, `cat > /reset.sh <<'RESET'\n${files}\nRESET`, `echo "127.0.0.1 $(hostname)" >> /etc/hosts`, `printf 'Defaults env_keep += "LD_PRELOAD FAKETIME NO_FAKE_STAT DONT_FAKE_MONOTONIC TZ LANG"\n' > /etc/sudoers.d/keep`];
    cases.forEach((lines, i) => {
      script.push(`bash /reset.sh`);
      // Each line goes through eval, so that a line the shell cannot read does not stop the ones after it.
      const body = lines.map(inReal).map((line) => `eval ${sh(line)}\n__s=$?; echo "${MARK}$__s"; (exit $__s)`).join("\n");
      script.push(`cat > /case.sh <<'CASE'\n${body}\nCASE\nchmod 644 /case.sh`);
      const user = spec.user;
      script.push(`echo "${MARK}case ${i}"; cd ${spec.cwd ?? `/home/${user}`}; umask 002; setpriv --reuid=${user} --regid=${user} --init-groups env -i HOME=/home/${user} USER=${user} SHELL=/bin/bash LANG=C.UTF-8 PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin TZ=UTC NO_FAKE_STAT=1 DONT_FAKE_MONOTONIC=1 FAKETIME=${sh(`@${spec.now}:00`)} LD_PRELOAD="${lib}" bash --norc /case.sh 2>&1 </dev/null || true`);
    });
    const run = await inContainer(["--hostname", spec.host ?? "studio"], script.join("\n"));
    if (run.status !== 0) throw new Error(`${name}: ${run.stderr}\n${run.stdout.slice(-500)}`);
    const parts = run.stdout.split(new RegExp(`${MARK}case \\d+\\n`)).slice(1);
    real[name] = cases.map((lines, i) => {
      const found = [...parts[i]!.matchAll(new RegExp(`([\\s\\S]*?)${MARK}(\\d+)\\n`, "g"))];
      if (found.length !== lines.length) throw new Error(`${name} ${i}: ${found.length} answers to ${lines.length} commands\n${parts[i]}`);
      return lines.map((line, j) => ({ line, out: normal(found[j]![1]!), status: Number(found[j]![2]) }));
    });
    if (run.stderr.trim()) console.error(`${name}: ${run.stderr.slice(0, 600)}`);
    console.log(`${name}: ${cases.flat().length} commands`);
  };
  // A few containers run at a time.
  const waiting = Object.entries(worlds).filter(([name]) => !only || name === only);
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) await compare(next);
  }));
  if (!only) writeFileSync(fileURLToPath(new URL("real.json", import.meta.url)), `${JSON.stringify(Object.fromEntries(Object.keys(worlds).map((k) => [k, real[k]])), null, 1)}\n`);
  else writeFileSync(path.join(tmpdir(), `real-${only}.json`), JSON.stringify(real));
} finally {
  rmSync(folder, { recursive: true, force: true });
}
