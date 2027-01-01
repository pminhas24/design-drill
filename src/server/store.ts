import { mkdirSync, readFileSync } from "node:fs";
import { rename, writeFile } from "node:fs/promises";
import path from "node:path";

/** What the server keeps for one signed-in browser. `key` is a secret and stays on the server. */
export type Session = {
  installId: string;
  key: string;
  claimed: boolean;
  handle: string | null;
  /** When publik last confirmed the key. */
  checkedAt: number;
  usage: boolean;
  /** When this browser last asked for its status, and when a usage event was last sent. */
  seenAt: number;
  eventAt: number;
  /** When publik made the install. Missing in sessions from before progress was saved to accounts. */
  createdAt?: number;
  /** publik's ID for this person in this app. It stays the same on every device, and when their handle changes. */
  person?: string;
};

/** Where sessions live. To move to a database, write another one of these and use it in publikFromEnv. */
export interface SessionStore {
  get(id: string): Promise<Session | null>;
  put(id: string, session: Session): Promise<void>;
  /** Changes a session in one step. Does nothing when it is gone, so a late answer cannot undo a sign-out. */
  update(id: string, change: (s: Session) => Session): Promise<void>;
  delete(id: string): Promise<void>;
}

type Rows = ReadonlyMap<string, Session>;

/** Keeps sessions in one JSON file. For a single server process with a disk that outlives restarts. */
export function fileStore(file: string): SessionStore {
  let rows = read(file);
  let queue: Promise<unknown> = Promise.resolve();

  // One change at a time, and memory follows the file, so the two never disagree.
  const change = (next: (rows: Rows) => Rows): Promise<void> => {
    const run = queue.then(async () => {
      const changed = next(rows);
      if (changed === rows) return;
      const temporary = `${file}.tmp`;
      await writeFile(temporary, JSON.stringify({ version: 1, sessions: Object.fromEntries(changed) }), { mode: 0o600 });
      await rename(temporary, file);
      rows = changed;
    });
    queue = run.catch(() => {});
    return run;
  };

  return {
    get: async (id) => rows.get(id) ?? null,
    put: (id, session) => change((r) => new Map(r).set(id, session)),
    update: (id, edit) =>
      change((r) => {
        const old = r.get(id);
        const next = old && edit(old);
        return !next || next === old ? r : new Map(r).set(id, next);
      }),
    delete: (id) => change((r) => (r.has(id) ? new Map([...r].filter(([key]) => key !== id)) : r)),
  };
}

function read(file: string): Rows {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return new Map();
    throw e;
  }
  try {
    const data = JSON.parse(text) as { version: number; sessions: Record<string, Session> };
    if (data.version !== 1 || typeof data.sessions !== "object") throw new Error();
    return new Map(Object.entries(data.sessions));
  } catch {
    // The parser's own message can quote the file, which holds keys.
    throw new Error(`The session file ${file} is damaged. Restore it, or move it away to sign everyone out and start again.`);
  }
}
