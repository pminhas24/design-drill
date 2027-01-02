import type { BoardLab, BoardState } from "../../../../labs/types.js";
import { link, rfc } from "../sources.js";

/** The size of the headers of IPv4 and TCP together. */
const HEADERS = 40;
const TUNNEL = 1420;

export const packetCapture: BoardLab = {
  kind: "board",
  id: "lab-packet-capture",
  title: "The order that never arrives",
  unit: "transport",
  minutes: 8,
  task: [
    "Since Monday, the second shop of Pico Print has been connected to the office by a VPN. Small orders arrive. Orders with a picture hang, and after a few minutes there is an error.",
    "A colleague recorded the packets at the computer in the shop. Find the lines that show the problem, and choose the cause and a cure.",
  ],
  parts: [
    {
      kind: "text", title: "How to read it",
      blocks: ["`shop` is the computer, `office` the server. `[S]` is SYN, a dot is an ACK, `[P.]` is data. `seq` says which bytes are in the packet, and `length` how many. The tunnel carries packets of up to 1,420 bytes, including the headers of IP and TCP with 20 bytes each."],
    },
    {
      kind: "lines", id: "log", title: "The capture", note: "Mark every line in which the computer sends something **again**.", mono: true,
      lines: [
        { id: "a", text: "0.000 shop > office [S] mss 1460" },
        { id: "b", text: "0.031 office > shop [S.] mss 1460" },
        { id: "c", text: "0.031 shop > office [.] ack 1" },
        { id: "d", text: "0.032 shop > office [P.] seq 1:301, length 300" },
        { id: "e", text: "0.064 office > shop [.] ack 301" },
        { id: "f", text: "0.065 shop > office [.] seq 301:1761, length 1460" },
        { id: "g", text: "0.330 shop > office [.] seq 301:1761, length 1460" },
        { id: "h", text: "0.860 shop > office [.] seq 301:1761, length 1460" },
        { id: "i", text: "1.920 shop > office [.] seq 301:1761, length 1460" },
        { id: "j", text: "3.100 office > shop [.] ack 301, keepalive" },
        { id: "k", text: "4.040 shop > office [.] seq 301:1761, length 1460" },
      ],
    },
    {
      kind: "choose", title: "What is it, and what do you do?",
      fields: [
        {
          id: "cause", label: "The cause", long: true, start: "none",
          options: [
            { id: "none", text: "Not decided yet" },
            { id: "closed", text: "No program listens on the server's port" },
            { id: "lossy", text: "The line loses a packet now and then, at random" },
            { id: "mtu", text: "Packets that are too large for the tunnel vanish, and nobody tells the sender" },
            { id: "slow", text: "The server needs too long to work on the order" },
          ],
        },
        {
          id: "mss", label: "The largest `mss` that fits through the tunnel", start: "1460",
          options: ["1460", "1420", "1380", "1340"].map((m) => ({ id: m, text: `${Number(m).toLocaleString("en-US")} bytes` })),
        },
        {
          id: "cure", label: "The lasting cure", long: true, start: "none",
          options: [
            { id: "none", text: "Not decided yet" },
            { id: "retry", text: "Let the computer repeat each packet more often" },
            { id: "icmp", text: "Let the ICMP message \"fragmentation needed\" through the firewall" },
            { id: "clamp", text: "Let the router lower the MSS in each handshake to what fits" },
            { id: "off", text: "Switch the firewall off between the shop and the office" },
          ],
        },
      ],
    },
  ],
  goals: [
    { text: "All repeated packets are marked, and nothing else", check: (s) => { const m = s.marked("log").sort().join(""); return m === "ghik" ? null : m.includes("f") ? "The first packet of its kind is not a repetition yet." : /[abcdej]/.test(m) ? "At least one marked line is not a repetition by the computer." : "There are more lines with the same bytes as an earlier one."; } },
    { text: "The cause fits the capture", check: (s) => (({ mtu: null, none: "Choose what explains all of the lines.", closed: "The handshake is complete, so a program does listen.", lossy: "A small packet got through, and the same large one failed five times. That is not chance.", slow: "The server has not even received the order: it still confirms only byte 301." }) as Record<string, string | null>)[s.get("cause")]! },
    { text: "The size is calculated correctly", check: (s) => (Number(s.get("mss")) === TUNNEL - HEADERS ? null : Number(s.get("mss")) > TUNNEL - HEADERS ? "Together with the headers, this is still too large for the tunnel." : "This would work, but there is room for more.") },
    { text: "The cure lasts, and opens nothing that should be closed", check: (s) => (["icmp", "clamp"].includes(s.get("cure")) ? null : s.get("cure") === "off" ? "There is a way that leaves the protection in place." : s.get("cure") === "retry" ? "The same packet will not fit the sixth time either." : "Choose what helps for good.") },
  ],
  hints: [
    "Look at `seq`. Which lines carry the same bytes as an earlier line?",
    "Compare what gets through with what does not. What is the difference between line 4 and line 6?",
    "The MSS counts only the data. Take away the headers of IP and TCP from what the tunnel can carry.",
    "1,420 - 20 - 20. And the sender must either hear that its packets are too big, or never make them too big in the first place.",
  ],
  solution: [
    { set: { "log/g": "1", "log/h": "1", "log/i": "1", "log/k": "1" }, say: "The bytes 301 to 1761 are sent five times. The first time is normal, and the four others are repetitions, each after about twice the wait." },
    { set: { cause: "mtu" }, say: "300 bytes get through, and 1,460 never do. With headers, that makes 1,500 bytes, and the tunnel carries 1,420. No message comes back." },
    { set: { mss: "1380" }, say: "1,420 - 20 - 20 = 1,380 bytes of data." },
    { set: { cure: "clamp" }, say: "Let the router lower the MSS in the handshake. Letting the ICMP message through is right as well, and doing both is best." },
  ],
  otherWays: [{ "log/g": "1", "log/h": "1", "log/i": "1", "log/k": "1", cause: "mtu", mss: "1380", cure: "icmp" }],
  recap: [
    "- Small works and large hangs: think of the size of the packets.\n- In a capture, the same `seq` again means: nobody confirmed it.\n- If the waits double each time, TCP is repeating.\n- MSS = MTU - 40, with IPv4 and without extras.\n- Let ICMP through, and set the MSS at the entrance of tunnels.",
  ],
  sources: [rfc(2923, "TCP Problems with Path MTU Discovery"), rfc(6298, "Computing TCP's Retransmission Timer"), rfc(4459, "MTU and Fragmentation Issues with In-the-Network Tunneling")],
};

