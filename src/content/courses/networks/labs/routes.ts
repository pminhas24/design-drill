import { routeTo } from "../../../../labs/ipv4.js";
import type { BoardLab, BoardState } from "../../../../labs/types.js";
import { link, man, rfc } from "../sources.js";

const NAME: Record<string, string> = { "1": "Office", "2": "Print shop", "3": "Warehouse" };
const [PROVIDER, NONE] = ["provider", "none"];
const WEB = "203.0.113.20";

/** The tables of the three routers, as they are set now. */
function tables(s: BoardState): Record<string, { to: string; via: string }[]> {
  const row = (to: string, field: string) => (s.get(field) === NONE ? [] : [{ to, via: s.get(field) }]);
  return {
    "1": [{ to: "default", via: PROVIDER }, { to: "10.1.0.0/16", via: "here" }, ...row("10.2.0.0/16", "r1-print"), ...row("10.3.0.0/16", "r1-store")],
    "2": [{ to: "10.2.0.0/16", via: "here" }, ...row("default", "r2-default"), ...row("10.1.0.0/16", "r2-office"), ...row("10.3.0.0/16", "r2-store")],
    "3": [{ to: "10.3.0.0/16", via: "here" }, ...row("default", "r3-default")],
  };
}

type Way = { end: "there" | "internet" | "loop" | "lost"; path: string[] };
/** Follows a packet from router to router. 64 steps are the time to live. */
function follow(s: BoardState, from: string, address: string): Way {
  const all = tables(s);
  const path = [from];
  for (let ttl = 64, at = from; ttl > 0; ttl--) {
    const next = routeTo(all[at]!, address)?.via;
    if (next === undefined) return { end: "lost", path };
    if (next === "here") return { end: "there", path };
    if (next === PROVIDER) return { end: "internet", path };
    path.push((at = next));
  }
  return { end: "loop", path: path.slice(0, 4) };
}
const said = (path: string[]) => path.map((p) => `R${p}`).join(" > ");
const address = (site: string) => `10.${site}.10.5`;

/** A ping between two sites: there, and the answer back. */
function ping(s: BoardState, from: string, to: string): { text: string; good: boolean } {
  const title = `**${NAME[from]} to ${to === "web" ? "a website" : NAME[to]}:**`;
  const there = follow(s, from, to === "web" ? WEB : address(to));
  const wanted = to === "web" ? "internet" : "there";
  const wrong = (w: Way) => (w.end === "loop" ? `goes round in circles, ${said(w.path)} and so on, until its TTL is zero` : w.end === "internet" ? `leaves R1 for the provider, who drops private addresses` : `gets lost at R${w.path.at(-1)}, which has no route`);
  if (there.end !== wanted) return { text: `${title} the packet ${wrong(there)}.`, good: false };
  const back = follow(s, to === "web" ? "1" : to, address(from));
  if (back.end !== "there") return { text: `${title} the packet arrives, but the answer ${wrong(back)}.`, good: false };
  return { text: `${title} ${said(there.path)}${to === "web" ? " > internet" : ""}, and back.`, good: true };
}
const PAIRS = [["1", "2"], ["1", "3"], ["2", "3"], ["2", "web"], ["3", "web"]] as const;
const ok = (s: BoardState, from: string, to: string) => ping(s, from, to).good && (to === "web" || ping(s, to, from).good);
const R = (...ids: string[]) => ids.map((id) => ({ id, text: id === NONE ? "No route" : id === PROVIDER ? "To the provider" : `To R${id}` }));

export const routingTable: BoardLab = {
  kind: "board",
  id: "lab-routing-table",
  title: "Three sites and a wrong turn",
  unit: "routing",
  minutes: 9,
  task: [
    "Pico Print has three sites in a row. R1 in the office has the only line to the internet. R2 is in the print shop, and R3 in the new warehouse. Since the warehouse was connected, packets have been getting lost.",
    "Repair the routing tables, so that all sites reach each other and the internet. Below, you see the way of each packet, there and back.",
  ],
  parts: [
    {
      kind: "text", title: "The network",
      blocks: ["```\n internet\n    |\n   R1 ------- R2 ------- R3\n    |          |          |\n 10.1.0.0   10.2.0.0   10.3.0.0\n   /16        /16        /16\n office      print    warehouse\n```", "R1 has a default route to the provider, and each router knows its own network. That is right, and stays as it is."],
    },
    {
      kind: "choose", title: "Routes",
      fields: [
        { id: "r1-print", label: "R1: 10.2.0.0/16", options: R(NONE, "2", PROVIDER), start: "2" },
        { id: "r1-store", label: "R1: 10.3.0.0/16", options: R(NONE, "2", PROVIDER), start: NONE },
        { id: "r2-default", label: "R2: default", options: R(NONE, "1", "3"), start: "1" },
        { id: "r2-office", label: "R2: 10.1.0.0/16", options: R(NONE, "1", "3"), start: NONE },
        { id: "r2-store", label: "R2: 10.3.0.0/16", options: R(NONE, "1", "3"), start: "1" },
        { id: "r3-default", label: "R3: default", options: R(NONE, "2"), start: NONE },
      ],
    },
  ],
  preview: { title: "The way of the packets", run: (s) => PAIRS.map(([a, b]) => ping(s, a, b)) },
  goals: [
    { text: "The office and the print shop reach each other", check: (s) => (ok(s, "1", "2") ? null : "The office and the print shop do not reach each other, there and back.") },
    { text: "The warehouse is reached from both other sites", check: (s) => (ok(s, "1", "3") && ok(s, "2", "3") ? null : "At least one way to the warehouse, or back from it, is still broken.") },
    { text: "All sites reach the internet", check: (s) => (ok(s, "2", "web") && ok(s, "3", "web") ? null : "At least one site has no way to the internet and back.") },
  ],
  hints: [
    "Take one line of the list below, and go from router to router: which route fits this address there?",
    "R1 has no route of its own for the warehouse. So its default route fits. Where does that lead?",
    "R2 stands in the middle. Everything for the warehouse has to go on to R3. Where does R2 send it now?",
    "R3 has only one neighbor. One single route is enough for it.",
  ],
  solution: [
    { set: { "r1-store": "2" }, say: "R1: the warehouse is behind R2. The next hop is the neighbor, and not the destination." },
    { set: { "r2-store": "3" }, say: "R2: packets for the warehouse go on to R3, and not back to R1. Together with the first route, the wrong one would have made a loop." },
    { set: { "r3-default": "2" }, say: "R3: a default route to R2 is enough for everything that is not in the warehouse." },
    { set: { "r1-print": "2", "r2-default": "1" }, say: "The route from R1 to the print shop and the default route of R2 were right. An exact route from R2 to the office does no harm, but the default route covers it." },
  ],
  otherWays: [{ "r1-print": "2", "r1-store": "2", "r2-default": "1", "r2-office": "1", "r2-store": "3", "r3-default": "2" }],
  recap: [
    "- Each router decides by itself, and only about the next step.\n- Check both directions. The answer needs routes too.\n- If an exact route is missing, the default route takes over, and that may lead far away.\n- Two routers that point at each other make a loop. `traceroute` shows it.\n- At the end of a line, one default route is enough.",
  ],
  sources: [rfc(1812, "Requirements for IP Version 4 Routers"), man("ip-route"), link("Netplan: Network configuration", "https://netplan.readthedocs.io/en/stable/netplan-yaml/")],
};
