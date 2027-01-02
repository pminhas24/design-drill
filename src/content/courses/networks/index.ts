import type { Course } from "../types.js";
import { start } from "./01-start.js";
import { home } from "./02-home.js";
import { addresses } from "./03-addresses.js";
import { local } from "./04-local.js";

/** Original writing, like everything in Design Drill. Facts were checked against the sources linked in each lesson. */
export const networking: Course = {
  id: "networks",
  title: "Networking",
  units: [start, home, addresses, local],
  finals: [],
};
