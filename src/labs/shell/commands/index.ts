import { FILES } from "./files.js";
import type { Tool } from "./options.js";
import { ELSEWHERE, SYSTEM, TABLE } from "./system.js";
import { TEXT } from "./text.js";

/** Every command of the practice terminal. */
export const COMMANDS: Record<string, Tool> = { ...FILES, ...TEXT, ...SYSTEM };
TABLE.all = COMMANDS;
TABLE.elsewhere = ELSEWHERE;
export { ELSEWHERE };
