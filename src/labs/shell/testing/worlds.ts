import { labs } from "../../../content/courses/linux/labs/index.js";
import { general, type World } from "./cases.js";

/** A container has no services, no disks of its own and other programs, so these are left out. */
const ELSEWHERE = /\b(systemctl|journalctl|curl|ps|kill|pkill|killall|df)\b/;

/** What is compared with a real Linux: a list of commands, and every command of the labs' solutions. */
export const worlds: Record<string, World> = {
  general,
  ...Object.fromEntries(
    labs.flatMap((lab) =>
      lab.kind === "terminal" ? [[lab.id, { spec: lab.machine, cases: [lab.solution.map((s) => s.run), ...lab.otherWays].map((lines) => lines.filter((l) => !ELSEWHERE.test(l))).filter((l) => l.length > 0) }]] : [],
    ),
  ),
};
