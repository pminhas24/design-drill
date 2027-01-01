import type { Progress } from "../shared/daily.js";

type Query = (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** `epoch` goes up with each delete, and outlives the progress, so that the person's other devices know to clear theirs. */
export type Saved = { epoch: number; progress: Progress | null };

export interface ProgressStore {
  get(person: string): Promise<Saved>;
  put(person: string, saved: Saved): Promise<void>;
}

/** Kept until the server stops. For tests and `npm run dev:fake`. */
export function memoryProgressStore(): ProgressStore {
  const rows = new Map<string, Saved>();
  return {
    get: async (person) => rows.get(person) ?? { epoch: 0, progress: null },
    put: async (person, saved) => void rows.set(person, saved),
  };
}

/**
 * One row for each person, for one server process. What was read or saved last stays in memory, so that a device that has
 * nothing new does not wake a sleeping free database. Progress is kept as text: Postgres compresses it, and it comes back
 * exactly as it went in, which is how the caller sees that nothing changed.
 */
export function postgresProgressStore(db: { query: Query }, maxCached = 200): ProgressStore {
  const memory = new Map<string, Saved>();
  const remember = (person: string, saved: Saved) => {
    memory.delete(person);
    memory.set(person, saved);
    if (memory.size > maxCached) memory.delete(memory.keys().next().value!);
  };
  let table: Promise<unknown> | null = null;
  const query: Query = async (text, values) => {
    table ??= db
      .query("create table if not exists progress (person text primary key, epoch integer not null, progress text, updated_at timestamptz not null default now())")
      .catch((e: unknown) => {
        table = null;
        throw e;
      });
    await table;
    return db.query(text, values);
  };
  return {
    async get(person) {
      const known = memory.get(person);
      if (known) return known;
      const { rows } = await query("select epoch, progress from progress where person = $1", [person]);
      const row = rows[0] as { epoch: number; progress: string | null } | undefined;
      const saved: Saved = { epoch: row?.epoch ?? 0, progress: row?.progress ? (JSON.parse(row.progress) as Progress) : null };
      remember(person, saved);
      return saved;
    },
    async put(person, saved) {
      // Saved first: if that fails, memory still says what the database says.
      await query(
        "insert into progress (person, epoch, progress) values ($1, $2, $3) on conflict (person) do update set epoch = excluded.epoch, progress = excluded.progress, updated_at = now()",
        [person, saved.epoch, saved.progress && JSON.stringify(saved.progress)],
      );
      remember(person, saved);
    },
  };
}
