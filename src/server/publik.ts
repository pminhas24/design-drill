// Sign in with publik and usage counting, on the server. The browser never gets the app token or a publik key.
// Adapted from https://publikhq.com/sdk/publik.server.ts.md. It differs in three ways: sign-in can be optional,
// publik is contacted only after someone presses the button, and only a clear answer from publik ends a session:
// it rejected the key, or it says the person is no longer linked.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { PlanAnswer } from "../shared/ai.js";
import type { AccountStatus, SignInStart } from "../shared/account.js";
import { connectDatabase, databaseUrl, postgresStore } from "./postgresStore.js";
import { postgresProgressStore, type ProgressStore } from "./progressStore.js";
import { fileStore, type Session, type SessionStore } from "./store.js";

/** The slug of the publik listing. Sign-in stays off while this is empty. publik's scan looks for this exact line. */
export const APP_SLUG = "design-drill";
export const APP_VERSION = "0.1.0";

const RECHECK_MS = 10 * 60_000;
const COUNT_EVERY_MS = 30 * 60_000;
const LOOK_AGAIN_MS = 30_000;
/** 10,000 installs. Later sign-ins start at their own date, so they need only the first page or two. */
const MAX_PAGES = 20;
/** The answers that mean publik rejected this key. Any other 401 or 403 may come from a proxy or be about the app. */
const REJECTED = new Set(["invalid_api_key", "key_revoked", "install_revoked"]);

type Config = {
  slug: string;
  appToken: string;
  installSecret: string;
  store: SessionStore;
  /** True: the drill opens only after signing in. */
  required: boolean;
  /** False: no usage counts for anyone. */
  counting: boolean;
  /** These three are for tests and the fake publik only. */
  origin?: string;
  now?: () => number;
  timeoutMs?: number;
};

type Wallet = { claim_state: string; embed_url?: unknown; claim_url?: unknown; plan_embed_url?: unknown; top_up_url?: unknown; account?: { handle?: unknown } | null };
type WalletAnswer = { kind: "ok"; wallet: Wallet } | { kind: "rejected" } | { kind: "down" };

export type Publik = ReturnType<typeof createPublik>;

