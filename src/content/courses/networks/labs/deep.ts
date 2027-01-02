import type { BoardLab, BoardState } from "../../../../labs/types.js";
import { link, man, rfc } from "../sources.js";

const aws = (title: string, path: string) => link(`AWS: ${title}`, `https://docs.aws.amazon.com/vpc/latest/userguide/${path}`);
const WAYS = [{ id: "none", text: "No way out" }, { id: "nat", text: "To the NAT gateway" }, { id: "igw", text: "To the internet gateway" }];
const FROM = [{ id: "world", text: "Everywhere (0.0.0.0/0)" }, { id: "vpc", text: "The whole cloud network (10.20.0.0/16)" }, { id: "lb", text: "The load balancer's group" }, { id: "app", text: "The app's group" }];
const reaches = (rule: string, who: "world" | "lb" | "app") => rule === "world" || rule === who || (rule === "vpc" && who !== "world");

export const cloudNetwork: BoardLab = {
  kind: "board",
  id: "lab-cloud-network",
  title: "A shop in the cloud",
  unit: "secure",
  minutes: 9,
  task: [
    "Pico Print moves its shop into the cloud. Somebody has set up the network in a hurry: customers see nothing, and strangers can talk to the database.",
    "Set the routes and the security groups. The load balancer is the only thing that the world may reach. The app fetches updates from the internet. The database does not need the internet at all.",
  ],
  parts: [
    {
      kind: "text", title: "The network 10.20.0.0/16",
      blocks: ["```\nsubnet  range          holds\npublic  10.20.0.0/24   load balancer\napp     10.20.10.0/24  app :8080\ndata    10.20.20.0/24  db :5432\n```", "The load balancer has a public address. The app and the database have only private ones."],
    },
    {
      kind: "choose", title: "Default routes", note: "Inside the cloud network, all subnets reach each other anyway.",
      fields: [
        { id: "way-public", label: "Public subnet", options: WAYS, start: "none" },
        { id: "way-app", label: "App subnet", options: WAYS, start: "igw" },
        { id: "way-data", label: "Data subnet", options: WAYS, start: "igw" },
        { id: "nat", label: "The NAT gateway stands in the", options: [{ id: "public", text: "public subnet" }, { id: "app", text: "app subnet" }], start: "app" },
      ],
    },
    {
      kind: "choose", title: "Security groups: who may come in?",
      fields: [
        { id: "lb", label: "Load balancer, port 443", options: FROM, start: "vpc" },
        { id: "app", label: "App, port 8080", options: FROM, start: "world" },
        { id: "data", label: "Database, port 5432", options: FROM, start: "world" },
      ],
    },
  ],
  preview: {
    title: "Who gets through",
    run: (s) => {
      const [pub, app, data] = [s.get("way-public"), s.get("way-app"), s.get("way-data")];
      const open = pub === "igw" && s.get("lb") === "world";
      const order = reaches(s.get("app"), "lb") && reaches(s.get("data"), "app");
      const update = app === "nat" && s.get("nat") === "public" && pub === "igw";
      return [
        open ? { text: "A customer reaches the load balancer.", good: true } : { text: pub === "igw" ? "A customer is stopped by the load balancer's group." : "A customer reaches nothing: the public subnet has no route to the internet gateway.", good: false },
        order ? { text: "The load balancer asks the app, and the app saves the order in the database.", good: true } : { text: "An order gets stuck between the load balancer, the app and the database.", good: false },
        update ? { text: "The app fetches its updates.", good: true } : { text: app === "igw" ? "The app gets no updates. Without a public address, the internet gateway is of no use to it." : app === "nat" ? "The app gets no updates. The NAT gateway has no way out itself." : "The app gets no updates, as it has no way out.", good: false },
        data === "none" ? { text: "If someone takes over the database, they cannot send the data out directly.", good: true } : { text: "The database has a route to the outside that nobody needs.", good: false },
        s.get("app") === "lb" && s.get("data") === "app" ? { text: "Each door is open only to the one who needs it.", good: true } : { text: "At least one inner door is open to more than the one who needs it.", good: false },
      ];
    },
  },
  goals: [
    { text: "Customers reach the shop, and only through the load balancer", check: (s) => (s.get("way-public") !== "igw" ? "The public subnet needs a way to the internet and back." : s.get("lb") !== "world" ? "Customers come from everywhere." : s.get("app") !== "lb" ? "The app should answer only to the load balancer." : null) },
    { text: "The app fetches updates, and nobody can reach it from outside", check: (s) => (s.get("way-app") === "igw" ? "The app has no public address, so this door does not help it." : s.get("way-app") === "none" ? "The app has no way out yet." : s.get("nat") !== "public" ? "The NAT gateway needs a way out itself. Which subnet has one?" : null) },
    { text: "The database is as closed as possible", check: (s) => (s.get("data") !== "app" ? (s.get("data") === "lb" ? "The load balancer never talks to the database, but the app has to." : "More than the app can reach the database.") : s.get("way-data") !== "none" ? "The database does not need the internet." : null) },
  ],
  hints: [
    "What makes a subnet public? Look for it in its route.",
    "The app needs to go out, and nobody should come in. There is a gateway for exactly this.",
    "The NAT gateway passes packets on to the internet. So it must stand where there is a way to the internet.",
    "For the groups, ask of each door: who knocks here on a normal day? Name their group and not their address.",
  ],
  solution: [
    { set: { "way-public": "igw", lb: "world" }, say: "The public subnet gets the route to the internet gateway, and the load balancer allows port 443 from everywhere." },
    { set: { "way-app": "nat", nat: "public" }, say: "The app goes out through the NAT gateway, which stands in the public subnet." },
    { set: { app: "lb", data: "app" }, say: "The app lets in only the load balancer, and the database only the app." },
    { set: { "way-data": "none" }, say: "The database gets no way out." },
  ],
  otherWays: [{ app: "lb", data: "app", lb: "world", nat: "public", "way-app": "nat", "way-data": "none", "way-public": "igw" }],
  recap: [
    "- Public means: a route to the internet gateway. To be reachable, you also need a public address and a rule.\n- NAT gateway in the public subnet, and the private subnets point to it.\n- Groups refer to groups: world to load balancer, load balancer to app, app to database.\n- What needs no way out gets none.",
  ],
  sources: [aws("How Amazon VPC works", "how-it-works.html"), aws("NAT gateways", "vpc-nat-gateway.html"), aws("Security groups", "vpc-security-groups.html")],
};

