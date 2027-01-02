import type { TerminalLab } from "../../../../labs/types.js";
import { bash, coreutils, man } from "../sources.js";

const INTERVIEW = "ID3 interview with the baker, recorded on 4 March\n".repeat(90);

export const lostRecording: TerminalLab = {
  kind: "terminal",
  id: "lab-lost-recording",
  title: "Find the lost recording",
  unit: "files",
  minutes: 5,
  task: [
    "You work for a small radio station. In ten minutes, an interview goes on air, and nobody remembers where the recording was saved.",
    "You know three things: it is somewhere below your home folder, its name contains `interview`, and it ends in `.mp3`. There are also some failed recordings. They are empty.",
    "Put a **copy** of the real recording into the folder `on-air`. The original must stay where it is.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    files: [
      { path: "/home/noor/on-air/", at: "2026-03-01 09:00" },
      { path: "/home/noor/todo.txt", text: "Cut the interview with the baker\nCall Ana about Friday\n", at: "2026-03-11 17:20" },
      { path: "/home/noor/music/jingle.mp3", text: "ID3 jingle\n".repeat(200), at: "2026-01-20 10:00" },
      { path: "/home/noor/music/old/interview-test.mp3", text: "", at: "2026-02-02 11:00" },
      { path: "/home/noor/documents/interview-questions.txt", text: "1. When do you get up?\n2. What is in the bread?\n", at: "2026-03-03 16:00" },
      { path: "/home/noor/documents/plans/march.txt", text: "4 March: the baker\n18 March: the lighthouse\n", at: "2026-02-27 12:00" },
      { path: "/home/noor/recordings/2026/february/interview-mayor.mp3", text: "", at: "2026-02-11 15:00" },
      { path: "/home/noor/recordings/2026/march/week1/interview-baker.mp3", text: INTERVIEW, at: "2026-03-04 15:42" },
      { path: "/home/noor/recordings/2026/march/week1/street-noise.mp3", text: "ID3 noise\n".repeat(150), at: "2026-03-04 15:10" },
    ],
  },
  goals: [
    {
      text: "The recording is in `on-air`",
      check: ({ m }) => {
        const folder = m.at("/home/noor/on-air");
        if (folder?.type !== "dir") return "The folder `on-air` is gone. Start over, or make it again.";
        const kids = [...folder.kids.values()];
        if (kids.some((k) => k.type === "file" && k.text === INTERVIEW)) return null;
        return kids.length === 0 ? "`on-air` is still empty." : "What is in `on-air` is not the real recording. Compare the sizes.";
      },
    },
    {
      text: "Nothing else is in there",
      check: ({ m }) => {
        const folder = m.at("/home/noor/on-air");
        return folder?.type === "dir" && folder.kids.size <= 1 ? null : "There is more than one thing in `on-air`. Only the recording should go on air.";
      },
    },
    {
      text: "The original is still in its place",
      check: ({ m }) => (m.textAt("/home/noor/recordings/2026/march/week1/interview-baker.mp3") === INTERVIEW ? null : "The original has gone or changed. A copy leaves it where it is."),
    },
  ],
  hints: [
    "Looking into each folder takes long. One command walks through all folders below a place and compares names.",
    "`find` takes a place and a test: `find ~ -name '*interview*'`. Put the pattern in quotes, so that the shell leaves it alone.",
    "More than one file ends in `.mp3`. `ls -l` shows the size of each, and `find` can leave out empty ones with `-not -empty`.",
    "Copy with `cp`, the full path that `find` printed, and then `on-air`. The Tab key finishes long names.",
  ],
  solution: [
    { run: "find ~ -name '*interview*.mp3' -not -empty", say: "Search below the home folder for the name, and leave out the empty files." },
    { run: "cp recordings/2026/march/week1/interview-baker.mp3 on-air/", say: "Copy it. `cp` leaves the original alone, and `mv` would not." },
    { run: "ls -l on-air", say: "Look whether it arrived, with its size." },
  ],
  otherWays: [
    ["ls -R", "cd recordings/2026/march/week1", "ls -l", "cp interview-baker.mp3 ~/on-air"],
    ["find recordings -type f -name '*interview*.mp3' -size +1k -exec cp {} on-air \\;"],
    ["cp \"$(find . -name 'interview*.mp3' -size +0)\" on-air/baker.mp3"],
    ["find . -name 'interview*.mp3' -not -empty | xargs -I{} cp {} on-air/"],
    ["cat recordings/*/*/*/interview-baker.mp3 > on-air/interview-baker.mp3"],
  ],
  recap: [
    "- `find` walks through every folder below a place. Give it tests: `-name`, `-type f`, `-size`, `-empty`.\n- Quotes around a pattern keep the shell from replacing it before `find` sees it.\n- `cp` copies, `mv` moves. When something must not get lost, copy first.\n- A name alone proves little. Look at the size before you use a file.",
  ],
  sources: [man("find"), coreutils("cp", "cp-invocation")],
};

