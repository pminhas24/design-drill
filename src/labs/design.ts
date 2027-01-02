import type { Block } from "../content/courses/types.js";
import type { DesignLab, DesignState } from "./types.js";

/**
 * A small model of a website under load. It is made to show what matters first, and not to predict a real system. All its rules
 * are in this file, and RULES tells them to the person. Change both together.
 */

export type Kind = "cdn" | "lb" | "storage" | "server" | "queue" | "cache" | "db" | "worker" | "replica";
export type End = Kind | "users";
type Info = {
  name: string;
  /** For several of them. */
  many?: string;
  says: string;
  /** How much one of them does in a second. Missing for services that the provider runs on many machines. */
  can?: number;
  cost: number;
  max: number;
  /** Column and row in the drawing. They are chosen so that no connection runs behind another part. */
  at: [number, number];
};

export const PARTS: Record<Kind, Info> = {
  cdn: { name: "CDN", says: "Keeps copies of files close to the visitors.", cost: 2, max: 1, at: [1, 2] },
  lb: { name: "Load balancer", says: "Spreads requests over the web servers, and skips one that is down.", cost: 1, max: 1, at: [3, 2] },
  storage: { name: "File storage", says: "Keeps files such as pictures, and hands them out.", cost: 1, max: 1, at: [1, 3] },
  server: { name: "Web server", many: "Web servers", says: "Builds the pages and takes orders.", can: 1000, cost: 2, max: 16, at: [2, 3] },
  queue: { name: "Queue", says: "Keeps slow jobs until a worker has time.", cost: 1, max: 1, at: [3, 3] },
  cache: { name: "Cache", many: "Caches", says: "Remembers answers of the database in memory.", can: 50_000, cost: 2, max: 2, at: [1, 4] },
  db: { name: "Database", says: "Keeps all data. Every change goes here.", can: 2000, cost: 4, max: 1, at: [2, 4] },
  worker: { name: "Worker", many: "Workers", says: "Does slow jobs from the queue, one after the other.", can: 50, cost: 1, max: 12, at: [3, 4] },
  replica: { name: "Database copy", many: "Database copies", says: "Follows the database, and answers reads.", can: 2000, cost: 4, max: 4, at: [3, 5] },
};
export const KINDS = Object.keys(PARTS) as Kind[];
/** What can break in the model. The others are services that the provider runs on many machines. */
export const BREAKABLE: Kind[] = ["server", "cache", "db", "replica", "worker"];

export type Link = `${End}>${Kind}`;
const LINKS: Link[] = [
  "users>cdn", "users>lb", "users>server", "users>storage", "cdn>lb", "cdn>server", "cdn>storage", "lb>server",
  "server>cache", "server>db", "server>replica", "server>queue", "db>replica", "queue>worker",
];
/** The connection between two parts, whichever of them is named first. */
export const linkOf = (a: End, b: End): Link | undefined => LINKS.find((l) => l === `${a}>${b}` || l === `${b}>${a}`);
export const endsOf = (l: Link) => l.split(">") as [End, Kind];

const HIT = 0.9;
const CDN_HIT = 0.95;
/** A slow job is as much work for a web server as this many requests, and the visitor waits for it this long. */
const JOB_WORK = 20;
const JOB_MS = 800;

export const RULES: Block[] = [
  "This is a simple model. Real systems differ, but the same things matter.",
  "- One **web server** answers 1,000 requests a second. The **database** and each **copy** of it do 2,000 reads or changes a second. A **cache** does 50,000. A **worker** does 50 slow jobs a second. The other parts always keep up.\n- A part that gets more than it can do answers what it can. The rest fails.\n- The busier a part is, the longer each request waits in it: at half load twice as long as alone, at 90% ten times.",
  "- Without a **load balancer**, visitors are sent to all web servers in turn, also to one that is down.\n- A **cache** answers 9 of 10 reads. The rest, and all changes, go to the database. Several caches hold the same.\n- A **copy** must be connected to the database, which sends it every change, and to the web servers, which read from it. Reads are spread evenly. If the database fails, a copy takes its place.\n- A **CDN** answers 19 of 20 files. It gets the others from the file storage, or from the web servers. It passes on everything else.",
  "- A **slow job**, such as sending a ticket, is as much work as 20 requests. Without a queue, the web server does it while the visitor waits, 0.8 seconds longer. With a queue, a worker does it later.\n- CDN, load balancer, queue and file storage are services that run on many machines, so they do not fail here. Of the others, one at a time can.\n- Each part costs coins a month: database and each copy 4, web server, cache and CDN 2, the others 1.",
];

