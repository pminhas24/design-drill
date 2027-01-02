import type { TerminalLab } from "../../../../labs/types.js";
import { coreutils, link, man } from "../sources.js";

const line = (ip: string, time: string, ask: string, status: number, size: number) => `${ip} - - [11/Mar/2026:${time} +0000] "GET ${ask} HTTP/1.1" ${status} ${size}`;
/** A day of visits. Some addresses ask often without an error, and one page is itself called /404, so that a plain search misleads. */
const ACCESS = [
  ["192.0.2.14", "06:02:11", "/", 200, 5120], ["192.0.2.14", "06:02:12", "/style.css", 200, 2210], ["198.51.100.23", "06:10:40", "/schedule", 200, 3120], ["203.0.113.50", "06:31:02", "/shows/2024", 404, 196],
  ["192.0.2.14", "07:00:10", "/live", 200, 812], ["203.0.113.50", "07:01:33", "/shows/2023", 404, 196], ["198.51.100.23", "07:12:09", "/old/jobs", 404, 196], ["192.0.2.14", "07:30:00", "/live", 200, 812],
  ["203.0.113.50", "08:02:21", "/shows/2024", 404, 196], ["192.0.2.14", "08:30:00", "/live", 200, 812], ["192.0.2.88", "08:44:17", "/help/404", 200, 640], ["192.0.2.88", "08:44:31", "/help/404", 200, 640],
  ["198.51.100.23", "09:05:55", "/song/404", 200, 404], ["203.0.113.50", "09:10:12", "/shows/2022", 404, 196], ["192.0.2.14", "09:30:00", "/live", 200, 812], ["198.51.100.7", "09:41:28", "/old/jobs", 404, 196],
  ["192.0.2.88", "10:15:02", "/help/404", 200, 640], ["192.0.2.14", "10:30:00", "/live", 200, 812], ["192.0.2.88", "10:59:59", "/", 200, 5120], ["198.51.100.23", "11:20:10", "/logo-small.png", 404, 196],
].map((x) => line(...(x as [string, string, string, number, number]))).join("\n");

