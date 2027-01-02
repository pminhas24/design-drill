import { mayAs } from "../../../../labs/shell/commands/files.js";
import { run } from "../../../../labs/shell/run.js";
import type { TerminalLab } from "../../../../labs/types.js";
import { bash, coreutils, man } from "../sources.js";

const SHOWS = { "monday.txt": "News and bread\n", "friday.txt": "Ana plays records\n" };

export const backupScript: TerminalLab = {
  kind: "terminal",
  id: "lab-backup-script",
  title: "Write a backup script",
  unit: "scripts",
  minutes: 8,
  task: [
    "The folder `shows` holds the texts of all programs, and there is no copy of it anywhere. Write a script that makes one:",
    "- The script is `backup.sh` in your home folder, and it starts with `./backup.sh`.\n- It packs the folder `shows` into `backups/shows.tar.gz`.\n- It also works when the folder `backups` does not exist yet, and when it runs for the second time.",
    "Write the script with `nano backup.sh`, and save it. Then try it. When you check your work, the script runs again on a fresh computer with one more show in the folder.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    files: [
      { path: "/home/noor/shows/", at: "2026-03-10 10:00" },
      ...Object.entries(SHOWS).map(([name, text]) => ({ path: `/home/noor/shows/${name}`, text, at: "2026-03-09 10:00" })),
    ],
  },
  goals: [
    {
      text: "`backup.sh` is a program that you can start",
      check: ({ m }) => {
        if (m.textAt("/home/noor/backup.sh") === null) return "There is no `backup.sh` in your home folder yet.";
        return mayAs(m, "noor", "/home/noor/backup.sh", 1) ? null : "You are not allowed to start the script yet.";
      },
    },
    {
      text: "It starts with a line that names bash",
      check: ({ m }) => (/^#!\s*\/(usr\/)?bin\/(env )?(ba)?sh/.test(m.textAt("/home/noor/backup.sh") ?? "") ? null : "The first line of the script should say which program runs it."),
    },
    {
      text: "It packs the shows, also new ones",
      check: ({ m, fresh }) => {
        const text = m.textAt("/home/noor/backup.sh");
        if (text === null) return "There is no script to try yet.";
        const other = fresh();
        const me = other.person("noor")!;
        // As it was at the start, with one show more and without what was done by hand.
        other.at("/home/noor")!.type === "dir" && (other.at("/home/noor") as { kids: Map<string, unknown> }).kids.delete("backups");
        for (const [name, t] of Object.entries({ ...SHOWS, "sunday.txt": "A new show\n" })) other.place({ path: `/home/noor/shows/${name}`, text: t });
        other.cwd = me.home;
        for (const n of [1, 2]) {
          const { status, out } = run(other, "./backup.sh", { tty: false });
          const made = other.at("/home/noor/backups/shows.tar.gz");
          if (made?.type !== "file" || !made.packed) return `${n === 1 ? "On a fresh computer" : "The second time"}, the script makes no archive \`backups/shows.tar.gz\`.${out.trim() ? ` It says: ${out.trim().split("\n")[0]}` : ""}`;
          if (!["monday.txt", "friday.txt", "sunday.txt"].every((f) => made.packed!.some((p) => p.path.endsWith(f)))) return "Not all shows are in the archive. Pack the whole folder, and not single files.";
          if (status !== 0) return `The script makes the archive, but ends with an error${n === 2 ? " the second time" : ""}: ${out.trim().split("\n")[0]}`;
        }
        return null;
      },
    },
  ],
  hints: [
    "Try the commands by hand first. `tar -czf archive.tar.gz folder` packs a folder, and the archive's name comes first.",
    "`mkdir` complains when the folder is there already. `mkdir -p` does not.",
    "The script starts with `#!/bin/bash`. Each line below is a command, just as you would type it.",
    "A new file is no program yet. `chmod +x backup.sh` makes it one.",
  ],
  solution: [
    { run: "nano backup.sh\n#!/bin/bash\n# Packs all shows into one archive\nmkdir -p backups\ntar -czf backups/shows.tar.gz shows\n", say: "Write the script. `mkdir -p` makes the folder if it is missing, and `tar` packs the shows." },
    { run: "chmod +x backup.sh", say: "Make it a program." },
    { run: "./backup.sh", say: "Try it." },
    { run: "tar -tzf backups/shows.tar.gz", say: "Look into the archive. A backup that nobody has checked is only a hope." },
  ],
  otherWays: [
    ["printf '#!/bin/bash\\nset -e\\nmkdir -p ~/backups\\ncd ~\\ntar -czf backups/shows.tar.gz shows\\n' > backup.sh".replace("set -e\\n", ""), "chmod 755 backup.sh", "./backup.sh"],
    ["echo '#!/bin/bash' > backup.sh", "echo '[ -d \"$HOME/backups\" ] || mkdir \"$HOME/backups\"' >> backup.sh", "echo 'tar -C \"$HOME\" -czf \"$HOME/backups/shows.tar.gz\" shows' >> backup.sh", "chmod u+x backup.sh"],
    ["nano backup.sh\n#!/bin/sh\nmkdir -p backups && tar czf backups/shows.tar.gz shows/*.txt\n", "chmod +x backup.sh"],
  ],
  recap: [
    "- A script is a file with commands. It needs a first line such as `#!/bin/bash`, and the right to execute.\n- Write it so that it can run twice. `mkdir -p` is one example.\n- In real life, a backup also belongs on **another** computer. And try now and then whether you can unpack it.\n- A script that runs by a timer starts in another folder. Full paths, such as `\"$HOME/shows\"`, are safer then.",
  ],
  sources: [bash("Shell Scripts", "Shell-Scripts"), man("tar")],
};