export const dnsMove: BoardLab = {
  kind: "board",
  id: "lab-dns-move",
  title: "Move a website without a gap",
  unit: "services",
  minutes: 7,
  task: [
    "On Saturday, the website `pico.example` moves to a new server. The mail stays where it is. Nobody should see an error, and the change should reach everyone within minutes.",
    "Choose which records change, and put the steps in order. Several orders are good.",
  ],
  parts: [
    { kind: "text", title: "The zone today", blocks: ["```\npico  86400  A     192.0.2.10\npico  86400  AAAA  2001:db8:a::10\npico  86400  MX    10 mail\nmail  86400  A     192.0.2.25\n\nnew server:  203.0.113.20\n             2001:db8:b::20\n```", "Here, `pico` stands for `pico.example`, and `mail` for `mail.pico.example`. The second column is the TTL in seconds."] },
    {
      kind: "choose", title: "What changes?",
      fields: [{
        id: "records", label: "Records that get new addresses", long: true, start: "a",
        options: [
          { id: "a", text: "Only the A record of `pico.example`" },
          { id: "both", text: "The A and the AAAA record of `pico.example`" },
          { id: "mail", text: "The A and the AAAA record of `pico.example`, and the A record of `mail`" },
        ],
      }],
    },
    {
      kind: "order", id: "steps", title: "The steps",
      items: [
        { id: "change", text: "Enter the new addresses" },
        { id: "off", text: "Switch off the old server" },
        { id: "lower", text: "Lower the TTL to 300 seconds" },
        { id: "quiet", text: "Wait until nobody visits the old server any more" },
        { id: "test", text: "Test the new server by its address, before anyone else sees it" },
        { id: "wait", text: "Wait for a day, until the old TTL has run out everywhere" },
        { id: "raise", text: "Raise the TTL again" },
      ],
    },
  ],
  preview: {
    title: "What visitors will notice",
    run: (s) => {
      const first = (a: string, b: string) => s.before("steps", a, b);
      const quick = first("lower", "wait") && first("wait", "change") && first("change", "raise");
      const records = s.get("records");
      return [
        quick ? { text: "After the change, everyone is on the new server within about 5 minutes.", good: true } : first("raise", "change") && first("lower", "raise") ? { text: "The TTL is high again before the change, so some visitors stay on the old server for up to a day.", good: false } : { text: "Some visitors stay on the old server for up to a day.", good: false },
        first("test", "change") ? { text: "The first visitor finds a server that works.", good: true } : { text: "The first visitors find out for you whether the new server works.", good: false },
        first("change", "quiet") && first("quiet", "off") ? { text: "Whoever still has the old address gets an answer until the end.", good: true } : { text: "Visitors with the old address run into a server that is switched off.", good: false },
        records === "a" ? { text: "Visitors with IPv6 still go to the old server, and then to none at all.", good: false } : { text: "Visitors with IPv4 and with IPv6 get to the new server.", good: true },
        records === "mail" ? { text: "Mail goes to the new server, where no mail program is running.", good: false } : { text: "Mail arrives as before.", good: true },
      ];
    },
  },
  goals: [
    { text: "The right records change, and only those", check: (s) => (s.get("records") === "both" ? null : s.get("records") === "a" ? "The website has one more address, and it would still point to the old server." : "The mail does not move.") },
    { text: "The change reaches everyone within minutes", check: (s) => (!s.before("steps", "lower", "wait") ? "Waiting helps only once the TTL is low." : !s.before("steps", "wait", "change") ? "Resolvers may still hold the record with the long TTL when you change it." : !s.before("steps", "change", "raise") ? "The TTL goes up again only after the move." : null) },
    { text: "Nobody ends up at a server that does not work", check: (s) => (!s.before("steps", "test", "change") ? "Nobody has tested the new server before visitors arrive." : !s.before("steps", "change", "quiet") || !s.before("steps", "quiet", "off") ? "The old server has to run until its last visitor is gone." : null) },
  ],
  hints: [
    "How long may a resolver keep an answer that it got one minute before your change?",
    "A lower TTL works only for those who ask after you have lowered it. All others still have the old one.",
    "There are two records for the website, one for each kind of IP. Mail has records of its own.",
    "First lower and wait, then change, then wait again, and only then switch off.",
  ],
  solution: [
    { set: { records: "both" }, say: "Change the A and the AAAA record of the website. The records for mail stay." },
    { set: { steps: "test,lower,wait,change,quiet,off,raise" }, say: "Test the new server, lower the TTL, wait for a day, change the addresses, wait until the old server is quiet, switch it off, and raise the TTL." },
  ],
  otherWays: [
    { records: "both", steps: "lower,wait,test,change,raise,quiet,off" },
    { records: "both", steps: "lower,test,wait,change,quiet,raise,off" },
  ],
  recap: [
    "- The old TTL decides how long the old answer lives. So lower it well before the move.\n- Do not forget AAAA.\n- Test the new server before the change: `curl --resolve pico.example:443:203.0.113.20 https://pico.example`.\n- Let the old server run on until its log is quiet.",
  ],
  sources: [rfc(1034, "Domain names, concepts and facilities"), rfc(9499, "DNS Terminology"), link("curl: Manual", "https://curl.se/docs/manpage.html")],
};

