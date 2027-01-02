import type { Machine, MachineSpec, Service } from "../../../../labs/shell/machine.js";
import type { TerminalLab } from "../../../../labs/types.js";
import { link, man, ubuntuMan } from "../sources.js";

/** The value of a line such as "port = 8080", without what stands behind a "#". */
export const setting = (text: string | null, key: string): string | undefined =>
  text
    ?.split("\n")
    .map((l) => l.replace(/#.*/, "").trim())
    .flatMap((l) => (l.split("=")[0]!.trim() === key && l.includes("=") ? [l.slice(l.indexOf("=") + 1).trim()] : []))
    .at(-1);

/** What a service can read: null when a file is missing or closed to its user. */
const readAs = (m: Machine, who: string, path: string): string | Error => {
  try {
    return m.read(path, m.person(who)!);
  } catch (e) {
    return e as Error;
  }
};

const streamer: NonNullable<MachineSpec["services"]>[number] = {
  name: "streamer",
  description: "Live stream of the studio",
  user: "streamer",
  exec: "/usr/bin/streamer --config /etc/streamer.conf",
  enabled: false,
  start(m) {
    const text = readAs(m, "streamer", "/etc/streamer.conf");
    if (text instanceof Error) return { ok: false, log: [`cannot read /etc/streamer.conf: ${text.message}`] };
    const port = setting(text, "port");
    if (port === undefined) return { ok: false, log: ["/etc/streamer.conf: there is no port"] };
    const at = text.split("\n").findIndex((l) => l.replace(/#.*/, "").split("=")[0]!.trim() === "port") + 1;
    if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) return { ok: false, log: ["reading /etc/streamer.conf", `/etc/streamer.conf, line ${at}: port must be a number from 1024 to 65535, and not "${port}"`] };
    const music = setting(text, "music") ?? "";
    const folder = m.at(music);
    if (folder?.type !== "dir") return { ok: false, log: ["reading /etc/streamer.conf", `music folder ${music || "(none)"}: No such file or directory`] };
    return { ok: true, log: ["reading /etc/streamer.conf", `playing from ${music}`, `listening on port ${port}`] };
  },
  port: (m) => Number(setting(m.textAt("/etc/streamer.conf"), "port")) || undefined,
  answer: (_, path) => (path === "/" ? { status: 200, body: "On air: Morning song\n" } : { status: 404, body: "Not here\n" }),
};

export const silentRadio: TerminalLab = {
  kind: "terminal",
  id: "lab-silent-radio",
  title: "A service that does not start",
  unit: "services",
  minutes: 8,
  task: [
    "The live stream is silent. The program behind it is a service called `streamer`. Last night someone changed its settings in `/etc/streamer.conf`, and then the computer was started again.",
    "Bring the stream back:",
    "- The service `streamer` runs.\n- It answers at port **8000**, where the listeners' apps look for it.\n- It starts by itself the next time the computer starts.",
    "You may use `sudo`. To change a file, open it with `nano`, as in `sudo nano /etc/streamer.conf`.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    people: [{ name: "noor", groups: ["sudo"] }, { name: "streamer", system: true }],
    files: [
      { path: "/etc/streamer.conf", text: "# Settings of the live stream\nname = Studio radio\n# The apps of our listeners use 8000\nport = 80o0\nmusic = /srv/musik\n", at: "2026-03-11 22:47" },
      { path: "/srv/music/morning-song.mp3", text: "ID3\n", at: "2026-02-01 10:00" },
      { path: "/srv/music/rain.mp3", text: "ID3\n", at: "2026-02-01 10:00" },
    ],
    services: [streamer],
    ready(m) {
      const s = m.service("streamer")!;
      m.clock -= 3 * 3_600_000;
      m.startService(s);
      m.clock += 3 * 3_600_000;
    },
  },
  goals: [
    {
      text: "The service runs",
      check: ({ m }) => (m.service("streamer")!.state === "active" ? null : "The service `streamer` is not running. Its log says why."),
    },
    {
      text: "It answers at port 8000",
      check: ({ m }) => {
        const s = m.service("streamer")!;
        if (s.state !== "active") return "Nothing answers as long as the service does not run.";
        return m.journal.filter((l) => l.unit === "streamer" && l.text.startsWith("listening")).at(-1)?.text === "listening on port 8000" ? null : "The service listens on another port. Changed settings count only after a restart.";
      },
    },
    {
      text: "It starts with the computer",
      check: ({ m }) => (m.service("streamer")!.enabled ? null : "After the next start of the computer, the stream would be silent again."),
    },
  ],
  hints: [
    "Ask the service itself: `systemctl status streamer`. The last lines are from its log. `journalctl -u streamer` shows the whole log.",
    "The log names the file and the line with the fault. Look closely at the port: a letter can look like a number.",
    "Repair the file, then run `sudo systemctl restart streamer`. If it fails again, read the log again. There can be more than one fault.",
    "`ls /srv` shows how the music folder is really called. And running now is not the same as starting with the computer: that is `sudo systemctl enable streamer`.",
  ],
  solution: [
    { run: "systemctl status streamer", say: "See the state and the last lines of the log. The port is not a number." },
    { run: "sudo sed -i 's/80o0/8000/' /etc/streamer.conf", say: "Replace the letter o by a zero. You can do the same by hand with `sudo nano /etc/streamer.conf`." },
    { run: "sudo systemctl restart streamer", say: "Try again. It prints nothing, and that alone does not mean that it worked." },
    { run: "journalctl -u streamer -n 4", say: "It stopped again, for a new reason: the music folder does not exist." },
    { run: "ls /srv", say: "The folder is called `music`, and not `musik`." },
    { run: "sudo sed -i 's/musik/music/' /etc/streamer.conf", say: "Repair the path." },
    { run: "sudo systemctl enable --now streamer", say: "Start it now, and at each start of the computer." },
    { run: "curl http://localhost:8000/", say: "Listen in, as an app would." },
  ],
  otherWays: [
    ["sudo nano /etc/streamer.conf\nname = Studio radio\nport=8000\nmusic=/srv/music\n", "sudo systemctl start streamer", "sudo systemctl enable streamer"],
    ["sudo mv /srv/music /srv/musik", "sudo sed -i 's/^port.*/port = 8000/' /etc/streamer.conf", "sudo systemctl enable streamer.service", "sudo systemctl restart streamer.service"],
    ["sudo ln -s /srv/music /srv/musik", "sudo sed -i 's/80o0/8000 # was broken/' /etc/streamer.conf", "sudo systemctl enable --now streamer"],
  ],
  recap: [
    "- `systemctl status` and `journalctl -u` come first. The reason is nearly always in the log.\n- After one repair, start the service again and read the log again. Faults hide behind each other.\n- `systemctl start` prints nothing, even when the program stops a moment later. Look at the status each time.\n- `start` is for now, and `enable` is for the next start of the computer. `enable --now` does both.\n- Check from outside, as a listener would, and not only the state of the service.",
  ],
  sources: [man("systemctl"), man("journalctl"), ubuntuMan("nano")],
};

// ---------- a site with several faults ----------

const shop: NonNullable<MachineSpec["services"]>[number] = {
  name: "shop",
  description: "Shop of the radio",
  user: "shop",
  exec: "/usr/bin/shop --config /etc/shop/shop.conf",
  enabled: true,
  start(m) {
    const text = readAs(m, "shop", "/etc/shop/shop.conf");
    if (text instanceof Error) return { ok: false, log: [`cannot open /etc/shop/shop.conf: ${text.message}`] };
    const port = setting(text, "port") ?? "8080";
    const other = m.processes.find((p) => p.command.includes(`--port ${port}`));
    if (other) return { ok: false, log: [`cannot listen on port ${port}: Address already in use`] };
    return { ok: true, log: [`reading pages from ${setting(text, "pages")}`, `listening on port ${port}`] };
  },
  port: (m) => Number(setting(m.textAt("/etc/shop/shop.conf"), "port")) || undefined,
  answer(m, path) {
    const pages = setting(m.textAt("/etc/shop/shop.conf"), "pages") ?? "";
    const page = readAs(m, "shop", `${pages}${path === "/" ? "/index.html" : path}`);
    if (!(page instanceof Error)) return { status: 200, body: page };
    return page.message === "Permission denied" ? { status: 403, body: "403 Forbidden\n" } : { status: 404, body: "404 Not Found\n" };
  },
};

const shopPage = "<h1>Radio shop</h1>\n<p>Mugs and shirts</p>\n";
const works = (m: Machine, s: Service) => s.state === "active" && s.port!(m) === 8080 && s.answer!(m, "/").status === 200;

export const brokenShop: TerminalLab = {
  kind: "terminal",
  id: "lab-broken-shop",
  title: "Repair the shop",
  unit: "rescue",
  minutes: 12,
  task: [
    "The radio sells mugs and shirts on its own small server. Since this morning, the shop does not open. A colleague tried to help, restarted things and changed something, and then went home.",
    "The shop is the service `shop`. Its settings are in `/etc/shop/shop.conf`, and its pages are in `/srv/shop`. Get it to work again:",
    "- `curl http://localhost:8080/` shows the page of the shop.\n- The shop can read its settings and pages, and **not every account** on the server can change them.\n- Nothing of the colleague's attempts is left running.",
    "There is more than one fault. Work from one to the next: look, repair one thing, test again.",
  ],
  machine: {
    user: "noor",
    host: "shop-server",
    now: "2026-03-12 14:30",
    people: [{ name: "noor", groups: ["sudo"] }, { name: "ben" }, { name: "shop", system: true }],
    files: [
      { path: "/etc/shop/", owner: "root", group: "shop", mode: 0o750, at: "2026-02-01 08:00" },
      { path: "/etc/shop/shop.conf", text: "port = 8080\npages = /srv/shop\n", owner: "root", group: "root", mode: 0o600, at: "2026-03-12 08:41" },
      { path: "/srv/shop/", owner: "root", group: "shop", mode: 0o750, at: "2026-02-01 08:00" },
      { path: "/srv/shop/index.html", text: shopPage, owner: "ben", group: "ben", mode: 0o600, at: "2026-03-12 08:52" },
      { path: "/srv/shop/mugs.html", text: "<h1>Mugs</h1>\n", owner: "root", group: "shop", mode: 0o640, at: "2026-02-01 08:00" },
    ],
    processes: [
      { pid: 812, user: "root", cpu: 0, mem: 0.4, command: "/usr/sbin/cron -f" },
      { pid: 1733, user: "ben", cpu: 0.2, mem: 1.2, command: "/usr/bin/shop --port 8080 --test" },
    ],
    services: [shop],
    ready(m) {
      const s = m.service("shop")!;
      m.clock -= 5 * 3_600_000;
      m.startService(s);
      m.clock += 5 * 3_600_000;
    },
  },
  goals: [
    {
      text: "The service `shop` runs",
      check: ({ m }) => (m.service("shop")!.state === "active" ? null : "The service does not run. `journalctl -u shop` says why."),
    },
    {
      text: "The page opens at port 8080",
      check: ({ m }) => {
        const s = m.service("shop")!;
        if (works(m, s)) return null;
        if (s.state !== "active") return "Nothing answers as long as the service does not run.";
        return s.port!(m) !== 8080 ? "The shop has to answer at port 8080." : "The shop answers, but not with its page. Which status does `curl -I` show?";
      },
    },
    {
      text: "Settings and pages are not open to everyone",
      check: ({ m }) => {
        for (const path of ["/etc/shop/shop.conf", "/srv/shop/index.html", "/srv/shop", "/etc/shop"]) {
          const n = m.at(path);
          if (!n) return `\`${path}\` is gone. Start over to get it back.`;
          if (n.mode & 0o002) return `Every account can change \`${path}\`.`;
        }
        return setting(m.textAt("/etc/shop/shop.conf"), "pages") === "/srv/shop" ? null : "The pages belong in `/srv/shop`.";
      },
    },
    {
      text: "The old test program is gone",
      check: ({ m }) => (m.processes.some((p) => p.pid === 1733) ? "A program that the colleague started still runs." : null),
    },
  ],
  hints: [
    "Start with `systemctl status shop` and `journalctl -u shop`. What is the last thing the shop complains about?",
    "The service runs as the user `shop`. `ls -l /etc/shop` needs `sudo` here. Compare the owner and group of the file with those of a file that works, such as `/srv/shop/mugs.html`.",
    "`sudo chgrp shop` and `sudo chmod 640` let the service read a file without opening it to all. Then restart the service and read the log again.",
    "\"Address already in use\" means that another program holds the port. `ps aux` shows it. It belongs to Ben, so you need `sudo kill` and its number.",
    "If `curl -I http://localhost:8080/` says 403, the shop may not read the page. It is the same fault as with the settings, in another file.",
  ],
  solution: [
    { run: "journalctl -u shop", say: "The shop cannot open its settings: permission denied." },
    { run: "sudo ls -l /etc/shop /srv/shop", say: "`shop.conf` belongs to root alone. `mugs.html` shows how it should be: group `shop`, mode 640." },
    { run: "sudo chgrp shop /etc/shop/shop.conf", say: "Give the file to the group of the service." },
    { run: "sudo chmod 640 /etc/shop/shop.conf", say: "The group may read it. All others still may not." },
    { run: "sudo systemctl restart shop", say: "Start it again. Nothing is printed, so look whether it runs." },
    { run: "journalctl -u shop -n 4", say: "There is a new fault: another program uses the port." },
    { run: "ps aux", say: "The colleague's test still runs, with `--port 8080`." },
    { run: "sudo kill 1733", say: "Ask it to end." },
    { run: "sudo systemctl restart shop", say: "Now the service starts." },
    { run: "curl -I http://localhost:8080/", say: "It answers with 403: the page is closed to it." },
    { run: "sudo chown root:shop /srv/shop/index.html", say: "Owner and group as with the other page." },
    { run: "sudo chmod 640 /srv/shop/index.html", say: "And the same rights." },
    { run: "curl http://localhost:8080/", say: "The shop is open." },
  ],
  otherWays: [
    ["sudo chown root:shop /etc/shop/shop.conf /srv/shop/index.html", "sudo chmod 640 /etc/shop/shop.conf /srv/shop/index.html", "sudo pkill -u ben shop", "sudo systemctl start shop"],
    ["sudo chmod 644 /etc/shop/shop.conf /srv/shop/index.html", "sudo kill -9 1733", "sudo systemctl restart shop"],
    ["sudo chown -R shop: /srv/shop /etc/shop", "sudo killall shop", "sudo systemctl restart shop"],
  ],
  recap: [
    "- Follow the request: does the service run, does it hold the port, can it read its files?\n- One change, then one test. With several changes at once, nobody knows which one helped.\n- A service can read only what its own user may read. That a file opens with `sudo` proves nothing.\n- Compare with something that works. `mugs.html` had the right owner and rights all along.\n- Write down what you changed, and tidy up your attempts.",
  ],
  sources: [man("systemctl"), man("ps"), link("MDN: HTTP 403", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/403")],
};