const LOG = "2026-03-12 14:02 DEBUG level meter 17 17 18\n".repeat(190_000 / 2);

export const fullDisk: TerminalLab = {
  kind: "terminal",
  id: "lab-full-disk",
  title: "The disk is full",
  unit: "disks",
  minutes: 8,
  task: [
    "The studio records every program on a small disk of its own, at `/srv/studio`. Tonight's recording fails: `No space left on device`.",
    "Find out what fills the disk, and free the space without losing a recording:",
    "- At least half of the disk is free again.\n- All recordings are still there.\n- The program `recorder` has its log file open. The file that it writes to must still exist, and belong to it, or it loses its log.",
    "You may use `sudo`. The disk is tiny on purpose, so that you can see the effect.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    people: [{ name: "noor", groups: ["sudo"] }, { name: "recorder", system: true }],
    files: [
      { path: "/srv/studio/", owner: "recorder", group: "recorder", at: "2026-03-01 08:00" },
      { path: "/srv/studio/recordings/2026-03-10.ogg", text: "OggS".repeat(90_000), owner: "recorder", group: "recorder", at: "2026-03-10 20:00" },
      { path: "/srv/studio/recordings/2026-03-11.ogg", text: "OggS".repeat(110_000), owner: "recorder", group: "recorder", at: "2026-03-11 20:00" },
      { path: "/srv/studio/logs/recorder.log", text: "2026-03-11 20:00 INFO recording saved\n", owner: "recorder", group: "recorder", mode: 0o640, at: "2026-03-11 20:00" },
      { path: "/srv/studio/logs/debug.log", text: LOG, owner: "recorder", group: "recorder", mode: 0o640, at: "2026-03-12 14:29" },
      { path: "/srv/studio/notes.txt", text: "The level meter writes a debug line ten times a second since Monday.\n", owner: "noor", group: "noor", at: "2026-03-09 18:00" },
    ],
    processes: [{ pid: 977, user: "recorder", cpu: 1.1, mem: 1.4, command: "/usr/bin/recorder --log /srv/studio/logs/debug.log" }],
    disks: [
      { device: "/dev/sda1", mount: "/", size: 20_466_256, used: 6_213_408, available: 13_187_892 },
      { device: "/dev/sdb1", mount: "/srv/studio", size: 5_100, used: 48, available: 4_980 },
    ],
  },
  goals: [
    {
      text: "At least half of the disk is free",
      check: ({ m }) => (m.spaceBelow(m.at("/srv/studio")!) <= 2_500 ? null : "The disk is still more than half full. What is the largest thing on it?"),
    },
    {
      text: "All recordings are still there",
      check: ({ m }) => (["2026-03-10", "2026-03-11"].every((d) => (m.textAt(`/srv/studio/recordings/${d}.ogg`)?.length ?? 0) >= 360_000) ? null : "A recording is gone or damaged. Start over to get it back."),
    },
    {
      text: "The recorder still has its log file",
      check: ({ m }) => {
        const n = m.at("/srv/studio/logs/debug.log");
        if (n?.type !== "file") return "The log file is gone. The program goes on writing to the deleted file, and the space stays taken until it ends. Start over, and empty the file instead.";
        return n.owner === "recorder" && m.textAt("/srv/studio/logs/recorder.log") !== null ? null : "The log files must still be there and belong to `recorder`.";
      },
    },
  ],
  hints: [
    "`df -h` shows how full each disk is. Then `sudo du -ah /srv/studio | sort -h` lists everything on it, the largest at the end.",
    "Look into the large file before you do anything: `sudo tail -n 3` and its path. Is it worth keeping?",
    "A program has the file open. If you delete it with `rm`, the space stays taken until the program ends. Empty the file instead.",
    "`sudo truncate -s 0` and the path empties a file. `sudo echo > file` does not work, as your own shell opens the file, and not `sudo`.",
  ],
  solution: [
    { run: "df -h", say: "The disk at `/srv/studio` is full." },
    { run: "sudo du -ah /srv/studio | sort -h", say: "The largest file is `logs/debug.log`." },
    { run: "sudo tail -n 3 /srv/studio/logs/debug.log", say: "Only messages for finding faults. Nobody needs them." },
    { run: "sudo truncate -s 0 /srv/studio/logs/debug.log", say: "Empty it. The file stays, and the program can go on writing." },
    { run: "df -h /srv/studio", say: "There is space again." },
  ],
  otherWays: [
    ["sudo sh -c '> /srv/studio/logs/debug.log'"],
    ["sudo cp /dev/null /srv/studio/logs/debug.log"],
    ["sudo find /srv/studio -size +1M -exec ls -lh {} \\;", "echo -n | sudo tee /srv/studio/logs/debug.log"],
    ["sudo -u recorder truncate -s 100K /srv/studio/logs/debug.log"],
  ],
  recap: [
    "- `df` shows which disk is full, and `du` shows what fills it.\n- Look before you delete: a log is often worth its last lines.\n- A deleted file takes up space as long as a program has it open. Empty a log that is in use.\n- This only buys time. The lasting repair is to switch off the debug messages, and to let `logrotate` keep logs small.",
  ],
  sources: [man("df"), man("du"), coreutils("truncate", "truncate-invocation"), man("logrotate", 8)],
};
