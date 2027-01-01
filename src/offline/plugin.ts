import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const template = () => readFileSync(path.join(here, "sw.js"), "utf8").replaceAll("\r\n", "\n");

export type Files = { build: string; shell: string[]; courses: Record<string, string> };

/** The service worker with the names of this build's files in it. */
export function fillIn({ build, shell, courses }: Files): string {
  const put = (text: string, mark: string, value: string) => {
    if (text.split(mark).length !== 2) throw new Error(`sw.js must have ${mark} once`);
    return text.replace(mark, () => value);
  };
  let text = put(template(), '"__BUILD__"', JSON.stringify(build));
  text = put(text, '["__SHELL__"]', JSON.stringify(shell));
  return put(text, '{ __COURSES__: "" }', JSON.stringify(courses));
}

/** Writes sw.js into the build. Its name for the build changes whenever any file of the app does. */
export function offline(): Plugin {
  let publicDir = "";
  return {
    name: "design-drill-offline",
    apply: "build",
    enforce: "post",
    configResolved: (config) => void (publicDir = config.publicDir),
    generateBundle(_, bundle) {
      // The page itself must count too. Without it here, a change to it would never reach anyone.
      if (!bundle["index.html"]) this.error("index.html is not in the build yet");
      const hash = createHash("sha256").update(template());
      const shell: string[] = [];
      const courses: Record<string, string> = {};
      for (const file of Object.values(bundle).sort((a, b) => (a.fileName < b.fileName ? -1 : 1))) {
        hash.update(file.fileName).update(file.type === "chunk" ? file.code : file.source);
        const course = file.type === "chunk" ? /\/content\/courses\/([^/]+)\/index\.ts$/.exec(file.facadeModuleId?.replaceAll("\\", "/") ?? "")?.[1] : undefined;
        if (course) courses[course] = `/${file.fileName}`;
        else if (file.fileName.startsWith("assets/")) shell.push(`/${file.fileName}`);
      }
      for (const name of (readdirSync(publicDir, { recursive: true }) as string[]).map((n) => n.replaceAll("\\", "/")).filter((n) => n.includes(".")).sort()) {
        hash.update(name).update(readFileSync(path.join(publicDir, name)));
        shell.push(`/${name}`);
      }
      this.emitFile({ type: "asset", fileName: "sw.js", source: fillIn({ build: hash.digest("hex").slice(0, 12), shell, courses }) });
    },
  };
}