type Step = { test: string; ok: string; fault: string | null };
/** The tests from the bottom to the top, with what each one says at the moment. */
function steps(s: BoardState): Step[] {
  const [gateway, dns, rule, listen, port] = [s.get("gateway"), s.get("dns"), s.get("rule"), s.get("listen"), s.get("port")];
  return [
    { test: "ip -br addr", ok: "`eth0` is up, with `10.1.10.55/24`", fault: null },
    { test: `ping ${gateway}`, ok: "the gateway answers", fault: gateway === "10.1.10.1" ? null : "Destination Host Unreachable" },
    { test: "ping 10.1.20.10", ok: "the server answers", fault: null },
    { test: "dig +short orders.pico.example", ok: "`10.1.20.10`", fault: dns === "10.1.10.1" ? null : dns === "1.1.1.1" ? "no answer, and the status is NXDOMAIN" : "no servers could be reached" },
    { test: "nc -vz orders.pico.example 443", ok: "succeeded", fault: rule === "web" ? "no answer, until it times out" : listen === "local" ? "Connection refused" : null },
    { test: "curl -I https://orders.pico.example", ok: "HTTP/2 200", fault: port === "8000" ? null : "HTTP/2 502" },
  ];
}
const broken = (s: BoardState) => steps(s).findIndex((x) => x.fault !== null);

