import type { Course } from "../types.js";
import { basics } from "./01-basics.js";
import { passwords } from "./02-passwords.js";
import { permissions } from "./03-permissions.js";
import { cryptography } from "./04-cryptography.js";

/** Original writing, like everything in Design Drill. Facts were checked against the sources linked in each lesson. */
export const cyberSecurity: Course = {
  id: "cyber-security",
  title: "Cyber Security",
  units: [basics, passwords, permissions, cryptography],
  finals: [],
};