export const missingPages: TerminalLab = {
  kind: "terminal",
  id: "lab-missing-pages",
  title: "Read a web server's log",
  unit: "pipes",
  minutes: 8,
  task: [
    "Listeners complain that links on the radio's website lead nowhere. The web server writes one line for each request into `access.log` in your home folder:",
    "```\n192.0.2.14 - - [date] \"GET /live\n  HTTP/1.1\" 200 812\n```",
    "The columns are the address of the visitor, the date, the page, the **status** and the size. Status 404 means that the page does not exist. Write two files in your home folder:",
    "- `missing.txt`: the pages that were asked for and do not exist, each one once, in alphabetical order, one per line\n- `busiest.txt`: the address that got the most 404 answers, and nothing else",
    "Careful: 404 also appears in other columns.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    files: [{ path: "/home/noor/access.log", text: `${ACCESS}\n`, at: "2026-03-11 23:59" }],
  },
  goals: [
    {
      text: "`missing.txt` lists the missing pages",
      check: ({ m }) => {
        const text = m.textAt("/home/noor/missing.txt");
        if (text === null) return "There is no file `missing.txt` in your home folder yet.";
        const lines = text.trim().split(/\n/).map((l) => l.trim());
        const right = ["/logo-small.png", "/old/jobs", "/shows/2022", "/shows/2023", "/shows/2024"];
        if (lines.some((l) => l === "/help/404" || l === "/song/404")) return "There is a page in it that does exist. Look at the status, not for 404 anywhere in the line.";
        if (lines.some((l) => !l.startsWith("/") || l.includes(" "))) return "Each line should hold only a page, such as `/live`.";
        if (new Set(lines).size < lines.length) return "Some pages are in it more than once.";
        if (!right.every((p) => lines.includes(p))) return "Some missing pages are not in it yet.";
        if (lines.length > right.length) return "There is a page in it that does exist.";
        return lines.every((l, i) => l === right[i]) ? null : "The pages are right, but not in alphabetical order.";
      },
    },
    {
      text: "`busiest.txt` holds the address with the most 404 answers",
      check: ({ m }) => {
        const text = m.textAt("/home/noor/busiest.txt")?.trim();
        if (text === undefined) return "There is no file `busiest.txt` in your home folder yet.";
        if (text === "203.0.113.50") return null;
        if (text.includes("203.0.113.50")) return "The address is in it, but so is something else. Only the address should be there.";
        return text === "192.0.2.14" || text === "192.0.2.88" ? "This address asks a lot, but not for missing pages. Count only the lines with the status 404." : "This is not the address.";
      },
    },
    {
      text: "The log has not changed",
      check: ({ m }) => (m.textAt("/home/noor/access.log") === `${ACCESS}\n` ? null : "The log has changed. Start over to get it back."),
    },
  ],
  hints: [
    "Look at the log first: `head -n 5 access.log`. Count the columns. The address is the first one. Which one is the status?",
    "`awk` picks lines by a column: `awk '$9 == 404' access.log` shows only the lines with the status 404.",
    "With `{print $7}` behind the condition, `awk` prints only the page. `sort -u` sorts, and keeps each line once. `>` writes the result into a file.",
    "To count, sort the addresses, and then `uniq -c`. After that, `sort -rn` puts the largest number first, and `head -n 1` keeps the first line.",
  ],
  solution: [
    { run: "head -n 3 access.log", say: "See how a line is built. The page is column 7, and the status is column 9." },
    { run: "awk '$9 == 404 {print $7}' access.log | sort -u > missing.txt", say: "Take the page of each line whose status is 404. Sort the list, and keep each page once." },
    { run: "cat missing.txt", say: "Check the result." },
    { run: "awk '$9 == 404 {print $1}' access.log | sort | uniq -c | sort -rn", say: "Count how often each address got a 404. The largest number comes first." },
    { run: "awk '$9 == 404 {print $1}' access.log | sort | uniq -c | sort -rn | head -n 1 | awk '{print $2}' > busiest.txt", say: "The same again, and only the address of the first line goes into the file." },
  ],
  otherWays: [
    ["grep '\" 404 ' access.log | cut -d' ' -f7 | sort | uniq > missing.txt", "grep '\" 404 ' access.log | cut -d ' ' -f 1 | sort | uniq -c | sort -n", "echo 203.0.113.50 > busiest.txt"],
    ["grep ' 404 [0-9]*$' access.log > bad.txt", "cut -d' ' -f7 bad.txt | sort -u | tee missing.txt", "cut -d' ' -f1 bad.txt | sort | uniq -c | sort -nr | head -1 | tr -s ' ' | cut -d' ' -f3 > busiest.txt"],
    ["awk '$9 == 404 {c[$1]++} END {for (a in c) print c[a], a}' access.log | sort -n | tail -n 1 | cut -d' ' -f2 > busiest.txt", "awk '$9 ~ /404/ {print $7}' access.log | sort | uniq | sed -n 'p' > missing.txt"],
  ],
  recap: [
    "- Look at a few lines first, and count the columns.\n- Searching for `404` anywhere finds too much. Test the column you mean.\n- `sort | uniq -c | sort -rn | head` answers \"what comes most often?\" for any list.\n- `uniq` only joins lines that stand next to each other, so `sort` comes before it.",
  ],
  sources: [coreutils("uniq", "uniq-invocation"), link("Apache HTTP Server: Log files", "https://httpd.apache.org/docs/2.4/logs.html"), link("POSIX manual: awk(1p)", "https://man7.org/linux/man-pages/man1/awk.1p.html")],
};

