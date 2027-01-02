import { questionsFor } from "../build.js";
import type { Related, Source } from "../types.js";

export const { pick, write, command } = questionsFor("networks");

export const link = (title: string, url: string): Source => ({ title, url });

/** An internet standard, by its number. */
export const rfc = (number: number, title: string): Source => link(`RFC ${number}: ${title}`, `https://www.rfc-editor.org/rfc/rfc${number}.html`);

/** A page of MDN Web Docs, by its path after /docs/. */
export const mdn = (title: string, path: string): Source => link(`MDN: ${title}`, `https://developer.mozilla.org/en-US/docs/${path}`);

/** A page of the Linux manual, such as man("ping", 8). */
export const man = (name: string, section = 8): Source => link(`Linux manual: ${name}(${section})`, `https://man7.org/linux/man-pages/man${section}/${name}.${section}.html`);

/** A page of the manual that comes with Ubuntu 24.04. */
export const ubuntuMan = (name: string, section = 1): Source => link(`Ubuntu manual: ${name}(${section})`, `https://manpages.ubuntu.com/manpages/noble/en/man${section}/${name}.${section}.html`);

/** A lesson of another course, by its id and its exact title. */
const lessonIn = (course: string) => (lesson: string, title: string): Related => ({ course, lesson, title });
export const security = lessonIn("cyber-security");
export const design = lessonIn("system-design");
export const linux = lessonIn("linux");
