import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { connect, createServer, type AddressInfo, type Server, type Socket } from "node:net";

/** A real Postgres engine in memory, reached over TCP like Neon. It can go down and come back with its data. */
export async function startTestDatabase() {
  const db = await PGlite.create();
  const engine = new PGLiteSocketServer({ db, port: await freePort(), host: "127.0.0.1", maxConnections: 20 });
  await engine.start();
  const enginePort = Number(engine.getServerConn().split(":").at(-1));

  // The app talks to this relay. Going down cuts its connections and refuses new ones.
  const sockets = new Set<Socket>();
  let relay: Server | null = null;
  const port = await freePort();
  const up = async () => {
    if (relay) return;
    relay = createServer((app) => {
      const inner = connect(enginePort, "127.0.0.1");
      for (const [from, to] of [[app, inner], [inner, app]] as const) {
        sockets.add(from);
        from.on("error", () => {});
        from.on("close", () => (sockets.delete(from), to.destroy()));
        from.pipe(to);
      }
    });
    await new Promise<void>((done) => relay!.listen(port, "127.0.0.1", done));
  };
  const down = async () => {
    const old = relay;
    relay = null;
    if (!old) return;
    const closed = new Promise((done) => old.close(done));
    sockets.forEach((s) => s.destroy());
    await closed;
  };
  await up();
  return {
    url: `postgres://postgres:secret-password@127.0.0.1:${port}/postgres`,
    up,
    down,
    rows: async () => (await db.query<{ id: string; session: Record<string, unknown> }>("select id, session from publik_sessions")).rows,
    progress: async () => (await db.query<{ person: string; epoch: number; progress: string | null }>("select person, epoch, progress from progress")).rows,
    clear: () => db.exec("drop table if exists publik_sessions; drop table if exists progress"),
  };
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => resolve(port));
    });
  });