export const siteWontLoad: BoardLab = {
  kind: "board",
  id: "lab-site-wont-load",
  title: "The site that won't load",
  unit: "operate",
  minutes: 10,
  task: [
    "Since the move over the weekend, a computer in the office cannot open `https://orders.pico.example`. The site runs on your own server `10.1.20.10`, in another network behind the office firewall. Several things went wrong at the same time.",
    "Below are your tests, from the bottom to the top. They run again after each change. Repair the **first** one that fails, and then look again. Do not open more than is needed.",
  ],
  parts: [
    {
      kind: "text", title: "What you know",
      blocks: ["- The office network is `10.1.10.0/24`. The router `10.1.10.1` is its gateway, and also answers DNS questions, for the names of the company too.\n- The old router `10.1.10.254` and the old DNS server `10.1.10.53` were switched off at the weekend.\n- On the server, nginx takes the requests and passes them on to the app. The log of the app says: `listening on 127.0.0.1:8000`."],
    },
    {
      kind: "choose", title: "On the computer",
      fields: [
        { id: "gateway", label: "Default gateway", start: "10.1.10.254", options: ["10.1.10.254", "10.1.10.1"].map((a) => ({ id: a, text: a })) },
        { id: "dns", label: "DNS server", start: "10.1.10.53", options: [{ id: "10.1.10.53", text: "10.1.10.53" }, { id: "1.1.1.1", text: "1.1.1.1 (public)" }, { id: "10.1.10.1", text: "10.1.10.1" }] },
      ],
    },
    {
      kind: "choose", title: "On the firewall and on the server",
      fields: [
        { id: "rule", label: "Firewall: office to server", start: "web", options: [{ id: "web", text: "TCP port 80" }, { id: "both", text: "TCP ports 80 and 443" }, { id: "https", text: "TCP port 443" }, { id: "all", text: "Everything" }] },
        { id: "listen", label: "nginx listens on port 443 of", start: "local", options: [{ id: "local", text: "127.0.0.1" }, { id: "own", text: "10.1.20.10" }, { id: "every", text: "all addresses" }] },
        { id: "port", label: "nginx passes requests on to", start: "8080", options: ["8080", "8000"].map((p) => ({ id: p, text: `127.0.0.1:${p}` })) },
      ],
    },
  ],
  preview: {
    title: "Your tests",
    run: (s) => {
      const first = broken(s);
      const rows = steps(s).map((x, i) => (first === -1 || i < first ? { text: `\`${x.test}\`: ${x.ok}`, good: true } : i === first ? { text: `\`${x.test}\`: **${x.fault}**`, good: false } : { text: `\`${x.test}\`: cannot work yet`, good: false }));
      return s.get("rule") === "all" ? [...rows, { text: "The firewall now lets the office reach every port of the server.", good: false }] : rows;
    },
  },
  goals: [
    { text: "The computer finds its way out of its network", check: (s) => (s.get("gateway") === "10.1.10.1" ? null : "The computer sends everything to a router that does not exist any more.") },
    { text: "The name is found", check: (s) => (s.get("dns") === "10.1.10.1" ? null : s.get("dns") === "1.1.1.1" ? "A public server does not know the inner names of your company." : "The computer asks a DNS server that is switched off.") },
    { text: "Port 443 can be reached, and not more than needed", check: (s) => (s.get("rule") === "web" ? "The firewall does not let HTTPS through." : s.get("rule") === "all" ? "It works, but the firewall now lets through far more than the site needs." : s.get("listen") === "local" ? "nginx hears only what comes from the server itself." : null) },
    { text: "The page is shown", check: (s) => { const at = broken(s); return at === -1 ? null : s.get("port") === "8000" ? "The app behind nginx is fine, but something before it still fails." : "nginx gets no answer from the app."; } },
  ],
  hints: [
    "Take the first test that fails. Everything below it is fine, and everything above it cannot work yet.",
    "Compare the settings of the computer with what you know about the weekend: what was switched off?",
    "A timeout and a refusal are two different things. One comes from a firewall that says nothing, and the other from a server on which nobody listens at this address.",
    "502 comes from nginx itself: it could not reach the app. On which port does the app listen, according to its log?",
  ],
  solution: [
    { set: { gateway: "10.1.10.1" }, say: "The gateway does not answer: the computer still has the old router. Enter `10.1.10.1`." },
    { set: { dns: "10.1.10.1" }, say: "The name is not found: the old DNS server is off. The router knows the names of the company, and a public server does not." },
    { set: { rule: "https" }, say: "A timeout: the firewall lets only port 80 through. Allow 443. Port 80 may stay, to send people on." },
    { set: { listen: "own" }, say: "Now it says \"refused\": the packets arrive, but nginx listens only on `127.0.0.1`. Let it listen on the address of the server, or on all." },
    { set: { port: "8000" }, say: "502: nginx asks at port 8080, and the app listens on 8000." },
  ],
  otherWays: [
    { gateway: "10.1.10.1", dns: "10.1.10.1", rule: "both", listen: "every", port: "8000" },
    { gateway: "10.1.10.1", dns: "10.1.10.1", rule: "https", listen: "every", port: "8000" },
  ],
  recap: [
    "- From the bottom to the top, and always the first fault first.\n- No answer: a route or a firewall. Refused: nobody listens there. 502: the proxy works, and the app behind it does not.\n- After each repair, test again. Behind one fault, the next one often hides.\n- \"Allow everything\" makes tests green and the network open. Undo such experiments.",
  ],
  sources: [rfc(1122, "Requirements for Internet Hosts, Communication Layers"), man("ss"), link("nginx: Reverse proxy", "https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/")],
};