export type Design = { parts: Partial<Record<Kind, number>>; links: Link[] };
const FIRST = "design";

/** A design in short: "server*3 db users>server server>db". A part without a number is there once. */
export function plan(text: string): Design {
  const out: Design = { parts: {}, links: [] };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (word.includes(">")) {
      const link = LINKS.find((l) => l === word);
      if (link && !out.links.includes(link)) out.links.push(link);
      continue;
    }
    const [kind, count = "1"] = word.split("*") as [Kind, string?];
    if (Object.hasOwn(PARTS, kind) && /^\d+$/.test(count) && Number(count) > 0) out.parts[kind] = Math.min(Number(count), PARTS[kind].max);
  }
  out.links = out.links.filter((l) => endsOf(l).every((e) => e === "users" || out.parts[e]));
  return out;
}
export const planText = ({ parts, links }: Design): string => [...KINDS.filter((k) => parts[k]).map((k) => (parts[k] === 1 ? k : `${k}*${parts[k]}`)), ...links].join(" ");

/** The saved work is the whole design as one text. Without any, it is the one the lab starts with. */
export const designOf = (lab: DesignLab, work: readonly string[]): Design => plan(work[0]?.startsWith(`${FIRST} `) || work[0] === FIRST ? work[0].slice(FIRST.length) : lab.start);
export const designWork = (d: Design): string[] => [`${FIRST} ${planText(d)}`.trim()];

export const costOf = ({ parts }: Design) => KINDS.reduce((sum, k) => sum + (parts[k] ?? 0) * PARTS[k].cost, 0);

/** Requests a second. `jobs`: each change also causes a slow job. */
export type Traffic = { reads: number; writes: number; files: number; jobs: boolean };
export type Outcome = {
  /** The share that was answered, from 0 to 1, of all requests and of each kind. */
  ok: number;
  reads: number;
  writes: number;
  files: number;
  /** How long a page, a change and a file take, in milliseconds. */
  pageMs: number;
  writeMs: number;
  fileMs: number;
  /** Slow jobs a second that came up, and that the workers can do. */
  jobs: { asked: number; can: number };
  /** How busy each part is. 1 is all it can do. */
  busy: Partial<Record<Kind, number>>;
  /** What each of these parts gets in a second. */
  gets: Partial<Record<Kind, number>>;
};

/** How long something takes in a part that is this busy. */
const wait = (ms: number, busy: number) => ms / (1 - Math.min(busy, 0.95));

