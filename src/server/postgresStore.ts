import pg from "pg";
import type { Session, SessionStore } from "./store.js";

type Query = (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/** A Postgres address, or null. The value holds a password, so callers must not show it. */
export function databaseUrl(value: string): string | null {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) return null;
  // Neon's own address says "require", which some drivers take as "encrypt, but trust any server". Check the certificate too.
  if (url.searchParams.has("sslmode") && url.searchParams.get("sslmode") !== "disable") url.searchParams.set("sslmode", "verify-full");
  return url.href;
}

/** Connects only when a query needs it, and lets go soon after, so that Neon can go to sleep. */
export function connectDatabase(url: string): pg.Pool {
  const pool = new pg.Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 5_000, query_timeout: 5_000, idleTimeoutMillis: 10_000 });
  // Without this, losing an idle connection would stop the whole server.
  pool.on("error", (e) => console.error(`database: lost a connection (${e.name})`));
  return pool;
}

/**
 * Keeps sign-ins in Postgres, for one server process. To let a free database sleep, it is used only when someone signs in
 * or out, changes a setting, or first comes back after a restart. Everything else is answered from memory:
 * - A sign-in that is not finished is never saved. After a restart the person presses the button again.
 * - The times in a session are saved only along with a real change. After a restart publik is simply asked again,
 *   and the visit may count as a new one.
 */
export function postgresStore(db: { query: Query }, maxCached = 10_000): SessionStore {
  /** Null: known not to exist. */
  const memory = new Map<string, Session | null>();
  const remember = (id: string, session: Session | null) => {
    memory.delete(id);
    memory.set(id, session);
    if (memory.size > maxCached) memory.delete(memory.keys().next().value!);
  };

  let table: Promise<unknown> | null = null;
  const query: Query = async (text, values) => {
    table ??= db
      .query("create table if not exists publik_sessions (id text primary key, session jsonb not null)")
      .catch((e: unknown) => {
        table = null;
        throw e;
      });
    await table;
    return db.query(text, values);
  };

  // One change at a time for each session, so a late update cannot undo a sign-out.
  const queues = new Map<string, Promise<unknown>>();
  const inTurn = <T>(id: string, work: () => Promise<T>): Promise<T> => {
    const run = (queues.get(id) ?? Promise.resolve()).then(work);
    const settled = run
      .catch(() => {})
      .then(() => {
        if (queues.get(id) === settled) queues.delete(id);
      });
    queues.set(id, settled);
    return run;
  };

  const load = async (id: string): Promise<Session | null> => {
    const known = memory.get(id);
    if (known !== undefined) return known;
    const { rows } = await query("select session from publik_sessions where id = $1", [id]);
    const session = (rows[0]?.session as Session | undefined) ?? null;
    remember(id, session);
    return session;
  };

  return {
    get: async (id) => {
      const known = memory.get(id);
      return known !== undefined ? known : inTurn(id, () => load(id));
    },
    put: (id, session) =>
      inTurn(id, async () => {
        if (session.claimed) await save(id, session);
        remember(id, session);
      }),
    update: (id, change) =>
      inTurn(id, async () => {
        const old = await load(id);
        const next = old && change(old);
        if (!next || next === old) return;
        const matters = !old.claimed || next.handle !== old.handle || next.usage !== old.usage || next.person !== old.person;
        // Saved first: if that fails, memory still says what the database says.
        if (next.claimed && matters) await save(id, next);
        remember(id, next);
      }),
    delete: (id) =>
      inTurn(id, async () => {
        const known = memory.get(id);
        if (known === undefined || known?.claimed) await query("delete from publik_sessions where id = $1", [id]);
        remember(id, null);
      }),
  };

  function save(id: string, session: Session) {
    return query("insert into publik_sessions (id, session) values ($1, $2) on conflict (id) do update set session = excluded.session", [id, JSON.stringify(session)]);
  }
}