export const tidyDownloads: TerminalLab = {
  kind: "terminal",
  id: "lab-tidy-downloads",
  title: "Tidy up a full folder",
  unit: "files",
  minutes: 7,
  task: [
    "Your `downloads` folder has grown for months. Bring order into it:",
    "- All pictures (`.jpg` and `.png`) go into a new folder `pictures` in your home folder.\n- All PDF files go into the folder `documents`, which exists already.\n- All files that end in `.tmp` are leftovers. Delete them.\n- Everything else stays in `downloads`.",
    "Some names contain spaces, and there is a file that looks like a leftover but is not one. There is no trash can, so look before you delete.",
  ],
  machine: {
    user: "noor",
    now: "2026-03-12 14:30",
    files: [
      { path: "/home/noor/documents/rent.pdf", text: "%PDF rent contract\n", at: "2026-01-02 10:00" },
      { path: "/home/noor/downloads/roof.jpg", text: "picture of a roof\n", at: "2026-02-12 10:00" },
      { path: "/home/noor/downloads/summer party.jpg", text: "picture of a party\n", at: "2025-08-02 22:10" },
      { path: "/home/noor/downloads/logo.png", text: "picture of the logo\n", at: "2026-02-20 09:30" },
      { path: "/home/noor/downloads/invoice 17.pdf", text: "%PDF invoice 17\n", at: "2026-03-02 12:00" },
      { path: "/home/noor/downloads/manual.pdf", text: "%PDF manual of the mixer\n", at: "2025-11-12 12:00" },
      { path: "/home/noor/downloads/a81.tmp", text: "half a download\n", at: "2026-02-20 09:31" },
      { path: "/home/noor/downloads/b02.tmp", text: "half a download\n", at: "2026-02-28 19:04" },
      { path: "/home/noor/downloads/tmp-keep.txt", text: "Studio key: ask Ana\nDo not delete!\n", at: "2026-03-10 08:00" },
      { path: "/home/noor/downloads/playlist.txt", text: "1. Morning song\n2. Rain\n", at: "2026-03-08 20:00" },
    ],
  },
  goals: [
    {
      text: "The three pictures are in `pictures`",
      check: ({ m }) => {
        const d = m.at("/home/noor/pictures");
        if (d?.type !== "dir") return "There is no folder `pictures` in your home folder yet.";
        const missing = ["roof.jpg", "summer party.jpg", "logo.png"].filter((n) => !d.kids.has(n));
        if (missing.length > 0) return `${missing.length === 3 ? "No picture is" : `Not all pictures are`} in \`pictures\` yet.`;
        return d.kids.size === 3 ? null : "There is something in `pictures` that is no picture.";
      },
    },
    {
      text: "The PDF files are in `documents`",
      check: ({ m }) => {
        const d = m.at("/home/noor/documents");
        if (d?.type !== "dir" || !d.kids.has("rent.pdf")) return "`rent.pdf` was in `documents` before, and it must stay.";
        if (!["invoice 17.pdf", "manual.pdf"].every((n) => d.kids.has(n))) return "Not all PDF files are in `documents` yet.";
        return d.kids.size === 3 ? null : "There is something in `documents` that does not belong there.";
      },
    },
    {
      text: "The leftovers are deleted",
      check: ({ m }) => (["downloads", "documents", "pictures"].some((f) => [...((m.at(`/home/noor/${f}`) as { kids?: Map<string, unknown> } | null)?.kids?.keys() ?? [])].some((n) => n.endsWith(".tmp"))) ? "There are still files that end in `.tmp`." : null),
    },
    {
      text: "Only the two text files are left in `downloads`",
      check: ({ m }) => {
        const d = m.at("/home/noor/downloads");
        const left = d?.type === "dir" ? [...d.kids.keys()] : [];
        if (!["tmp-keep.txt", "playlist.txt"].every((n) => left.includes(n))) return "A file is missing that should have stayed in `downloads`. Start over to get it back.";
        return left.length === 2 ? null : "There is more in `downloads` than the two text files.";
      },
    },
  ],
  hints: [
    "Start with `ls downloads`. Then `mkdir` makes the new folder.",
    "A pattern such as `downloads/*.pdf` stands for all names that end that way, also for those with spaces.",
    "`mv` takes several files at once. The last name is the folder they go to: `mv downloads/*.pdf documents/`.",
    "Before you delete with a pattern, show it with `ls`: `ls downloads/*.tmp`. If the list is right, put `rm` in place of `ls`. The pattern `*tmp*` would take too much.",
  ],
  solution: [
    { run: "ls downloads", say: "Look first." },
    { run: "mkdir pictures", say: "Make the new folder." },
    { run: "mv downloads/*.jpg downloads/*.png pictures/", say: "Move both kinds of pictures in one go. The pattern copes with spaces in names." },
    { run: "mv downloads/*.pdf documents/", say: "The same with the PDF files." },
    { run: "ls downloads/*.tmp", say: "Show what the pattern stands for, before anything is deleted." },
    { run: "rm downloads/*.tmp", say: "The list was right, so delete. `tmp-keep.txt` does not end in `.tmp` and stays." },
  ],
  otherWays: [
    ["cd downloads", "mkdir ../pictures", "mv roof.jpg 'summer party.jpg' logo.png ../pictures", "mv invoice\\ 17.pdf manual.pdf ../documents", "rm a81.tmp b02.tmp"],
    ["mkdir -p ~/pictures && mv ~/downloads/*.{jpg,png} ~/pictures", "mv ~/downloads/*.pdf ~/documents", "find ~/downloads -name '*.tmp' -delete"],
    ["mkdir pictures", "find downloads \\( -name '*.jpg' -o -name '*.png' \\) -exec mv {} pictures \\;", "find downloads -name '*.pdf' -exec mv -t documents {} +", "rm -f downloads/*.tmp"],
    ["mkdir pictures", "cp downloads/*.jpg downloads/*.png pictures", "rm downloads/*.jpg downloads/*.png downloads/*.tmp", "cp downloads/*.pdf documents/ && rm downloads/*.pdf"],
  ],
  recap: [
    "- One pattern moves or deletes many files at once. The shell fills it in before the command starts.\n- Names with spaces are no problem for a pattern. When you type them, put them in quotes.\n- Before `rm` with a pattern, run `ls` with the same pattern. Deleted files do not come back.",
  ],
  sources: [bash("Filename Expansion", "Filename-Expansion"), coreutils("mv", "mv-invocation"), coreutils("rm", "rm-invocation")],
};
