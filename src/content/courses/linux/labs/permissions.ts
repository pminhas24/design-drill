import type { TerminalLab } from "../../../../labs/types.js";
import { mayAs, modeOf } from "../../../../labs/shell/commands/files.js";
import { coreutils, man, openssh, ubuntu } from "../sources.js";

const PEOPLE = [{ name: "noor", groups: ["sudo"] }, { name: "ana" }, { name: "ben" }, { name: "zoe" }];

export const openDoors: TerminalLab = {
  kind: "terminal",
  id: "lab-open-doors",
  title: "Close what stands open",
  unit: "permissions",
  minutes: 7,
  task: [
    "Someone helped you to set up your account, and now too many people can read too much. Others have accounts on this computer as well. Put your home folder in order:",
    "- `keys/id_station` is a private key. Only you may read and change it, and nobody else may do anything with it.\n- The folder `keys` itself is only for you as well.\n- `diary.txt` is private too.\n- `website/index.html` must stay readable for everyone, but only you may change it.\n- `bin/hello.sh` should start when you type `./bin/hello.sh`. Nobody but you may change it.",
    "You own all of these files, so you need no `sudo`. Use the smallest rights that do the job: a text file does not need to be a program.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    people: PEOPLE,
    files: [
      { path: "/home/noor/", owner: "noor", mode: 0o755, at: "2026-03-01 08:00" },
      { path: "/home/noor/keys/", mode: 0o755, at: "2026-03-02 08:00" },
      { path: "/home/noor/keys/id_station", text: "PRIVATE KEY of the station (not a real one)\n", mode: 0o644, at: "2026-03-02 08:00" },
      { path: "/home/noor/keys/id_station.pub", text: "ssh-ed25519 public-half noor@studio\n", mode: 0o644, at: "2026-03-02 08:00" },
      { path: "/home/noor/diary.txt", text: "Today the mixer broke again.\n", mode: 0o666, at: "2026-03-11 22:10" },
      { path: "/home/noor/website/index.html", text: "<h1>Studio radio</h1>\n", mode: 0o666, at: "2026-03-05 12:00" },
      { path: "/home/noor/bin/hello.sh", text: '#!/bin/bash\necho "Good morning, studio"\n', mode: 0o664, at: "2026-03-05 12:30" },
    ],
  },
  goals: [
    {
      text: "Only you can use the key and its folder",
      check: ({ m }) => {
        const key = modeOf(m, "/home/noor/keys/id_station");
        const dir = modeOf(m, "/home/noor/keys");
        if (key === null || dir === null) return "The key or its folder is gone. Start over to get it back.";
        if (!["600", "400"].includes(key)) return /^[46]00$/.test(key) ? null : key.endsWith("00") ? "The key still has a right it does not need. It is no program." : "Others still have a right on the key.";
        return dir === "700" ? null : dir.endsWith("00") ? "You need all three rights on the folder `keys` to work in it." : "Others can still look into the folder `keys`.";
      },
    },
    {
      text: "Your diary is private",
      check: ({ m }) => {
        const mode = modeOf(m, "/home/noor/diary.txt");
        return mode === "600" ? null : mode === null ? "The diary is gone. Start over to get it back." : mode.endsWith("00") ? "You want to read and write your diary, and not run it." : "Others still have a right on `diary.txt`.";
      },
    },
    {
      text: "Everyone can read the web page, and only you can change it",
      check: ({ m }) => {
        if (!mayAs(m, "ben", "/home/noor/website/index.html", 4)) return "Others can no longer read the page. They need `r` on it, and `x` on each folder on the way.";
        const mode = modeOf(m, "/home/noor/website/index.html");
        return mode === "644" ? null : mayAs(m, "ben", "/home/noor/website/index.html", 2) ? "Others can still change the page." : "The rights of the page are not right yet. Everyone reads it, you also write, and nobody runs it.";
      },
    },
    {
      text: "`hello.sh` starts, and only you can change it",
      check: ({ m }) => {
        const mode = modeOf(m, "/home/noor/bin/hello.sh");
        if (mode === null) return "The script is gone. Start over to get it back.";
        if (!mayAs(m, "noor", "/home/noor/bin/hello.sh", 1)) return "You cannot start the script yet.";
        if (!mayAs(m, "noor", "/home/noor/bin/hello.sh", 4)) return "Bash has to read the script to run it.";
        return /^7[0145][0145]$/.test(mode) || /^5[0145][0145]$/.test(mode) ? null : "Someone else can still change the script.";
      },
    },
  ],
  hints: [
    "`ls -l` shows the rights of files, and `ls -ld keys` those of the folder itself.",
    "In numbers, 4 is read, 2 is write and 1 is execute. Add them up for you, for your group and for all others.",
    "Private to you means `600` for a file, and `700` for a folder. A folder needs `x`, or you cannot enter it.",
    "`644` is right for a page that everyone may read. For the script, `chmod 755` or `chmod 700` does it. `chmod u+x` alone would leave the right of the group to change it.",
  ],
  solution: [
    { run: "ls -l keys diary.txt website bin", say: "See how things are now." },
    { run: "chmod 700 keys", say: "Only you may look into the folder and use it." },
    { run: "chmod 600 keys/id_station diary.txt", say: "You read and write, and nobody else does anything." },
    { run: "chmod 644 website/index.html", say: "Everyone reads the page, and only you change it." },
    { run: "chmod 755 bin/hello.sh", say: "Everyone may start the script, and only you change it." },
    { run: "./bin/hello.sh", say: "Try it." },
  ],
  otherWays: [
    ["chmod go= keys keys/id_station diary.txt", "chmod go-w website/index.html", "chmod u+x,g-w bin/hello.sh"],
    ["cd keys", "chmod 400 id_station", "chmod 700 .", "cd ..", "chmod u=rw,go= diary.txt", "chmod u=rw,go=r website/index.html", "chmod 700 bin/hello.sh"],
    ["chmod -R go-rwx keys diary.txt", "chmod go-w website/index.html bin/hello.sh", "chmod a+x bin/hello.sh"],
  ],
  recap: [
    "- `600` for private files, `700` for private folders, `644` for files that everyone reads, `755` for programs and open folders.\n- To reach a file, people also need `x` on every folder on the way. So a closed folder protects all that is in it.\n- SSH refuses to use a private key that others can read.\n- Never use `777` to make an error go away. It lets every account change the file.",
  ],
  sources: [man("chmod"), coreutils("Numeric Modes", "Numeric-Modes"), openssh("ssh")],
};