export const guestList: TerminalLab = {
  kind: "terminal",
  id: "lab-guest-list",
  title: "Three lists become one",
  unit: "pipes",
  minutes: 6,
  task: [
    "The radio celebrates its birthday. Three people collected guests, each in a file of their own, in the folder `party`. The door needs **one** list.",
    "Write it to `guests.txt` in your home folder:",
    "- every guest once, although some are on more than one list\n- in alphabetical order\n- without the guests who cancelled. Their lines end in `(cancelled)`\n- without empty lines",
    "Whoever cancelled on one list has cancelled for good. Nobody did so twice, and the three files must stay as they are.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    files: [
      { path: "/home/noor/party/ana.txt", text: "Mia Berg\nTom Adler\n\nRosa Lind (cancelled)\nIda Falk\n", at: "2026-03-09 18:00" },
      { path: "/home/noor/party/ben.txt", text: "Ida Falk\nOle Brandt\nMia Berg\nKim Sund\n\n", at: "2026-03-10 11:00" },
      { path: "/home/noor/party/zoe.txt", text: "Tom Adler\nEva Moe\nPer Holm (cancelled)\nOle Brandt\nAxel Dahl\n", at: "2026-03-11 21:30" },
    ],
  },
  goals: [
    {
      text: "`guests.txt` has every guest once, in order",
      check: ({ m }) => {
        const text = m.textAt("/home/noor/guests.txt");
        if (text === null) return "There is no file `guests.txt` in your home folder yet.";
        const lines = text.replace(/\n$/, "").split("\n");
        const right = ["Axel Dahl", "Eva Moe", "Ida Falk", "Kim Sund", "Mia Berg", "Ole Brandt", "Tom Adler"];
        if (lines.some((l) => /cancelled|Rosa|Per Holm/.test(l))) return "Someone who cancelled is still on the list.";
        if (lines.some((l) => l.trim() === "")) return "There is an empty line in the list.";
        if (!right.every((g) => lines.includes(g))) return "A guest is missing.";
        if (new Set(lines).size < lines.length) return "Some guests are on the list more than once.";
        if (lines.length > right.length) return "There is something on the list that is not a guest.";
        return lines.every((l, i) => l === right[i]) ? null : "All guests are there, but not in alphabetical order.";
      },
    },
    {
      text: "The three lists are unchanged",
      check: ({ m }) => ([["ana", 5], ["ben", 5], ["zoe", 5]].every(([n, l]) => m.textAt(`/home/noor/party/${n}.txt`)?.split("\n").length === (l as number) + 1) ? null : "One of the lists has changed. Start over to get it back."),
    },
  ],
  hints: [
    "`cat party/*.txt` shows all three lists, one after the other. Build on that with pipes.",
    "`grep -v` leaves out the lines that fit. `grep -v cancelled` drops those who cancelled.",
    "An empty line has its start right before its end. As a pattern that is `^$`.",
    "`sort -u` sorts and keeps each line once. Look at the result on the screen first, and add `> guests.txt` when it is right.",
  ],
  solution: [
    { run: "cat party/*.txt", say: "See what is there." },
    { run: "cat party/*.txt | grep -v cancelled | grep -v '^$' | sort -u", say: "Leave out the cancelled guests and the empty lines. Then sort, and keep each name once." },
    { run: "cat party/*.txt | grep -v cancelled | grep -v '^$' | sort -u > guests.txt", say: "The result is right, so write it into the file." },
  ],
  otherWays: [
    ["sort party/ana.txt party/ben.txt party/zoe.txt | uniq | grep -vE 'cancelled|^$' > guests.txt"],
    ["cat party/*.txt > all.txt", "sed -i '/cancelled/d; /^$/d' all.txt", "sort -u -o guests.txt all.txt", "rm all.txt"],
    ["awk 'NF && !/cancelled/' party/*.txt | sort | uniq | tee guests.txt"],
    ["grep -hv cancelled party/*.txt | grep . | sort -u > guests.txt"],
  ],
  recap: [
    "- Build a pipe one step at a time, and look at the screen after each step. The file comes last.\n- `grep -v` is for leaving out, and `sort -u` is short for `sort | uniq`.\n- Never write into a file that the same command reads, as in `sort list > list`. The shell empties it first.",
  ],
  sources: [coreutils("sort", "sort-invocation"), man("grep")],
};
