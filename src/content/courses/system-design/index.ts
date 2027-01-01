import type { Course } from "../types.js";
import { start } from "./01-start.js";
import { requests } from "./02-requests.js";
import { data } from "./03-data.js";
import { scale } from "./04-scale.js";

/** Original writing, like everything in Design Drill. Facts were checked against the sources linked in each lesson. */
export const systemDesign: Course = {
  id: "system-design",
  title: "System Design",
  units: [start, requests, data, scale],
  finals: [],
};