export const sharedFolder: TerminalLab = {
  kind: "terminal",
  id: "lab-shared-folder",
  title: "A folder for the team",
  unit: "permissions",
  minutes: 8,
  task: [
    "Ana and Ben make the morning show together. They need the folder `/srv/morning` to share their files. Set it up so that:",
    "- Ana and Ben can both read, add and change files in it.\n- Each can change the files of the other, also those that are made later.\n- Zoe, who has an account too, cannot even look inside.",
    "The group `morning` exists, and Ana is in it already. Ben is not. You may use `sudo`. To try something as another person, put `sudo -u ana` or `sudo -u zoe` in front of a command.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    people: [{ name: "noor", groups: ["sudo"] }, { name: "ana", groups: ["morning"] }, { name: "ben" }, { name: "zoe" }],
    groups: ["morning"],
    files: [
      { path: "/srv/morning/", owner: "root", group: "root", mode: 0o755, at: "2026-03-10 08:00" },
      { path: "/srv/morning/jingles.txt", text: "1. Coffee\n2. Traffic\n", owner: "ana", group: "ana", mode: 0o644, at: "2026-03-10 09:00" },
      { path: "/srv/morning/plan.txt", text: "6:00 news\n6:10 weather\n", owner: "root", group: "root", mode: 0o644, at: "2026-03-10 09:00" },
    ],
  },
  goals: [
    {
      text: "Ana and Ben can read and change everything in it",
      check: ({ m }) => {
        if (!m.person("ben")!.groups.includes("morning")) return "Ben is not in the group `morning` yet.";
        if (!m.person("ana")!.groups.includes("morning")) return "Ana is no longer in the group `morning`.";
        for (const who of ["ana", "ben"]) {
          const name = who === "ana" ? "Ana" : "Ben";
          if (!mayAs(m, who, "/srv/morning", 2) || !mayAs(m, who, "/srv/morning", 1) || !mayAs(m, who, "/srv/morning", 4)) return `${name} cannot add files to the folder yet.`;
          for (const f of ["jingles.txt", "plan.txt"]) if (!mayAs(m, who, `/srv/morning/${f}`, 4) || !mayAs(m, who, `/srv/morning/${f}`, 2)) return `${name} cannot change \`${f}\` yet.`;
        }
        return null;
      },
    },
    {
      text: "New files belong to the group `morning`",
      check: ({ m }) => {
        const n = m.at("/srv/morning");
        return n?.type === "dir" && n.group === "morning" && n.mode & 0o2000 ? null : "A file that Ana makes there would belong to her own group. There is a bit for folders that hands the group down.";
      },
    },
    {
      text: "Zoe cannot look inside",
      check: ({ m }) => ([4, 2, 1] as const).some((bit) => mayAs(m, "zoe", "/srv/morning", bit)) ? (m.person("zoe")!.groups.includes("morning") ? "Zoe is in the group `morning`, and should not be." : "Zoe still has a right on the folder.") : null,
    },
  ],
  hints: [
    "`id ben` shows the groups of Ben. `sudo usermod -aG group person` adds a group. Without the `a`, all other groups of the person would be lost.",
    "Give the folder and what is in it to the group: `sudo chgrp -R morning /srv/morning`.",
    "The group needs `rwx` on the folder and `rw` on the files. With `X` instead of `x`, `chmod -R` sets the right to execute only on folders: `g+rwX`.",
    "`chmod g+s` on the folder makes new files take over its group. In numbers, that is a 2 in front: `2770`. The last digit, 0, keeps all others out.",
  ],
  solution: [
    { run: "sudo usermod -aG morning ben", say: "Put Ben into the group, and keep the groups he has." },
    { run: "sudo chgrp -R morning /srv/morning", say: "Give the folder and the files in it to the group." },
    { run: "sudo chmod -R g+rwX,o= /srv/morning", say: "The group may read and write everything, and enter folders. All others get nothing." },
    { run: "sudo chmod g+s /srv/morning", say: "New files take over the group of the folder." },
    { run: "sudo -u ben touch /srv/morning/ben.txt", say: "Try it as Ben." },
    { run: "sudo ls -l /srv/morning", say: "The new file belongs to the group `morning`." },
    { run: "sudo -u zoe ls /srv/morning", say: "Zoe is refused, as it should be." },
  ],
  otherWays: [
    ["sudo usermod -aG morning ben", "sudo chown -R root:morning /srv/morning", "sudo chmod 2770 /srv/morning", "sudo chmod 660 /srv/morning/jingles.txt /srv/morning/plan.txt"],
    ["sudo usermod -a -G morning ben", "sudo chown -R ana:morning /srv/morning", "sudo chmod -R 770 /srv/morning", "sudo chmod g+s /srv/morning"],
  ],
  recap: [
    "- Share through a group, not by opening a folder to all others.\n- The setgid bit on a folder (`g+s`) makes new files belong to its group. Whether the group may also *write* to them depends on the person's `umask`. On Ubuntu, it may.\n- On a real computer, a person gets a new group only after signing in again.\n- Test as the people concerned, and also as someone who should be refused.",
  ],
  sources: [man("usermod", 8), coreutils("Directories and the Set-User-ID and Set-Group-ID Bits", "Directory-Setuid-and-Setgid"), ubuntu("User management", "how-to/security/user-management")],
};