export function simulate(design: Design, traffic: Traffic, times = 1, failed: Kind | null = null): Outcome {
  const has = (l: Link) => design.links.includes(l);
  const all = (k: Kind) => design.parts[k] ?? 0;
  const up = (k: Kind) => Math.max(0, all(k) - (failed === k ? 1 : 0));
  const reads = traffic.reads * times;
  const writes = traffic.writes * times;
  const files = traffic.files * times;
  const gets: Outcome["gets"] = {};
  const busy: Outcome["busy"] = {};
  /** Adds work that a kind of part shares evenly. Returns the share that gets done. */
  const load = (k: Kind, amount: number, machines = up(k)) => {
    gets[k] = (gets[k] ?? 0) + amount;
    const can = PARTS[k].can;
    if (can === undefined) return 1;
    busy[k] = machines === 0 ? 0 : gets[k]! / (machines * can);
    return machines === 0 ? 0 : Math.min(1, 1 / Math.max(busy[k]!, 1));
  };

  // ---------- the way to the web servers ----------
  /** The share of requests that reach a running web server from here. */
  const arrive = (from: "users" | "cdn"): { share: number; lb: boolean } | null => {
    if (all("lb") && has(`${from}>lb`)) return { share: has("lb>server") && up("server") > 0 ? 1 : 0, lb: true };
    if (all("server") && has(`${from}>server`)) return { share: up("server") / all("server"), lb: false };
    return null;
  };
  const cdn = has("users>cdn");
  const direct = arrive("users");
  const pages = direct ?? (cdn ? arrive("cdn") : null);
  const pageWay = pages ? 40 + (pages.lb ? 1 : 0) + (direct ? 0 : 5) : 40;

  // ---------- files ----------
  const missed = files * (1 - CDN_HIT);
  let filesAtServers = 0;
  let filesHere = 0; // the share answered before the web servers
  let fileWay: ReturnType<typeof arrive> = null;
  if (cdn) {
    load("cdn", files);
    filesHere = CDN_HIT;
    if (has("cdn>storage")) {
      load("storage", missed);
      filesHere = 1;
    } else {
      fileWay = arrive("cdn");
      filesAtServers = fileWay ? missed * fileWay.share : 0;
    }
  } else if (has("users>storage")) {
    load("storage", files);
    filesHere = 1;
  } else {
    fileWay = direct;
    filesAtServers = fileWay ? files * fileWay.share : 0;
  }

  // ---------- web servers ----------
  const come = pages?.share ?? 0;
  const queued = has("server>queue");
  const jobsAsked = traffic.jobs ? writes * come : 0;
  if (pages?.lb || fileWay?.lb) load("lb", (pages?.lb ? reads + writes : 0) + (fileWay?.lb ? filesAtServers : 0));
  if (cdn && !direct) load("cdn", reads + writes);
  const work = (reads + writes) * come + filesAtServers + (queued ? 0 : jobsAsked * JOB_WORK);
  const served = all("server") ? load("server", work) : 0;
  const atServer = wait(20, busy.server ?? 0);

  // ---------- data ----------
  const askReads = reads * come * served;
  const askWrites = writes * come * served;
  const cached = has("server>cache") && up("cache") > 0;
  const hit = cached ? HIT * load("cache", askReads) : 0;
  const copies = has("server>replica") && has("db>replica") ? up("replica") : 0;
  const main = has("server>db") && up("db") > 0;
  const stores = copies + (main ? 1 : 0);
  // A copy takes over only from a database that has failed, not from one that nobody connected.
  const canWrite = main || (failed === "db" && copies > 0);
  const toStores = askReads * (1 - hit);
  const dbShare = main ? load("db", toStores / stores + askWrites) : 0;
  const copyShare = copies > 0 ? load("replica", copies * (toStores / stores + (canWrite ? askWrites : 0)), copies) : 0;
  const readShare = stores === 0 ? 0 : (dbShare + copyShare * copies) / stores;
  const readOk = come * served * (hit + (1 - hit) * readShare);
  const writeOk = come * served * (main ? dbShare : canWrite ? copyShare : 0);
  const atStore = wait(10, main ? Math.max(busy.db ?? 0, copies > 0 ? (busy.replica ?? 0) : 0) : (busy.replica ?? 0));

  // ---------- slow jobs ----------
  const workers = queued && has("queue>worker") ? up("worker") : 0;
  if (queued) load("queue", jobsAsked);
  const jobsCan = queued ? workers * PARTS.worker.can! : jobsAsked * served;
  if (queued && all("worker") > 0) load("worker", jobsAsked, workers);

  const fileOk = filesHere + (files === 0 ? 0 : (filesAtServers / files) * served);
  const asked = reads + writes + files;
  return {
    ok: asked === 0 ? 1 : (reads * readOk + writes * writeOk + files * fileOk) / asked,
    reads: readOk,
    writes: writeOk,
    files: files === 0 ? 1 : fileOk,
    pageMs: pageWay + atServer + (cached ? 1 : 0) + (1 - hit) * atStore,
    writeMs: pageWay + atServer + atStore + (traffic.jobs && !queued ? JOB_MS : 0),
    fileMs: cdn ? 10 + (1 - CDN_HIT) * (has("cdn>storage") ? 60 : atServer) : has("users>storage") ? 100 : 40 + atServer,
    jobs: { asked: jobsAsked, can: jobsCan },
    busy,
    gets,
  };
}

/** How long the queue needs to empty after an hour at `peak` times the traffic, in minutes. */
export function catchUp(design: Design, traffic: Traffic, peak: number): number {
  const high = simulate(design, traffic, peak).jobs;
  const low = simulate(design, traffic, 1).jobs;
  const left = Math.max(0, high.asked - high.can) * 60;
  return left === 0 ? 0 : low.can <= low.asked ? Infinity : left / (low.can - low.asked);
}

export const designState = (lab: DesignLab, design: Design): DesignState => ({
  design,
  cost: costOf(design),
  peak: (failed = null) => simulate(design, lab.traffic, lab.peak, failed),
  normal: (failed = null) => simulate(design, lab.traffic, 1, failed),
  breakable: BREAKABLE.filter((k) => design.parts[k]),
  catchUp: () => catchUp(design, lab.traffic, lab.peak),
});

/** "99.9%", never rounded up to 100% when something failed. */
export const percent = (share: number) => (share >= 1 - 1e-9 ? "100%" : `${Math.min(99.9, Math.floor(share * 1000) / 10)}%`);
/** One of them fails: "One web server", "The database". */
export const oneOf = (k: Kind, count: number) => (count > 1 ? `One of ${count} ${PARTS[k].many!.toLowerCase()}` : `The ${k === "cdn" ? "CDN" : PARTS[k].name.toLowerCase()}`);