const WRONG = ["b", "d", "f"];

export const dhcpMixup: BoardLab = {
  kind: "board",
  id: "lab-dhcp-mixup",
  title: "Who is handing out addresses?",
  unit: "services",
  minutes: 7,
  task: [
    "Since this morning, some computers at Pico Print have no internet. Others work as always. Restarting helps some of them, and harms others.",
    "The office network is `10.1.10.0/24`. Its router `10.1.10.1` is the only DHCP server that should exist. Find out what has happened, and choose what to do.",
  ],
  parts: [
    {
      kind: "lines", id: "pcs", title: "What the computers say", note: "Mark the computers that got their address from the wrong server.", mono: true,
      lines: [
        { id: "a", text: "pc-01  10.1.10.51     gateway 10.1.10.1" },
        { id: "b", text: "pc-02  192.168.0.101  gateway 192.168.0.1" },
        { id: "c", text: "pc-03  10.1.10.53     gateway 10.1.10.1" },
        { id: "d", text: "pc-04  192.168.0.102  gateway 192.168.0.1" },
        { id: "e", text: "pc-05  169.254.17.9   no gateway" },
        { id: "f", text: "pc-06  192.168.0.103  gateway 192.168.0.1" },
        { id: "g", text: "pc-07  10.1.10.57     gateway 10.1.10.1" },
      ],
    },
    {
      kind: "text", title: "What you find out",
      blocks: ["On pc-02, you ask for the MAC address of its gateway. Then you look at the table of the switch:", "```\npc-02$ ip neigh\n192.168.0.1 lladdr 02:00:5e:77:10:0a\n\nswitch: MAC address         port\n 02:00:5e:00:01:01          1\n 02:00:5e:20:00:02          3\n 02:00:5e:20:00:04          5\n 02:00:5e:77:10:0a          7\n 02:00:5e:20:00:06          9\n```"],
    },
    {
      kind: "choose", title: "Your decision",
      fields: [
        { id: "port", label: "The wrong server is at port", start: "none", options: [{ id: "none", text: "Not decided yet" }, ...["1", "3", "5", "7", "9"].map((p) => ({ id: p, text: `Port ${p}` }))] },
        {
          id: "now", label: "Now", long: true, start: "restart",
          options: [
            { id: "restart", text: "Restart all computers, until each has a good address" },
            { id: "range", text: "Change the office network to `192.168.0.0/24`, as so many already use it" },
            { id: "unplug", text: "Switch off the port of the wrong server, and let the computers ask for an address again" },
            { id: "router", text: "Switch off DHCP on the router `10.1.10.1`, so that only one server is left" },
          ],
        },
        {
          id: "later", label: "So that it does not happen again", long: true, start: "nothing",
          options: [
            { id: "nothing", text: "Ask everyone to be more careful" },
            { id: "fixed", text: "Enter a fixed address by hand on every computer" },
            { id: "all", text: "DHCP snooping on the switch, with all ports trusted" },
            { id: "snoop", text: "DHCP snooping on the switch, with only the router's port trusted" },
          ],
        },
      ],
    },
  ],
  preview: {
    title: "Tomorrow morning",
    run: (s) => {
      const [port, now, later] = [s.get("port"), s.get("now"), s.get("later")];
      const gone = now === "unplug" && port === "7";
      return [
        gone ? { text: "Every computer gets an address from `10.1.10.0/24`, and is online.", good: true }
          : now === "unplug" && port === "1" ? { text: "The real router is cut off. Nobody is online any more.", good: false }
          : now === "unplug" && port === "none" ? { text: "You are standing in front of the switch, and do not know which port to switch off.", good: false }
          : now === "unplug" ? { text: `An innocent device at port ${port} is offline, and the wrong server goes on.`, good: false }
          : now === "range" ? { text: "Addresses fit, but the gateway `192.168.0.1` leads nowhere.", good: false }
          : now === "router" ? { text: "Now *all* computers get the wrong address.", good: false }
          : { text: "Each computer takes whichever server answers first. It stays a game of chance.", good: false },
        later === "snoop" ? { text: "Somebody plugs in another router from home. The switch drops its offers.", good: true }
          : later === "all" ? { text: "Somebody plugs in another router from home. The switch trusts that port as well.", good: false }
          : later === "fixed" ? { text: "A new laptop comes, and somebody has to find a free address by hand, and types one that is taken.", good: false }
          : { text: "Somebody plugs in another router from home, and it all starts again.", good: false },
      ];
    },
  },
  goals: [
    { text: "All computers with an address from the wrong server are marked", check: (s) => { const m = s.marked("pcs").sort().join(); return m === WRONG.join() ? null : m.includes("e") ? "pc-05 got no answer at all, and made up its address itself." : ["a", "c", "g"].some((x) => m.includes(x)) ? "At least one marked computer has a good address." : "At least one more computer has a gateway that is not yours."; } },
    { text: "The wrong server is found", check: (s) => (s.get("port") === "7" ? null : s.get("port") === "1" ? "That is your own router." : s.get("port") === "none" ? "Follow the MAC address of the wrong gateway." : "A different MAC address is behind this port.") },
    { text: "It is stopped, and the right server works on", check: (s) => (s.get("now") === "unplug" ? null : s.get("now") === "router" ? "This switches off the right server." : s.get("now") === "range" ? "The wrong server still has no way to the internet." : "As long as both servers answer, chance decides.") },
    { text: "The switch prevents it in the future", check: (s) => (s.get("later") === "snoop" ? null : s.get("later") === "all" ? "If every port is trusted, nothing is checked." : s.get("later") === "fixed" ? "That is a lot of work by hand, and leads to new mistakes." : "People will forget. The switch will not.") },
  ],
  hints: [
    "Compare the gateway of each computer with the router of the office.",
    "An address from `169.254.0.0/16` comes from no server at all.",
    "The gateway `192.168.0.1` has a MAC address. The switch knows at which port it has seen it.",
    "With DHCP snooping, offers may come only from trusted ports. Which port has the real server?",
  ],
  solution: [
    { set: { "pcs/b": "1", "pcs/d": "1", "pcs/f": "1" }, say: "pc-02, pc-04 and pc-06 have addresses from a strange network. pc-05 found no server and made up its own." },
    { set: { port: "7" }, say: "The MAC address of `192.168.0.1` is at port 7. Someone has plugged in a router from home there." },
    { set: { now: "unplug" }, say: "Switch off this port, and let the computers ask again." },
    { set: { later: "snoop" }, say: "Turn on DHCP snooping, and trust only port 1." },
  ],
  otherWays: [{ later: "snoop", now: "unplug", port: "7", "pcs/f": "1", "pcs/d": "1", "pcs/b": "1" }],
  recap: [
    "- Two DHCP servers: the faster answer wins, so the fault seems to come and go.\n- Look at the gateway, then its MAC address, then the port on the switch. That is how you find any device.\n- `169.254` means: nobody answered.\n- DHCP snooping lets offers in only from trusted ports.",
  ],
  sources: [rfc(2131, "Dynamic Host Configuration Protocol"), rfc(3927, "Dynamic Configuration of IPv4 Link-Local Addresses"), rfc(7513, "Source Address Validation Improvement (SAVI) for DHCP, on snooping")],
};

