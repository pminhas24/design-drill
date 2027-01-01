import type { Course } from "../types.js";
import { start } from "./01-start.js";
import { files } from "./02-files.js";
import { text } from "./03-text.js";

export const linux: Course = {
  id: "linux",
  title: "Linux and the Command Line",
  units: [start, files, text],
  finals: [],
};
