import { questionsFor } from "../build.js";
import type { Source } from "../types.js";

export const { pick, write } = questionsFor("cyber-security");

/** An OWASP cheat sheet, by the name in its address. */
export const cheat = (name: string): Source => ({
  title: `OWASP Cheat Sheet: ${name.replaceAll("_", " ")}`,
  url: `https://cheatsheetseries.owasp.org/cheatsheets/${name}_Cheat_Sheet.html`,
});

/** One risk of the OWASP Top 10:2025, such as "A05", "Injection". */
export const top10 = (code: string, name: string): Source => ({
  title: `OWASP Top 10:2025, ${code} ${name}`,
  url: `https://top10.owasp.org/2025/${code}_2025-${name.replaceAll(" ", "_")}/`,
});

/** A NIST publication, by its path on csrc.nist.gov/pubs. */
export const nist = (path: string, title: string): Source => ({ title: `NIST ${title}`, url: `https://csrc.nist.gov/pubs/${path}` });

export const link = (title: string, url: string): Source => ({ title, url });