/** Which of the site's names a certificate covers. A star stands for exactly one part in front. */
const COVERS: Record<string, string[]> = { one: ["pico.example"], star: ["www", "shop"], both: ["pico.example", "www", "shop"], list: ["pico.example", "www", "shop"] };
const missing = (s: BoardState) => ["pico.example", "www", "shop"].filter((n) => !COVERS[s.get("names")]!.includes(n)).map((n) => (n.includes(".") ? n : `${n}.pico.example`));

export const brokenPadlock: BoardLab = {
  kind: "board",
  id: "lab-broken-padlock",
  title: "The broken padlock",
  unit: "web",
  minutes: 7,
  task: [
    "Pico Print has three web addresses: `pico.example`, `www.pico.example` and `shop.pico.example`. The certificate ran out last night. A colleague has quickly made a new one, and still there are complaints.",
    "Set up the certificate so that all three addresses work, for browsers and for other programs, and so that this night does not come back.",
  ],
  parts: [
    { kind: "text", title: "What people report", blocks: ["```\nbrowser   https://shop.pico.example\n  The certificate is only valid for\n  pico.example\n\npartner   curl https://pico.example\n  unable to get local issuer\n  certificate\n\nbrowser   http://pico.example\n  cannot connect\n```"] },
    {
      kind: "choose", title: "Settings",
      fields: [
        { id: "names", label: "Names in the certificate", long: true, start: "one", options: [{ id: "one", text: "`pico.example`" }, { id: "star", text: "`*.pico.example`" }, { id: "both", text: "`pico.example` and `*.pico.example`" }, { id: "list", text: "`pico.example`, `www.pico.example` and `shop.pico.example`" }] },
        { id: "file", label: "What the server sends", long: true, start: "leaf", options: [{ id: "leaf", text: "Only its own certificate" }, { id: "chain", text: "Its own certificate and the intermediate one" }, { id: "key", text: "Its own certificate, the intermediate one and the private key" }] },
        { id: "renew", label: "Renewal", long: true, start: "hand", options: [{ id: "hand", text: "By hand, with a note in a colleague's calendar" }, { id: "auto", text: "Automatically, 30 days before the end, without telling the web server" }, { id: "reload", text: "Automatically, 30 days before the end, and then the web server loads the new one" }] },
        { id: "alarm", label: "Alert", start: "no", options: [{ id: "no", text: "None" }, { id: "yes", text: "When fewer than 14 days are left" }] },
        { id: "plain", label: "Port 80, without encryption", start: "closed", options: [{ id: "closed", text: "Closed" }, { id: "same", text: "Shows the same site" }, { id: "redirect", text: "Sends everyone on to HTTPS" }] },
      ],
    },
  ],
  preview: {
    title: "Today, and in three months",
    run: (s) => {
      const gone = missing(s);
      const [file, renew, plain] = [s.get("file"), s.get("renew"), s.get("plain")];
      return [
        gone.length === 0 ? { text: "Browsers open all three addresses without a warning.", good: true } : { text: `Browsers warn at ${gone.map((n) => `\`${n}\``).join(" and ")}.`, good: false },
        file === "leaf" ? { text: "The partner's program cannot build the chain, and refuses.", good: false } : { text: "The partner's program builds the chain up to a root that it knows.", good: true },
        file === "key" ? { text: "The private key is out in the world. Anyone can pretend to be Pico Print.", good: false } : { text: "The private key never leaves the server.", good: true },
        renew === "hand" ? { text: "The colleague is on holiday when the certificate runs out.", good: false } : renew === "auto" ? { text: "The new certificate lies on the disk, and the server still shows the old one until it runs out.", good: false } : { text: "The certificate is renewed, and nobody notices.", good: true },
        s.get("alarm") === "yes" ? { text: "If the renewal fails one day, you have two weeks to repair it.", good: true } : { text: "If the renewal fails one day, customers will be the first to tell you.", good: false },
        plain === "redirect" ? { text: "Whoever types `http://` ends up at the encrypted site.", good: true } : plain === "same" ? { text: "Whoever types `http://` orders without encryption.", good: false } : { text: "Whoever types `http://` gets an error.", good: false },
      ];
    },
  },
  goals: [
    { text: "All three addresses are covered", check: (s) => (missing(s).length === 0 ? null : s.get("names") === "star" ? "The star stands for exactly one part in front, and one of the addresses has none." : "Some of the addresses are not in the certificate.") },
    { text: "Every program can check the chain, and the key stays secret", check: (s) => (s.get("file") === "chain" ? null : s.get("file") === "key" ? "One of these three files must never leave the server." : "Programs know only the roots. Something in the middle is missing.") },
    { text: "The certificate does not run out again", check: (s) => (s.get("renew") === "hand" ? "People forget, and are ill, and go on holiday." : s.get("renew") === "auto" ? "The web server still holds the old certificate in its memory." : s.get("alarm") === "no" ? "Automatic things fail too, and mostly in silence." : null) },
    { text: "Nobody lands on a page without encryption", check: (s) => (s.get("plain") === "redirect" ? null : s.get("plain") === "same" ? "The site can still be used without encryption." : "People who type the address without https get an error.") },
  ],
  hints: [
    "Each message names its cause. Begin with the first one: which names does the certificate have, and which are needed?",
    "`*.pico.example` covers `shop.pico.example`, but not `pico.example`.",
    "\"Unable to get local issuer certificate\": the program knows the root and your certificate. What is between them?",
    "A web server reads its certificate when it starts. What has to happen after each renewal?",
  ],
  solution: [
    { set: { names: "list" }, say: "List all three names. The domain together with the star works as well." },
    { set: { file: "chain" }, say: "Send the intermediate certificate too. The private key stays on the server." },
    { set: { renew: "reload", alarm: "yes" }, say: "Renew automatically, let the web server load the new certificate, and watch the date from outside." },
    { set: { plain: "redirect" }, say: "Port 80 only sends people on to HTTPS." },
  ],
  otherWays: [{ names: "both", file: "chain", renew: "reload", alarm: "yes", plain: "redirect" }],
  recap: [
    "- List every name that people use. A star covers one level, and not the domain itself.\n- Send the whole chain except for the root.\n- Renew automatically, *reload*, and watch the date from outside.\n- Port 80 has one task: to send people on.",
  ],
  sources: [rfc(9525, "Service Identity in TLS"), rfc(8446, "The Transport Layer Security (TLS) Protocol Version 1.3"), link("Let's Encrypt: Chains of trust", "https://letsencrypt.org/certificates/")],
};