export function createPublik(config: Config) {
  const { slug, appToken, installSecret, store, required, counting } = config;
  const origin = config.origin ?? "https://publikhq.com";
  const now = config.now ?? Date.now;
  const timeout = () => AbortSignal.timeout(config.timeoutMs ?? 10_000);

  async function readWallet(key: string): Promise<WalletAnswer> {
    try {
      const res = await fetch(`${origin}/api/v1/wallet`, { headers: { authorization: `Bearer ${key}` }, signal: timeout() });
      const body = (await res.json()) as (Wallet & { error?: { type?: string; code?: string } }) | null;
      if (res.ok && typeof body?.claim_state === "string") return { kind: "ok", wallet: body };
      const rejected = REJECTED.has(body?.error?.type ?? "") || REJECTED.has(body?.error?.code ?? "");
      if ((res.status === 401 || res.status === 403) && rejected) return { kind: "rejected" };
      console.error(`publik: GET /wallet answered ${res.status}`);
    } catch (e) {
      console.error(`publik: GET /wallet failed (${nameOf(e)})`);
    }
    return { kind: "down" };
  }

  /** Reads one session, asking publik again when the last answer is old. `wallet` is there when publik was asked. */
  async function check(id: string): Promise<{ state: "signed_out" | "expired" | "unreachable" | "signed_in" | "started"; session?: Session; wallet?: Wallet }> {
    const session = await store.get(id);
    if (!session) return { state: "signed_out" };
    if (session.claimed && now() - session.checkedAt < RECHECK_MS) return { state: "signed_in", session };
    const answer = await readWallet(session.key);
    // publik documents two link states, "anonymous" and "claimed". Any other value is not a clear answer.
    const unlinked = answer.kind === "ok" && session.claimed && answer.wallet.claim_state === "anonymous";
    if (answer.kind === "rejected" || unlinked) {
      await store.delete(id);
      return { state: session.claimed ? "expired" : "signed_out" };
    }
    // Someone who signed in stays signed in while publik does not answer.
    if (answer.kind === "down") return { state: session.claimed ? "signed_in" : "unreachable", session };
    const { wallet } = answer;
    const handle = typeof wallet.account?.handle === "string" ? wallet.account.handle : null;
    const fresh = { claimed: session.claimed || wallet.claim_state === "claimed", handle, checkedAt: now() };
    await store.update(id, (s) => ({ ...s, ...fresh }));
    // Read again: the person may have signed out while publik was answering.
    const current = await store.get(id);
    if (!current) return { state: "signed_out" };
    return { state: current.claimed ? "signed_in" : "started", session: current, wallet };
  }

  /** Makes one publik install for a new browser. Null when publik cannot do it now. */
  async function mint(usage: boolean): Promise<string | null> {
    const id = newSessionId(installSecret);
    const installId = installIdFor(installSecret, slug, id);
    try {
      const res = await fetch(`${origin}/api/v1/installs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: timeout(),
        body: JSON.stringify({ app_token: appToken, app_slug: slug, app_version: APP_VERSION, os: "web", install_id: installId, disclosure_version: 1, dialects: ["chat_completions"] }),
      });
      const body = (await res.json()) as { key?: unknown; error?: { type?: unknown } } | null;
      if (res.status !== 201 || typeof body?.key !== "string" || !body.key.startsWith("pk_")) {
        console.error(`publik: POST /installs answered ${res.status} ${typeof body?.error?.type === "string" ? body.error.type : ""}`);
        return null;
      }
      await store.put(id, { installId, key: body.key, claimed: false, handle: null, checkedAt: 0, usage, seenAt: 0, eventAt: 0, createdAt: now() });
      return id;
    } catch (e) {
      console.error(`publik: POST /installs failed (${nameOf(e)})`);
      return null;
    }
  }

  let lookAgainAt = 0;
  const looking = new Map<string, Promise<string | null>>();

  /**
   * Finds publik's ID for the person behind an install, in the list of this app's installs. publik offers no way to ask for
   * one install, and never sends its ID, only a hash of it. The answer is kept with the session, so this runs once for each.
   */
  async function lookUp(session: Session): Promise<string | null> {
    if (now() < lookAgainAt) return null;
    const ref = createHash("sha256").update(`publik-install:${session.installId}`).digest("hex");
    const query = new URLSearchParams({ limit: "500" });
    // An hour's room, in case publik's clock and this one disagree.
    if (session.createdAt) query.set("since", new Date(session.createdAt - 60 * 60_000).toISOString());
    try {
      for (let page = 0; page < MAX_PAGES; page++) {
        const res = await fetch(`${origin}/api/v1/apps/${slug}/installs?${query}`, { headers: { authorization: `Bearer ${appToken}` }, signal: timeout() });
        if (!res.ok) throw new Error(`answered ${res.status}`);
        const body = (await res.json()) as { data?: { install_ref?: unknown; user?: unknown }[]; has_more?: unknown; next_cursor?: unknown };
        const row = body.data?.find((r) => r.install_ref === ref);
        if (row) return typeof row.user === "string" && /^u_[0-9a-f]{32}$/.test(row.user) ? row.user : null;
        if (body.has_more !== true || typeof body.next_cursor !== "string") break;
        query.set("cursor", body.next_cursor);
      }
      console.error("publik: GET /installs does not list this install");
    } catch (e) {
      console.error(`publik: GET /installs failed (${e instanceof Error && e.message.startsWith("answered") ? e.message : nameOf(e)})`);
    }
    // publik allows this app 60 requests a minute in all.
    lookAgainAt = now() + LOOK_AGAIN_MS;
    return null;
  }

  /** An address on publik whose path starts with one of `paths`, else null. */
  function publikPage(url: unknown, paths: string[]): string | null {
    if (typeof url !== "string" || !URL.canParse(url)) return null;
    const u = new URL(url);
    return u.origin === new URL(origin).origin && paths.some((p) => u.pathname.startsWith(p)) ? u.href : null;
  }

  /** Counts this visit. Only for signed-in people who have counting on. Never throws. */
  async function count(id: string): Promise<void> {
    if (!counting) return;
    try {
      let event: "app_opened" | "active_session" | null = null;
      let counted: Session | null = null;
      await store.update(id, (s) => {
        if (!s.claimed || !s.usage) return s;
        const time = now();
        if (time - s.seenAt > COUNT_EVERY_MS) event = "app_opened";
        else if (time - s.eventAt >= COUNT_EVERY_MS) event = "active_session";
        counted = { ...s, seenAt: time, eventAt: event ? time : s.eventAt };
        return counted;
      });
      const session = counted as Session | null;
      if (!event || !session) return;
      await fetch(`${origin}/api/v1/telemetry`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session.key}` },
        signal: AbortSignal.timeout(5_000),
        body: JSON.stringify({ v: 1, app: slug, install_id: session.installId, event, app_version: APP_VERSION, os: "web" }),
      });
    } catch (e) {
      console.error(`publik: usage count failed (${nameOf(e)})`);
    }
  }

  return {
    required,
    origin,

    /** The publik key of a signed-in person, for calls from this server only. Null for everyone else. */
    async keyOf(id: string): Promise<string | null> {
      const { state, session } = await check(id);
      return state === "signed_in" && session ? session.key : null;
    },

    /** Where this person can get a plan. The address holds a ticket for 30 minutes, so it is read when they ask and never kept. */
    async plan(id: string): Promise<PlanAnswer> {
      const session = await store.get(id);
      const answer = session && (await readWallet(session.key));
      const wallet = answer?.kind === "ok" ? answer.wallet : null;
      return {
        insideUrl: publikPage(wallet?.plan_embed_url, ["/embed/plan/"]) ?? publikPage(wallet?.embed_url, ["/embed/claim/"]),
        url: publikPage(wallet?.top_up_url, ["/"]),
        scriptUrl: `${origin}/embed.js`,
      };
    },

    /** Whether this server made the session ID in a cookie. Others are turned away before the store is asked. */
    isOurs: (id: string) => isSessionId(installSecret, id),

    /** `gone`: the session does not exist any more, so the cookie is of no use. */
    async status(id: string | null): Promise<{ status: Omit<Extract<AccountStatus, { enabled: true }>, "sync">; gone: boolean }> {
      const { state, session } = id ? await check(id) : { state: "signed_out" as const, session: undefined };
      if (id && state === "signed_in") void count(id);
      return {
        status: {
          enabled: true,
          required,
          state: state === "started" ? "signed_out" : state,
          handle: session?.handle ?? null,
          usage: counting ? (session?.usage ?? true) : null,
        },
        gone: id !== null && !session,
      };
    },

    /** Whose progress a session may read and change. "unknown": signed in, but publik has not said who it is. */
    async person(id: string): Promise<{ person: string } | "signed_out" | "unknown"> {
      const { state, session } = await check(id);
      if (state !== "signed_in" || !session) return "signed_out";
      if (session.person) return { person: session.person };
      let search = looking.get(id);
      if (!search) {
        search = lookUp(session).finally(() => looking.delete(id));
        looking.set(id, search);
      }
      const person = await search;
      if (!person) return "unknown";
      await store.update(id, (s) => (s.person === person ? s : { ...s, person }));
      return { person };
    },

    /** Starts a sign-in, or carries on with the one this browser started before. `id` is what the cookie should hold. */
    async signIn(oldId: string | null, usage: boolean): Promise<{ id: string | null; start: SignInStart }> {
      let id = oldId;
      let found = id ? await check(id) : null;
      if (!id || !found || found.state === "signed_out" || found.state === "expired") {
        id = await mint(usage);
        if (!id) return { id: null, start: { state: "unreachable" } };
        found = await check(id);
      } else {
        await store.update(id, (s) => ({ ...s, usage }));
      }
      if (found.state === "signed_in") return { id, start: { state: "signed_in" } };
      const embedUrl = publikPage(found.wallet?.embed_url, ["/embed/claim/"]);
      const claimUrl = publikPage(found.wallet?.claim_url, ["/"]);
      if (!embedUrl || !claimUrl) return { id, start: { state: "unreachable" } };
      return { id, start: { state: "sign_in", embedUrl, claimUrl, scriptUrl: `${origin}/embed.js` } };
    },

    /** Forgets the key. publik documents no way to sign out there, so it may still show the link. */
    signOut: (id: string) => store.delete(id),

    setUsage: (id: string, usage: boolean) => store.update(id, (s) => ({ ...s, usage })),
  };
}

/** 128 random bits, then a signature, so that a made-up ID is recognised without looking it up. */
function newSessionId(secret: string): string {
  const random = randomBytes(16).toString("base64url");
  return random + signatureOf(secret, random);
}

function isSessionId(secret: string, id: string): boolean {
  const given = Buffer.from(id.slice(22));
  const right = Buffer.from(signatureOf(secret, id.slice(0, 22)));
  return given.length === right.length && timingSafeEqual(given, right);
}

const signatureOf = (secret: string, random: string) => createHmac("sha256", secret).update(`session\n${random}`).digest("base64url").slice(0, 21);

/** A version 4 UUID that nobody can guess without the secret, made the way publik's module makes it. */
function installIdFor(secret: string, slug: string, id: string): string {
  const h = createHmac("sha256", secret).update(`${slug}\n${id}\n0`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${"89ab"[parseInt(h[16]!, 16) & 3]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** The kind of failure only: a message could hold an address or a key. */
const nameOf = (e: unknown) => (e instanceof Error ? e.name : "unknown error");

const isOff = (value = "") => ["0", "false", "off"].includes(value.trim().toLowerCase());

/** Reads the settings. Null means sign-in is not set up, and the button stays hidden. */
export function publikFromEnv(env: Record<string, string | undefined>, slug: string = APP_SLUG): Publik | null {
  return servicesFromEnv(env, slug).publik;
}

/** The same, with the place for progress. It needs the database, so without one progress stays in each browser. */
export function servicesFromEnv(env: Record<string, string | undefined>, slug: string = APP_SLUG): { publik: Publik | null; progress: ProgressStore | null } {
  const mode = env.PUBLIK_SIGN_IN?.trim() || "optional";
  if (mode !== "optional" && mode !== "required") throw new Error('PUBLIK_SIGN_IN must be "optional" or "required".');
  const appToken = env.PUBLIK_APP_TOKEN?.trim() ?? "";
  const installSecret = env.PUBLIK_INSTALL_SECRET?.trim() ?? "";
  const database = env.DATABASE_URL?.trim() ?? "";
  const address = databaseUrl(database);
  const missing = [
    !slug && "APP_SLUG in src/server/publik.ts",
    !appToken.startsWith("pat_") && "PUBLIK_APP_TOKEN (starts with pat_)",
    installSecret.length < 32 && "PUBLIK_INSTALL_SECRET (32 or more characters)",
    database && !address && "a DATABASE_URL that starts with postgresql://",
  ].filter(Boolean);
  if (missing.length > 0) {
    const message = `Sign in with publik is not set up. Missing: ${missing.join(", ")}.`;
    if (mode === "required") throw new Error(message);
    console.log(message);
    return { publik: null, progress: null };
  }
  const doNotTrack = env.DO_NOT_TRACK?.trim() ?? "";
  const db = address ? connectDatabase(address) : null;
  const publik = createPublik({
    slug,
    appToken,
    installSecret,
    store: db ? postgresStore(db) : fileStore(env.PUBLIK_STORE_FILE?.trim() || "data/publik-sessions.json"),
    required: mode === "required",
    counting: !isOff(env.PUBLIK_TELEMETRY) && (doNotTrack === "" || doNotTrack === "0" || doNotTrack.toLowerCase() === "false"),
  });
  return { publik, progress: db && postgresProgressStore(db) };
}
