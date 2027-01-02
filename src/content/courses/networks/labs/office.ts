import { hostsIn, overlap, subnetOf } from "../../../../labs/ipv4.js";
import type { BoardLab, BoardState } from "../../../../labs/types.js";
import { link, rfc } from "../sources.js";

const WIFI_SOURCE = link("FCC: Home Network Tips", "https://www.fcc.gov/home-network-tips-coronavirus-pandemic");

export const homeWifi: BoardLab = {
  kind: "board",
  id: "lab-home-wifi",
  title: "Better Wi-Fi for a flat",
  unit: "home",
  minutes: 6,
  task: [
    "Robin's flat has four rooms in a row, and the Wi-Fi is a pain. The film in the living room stops again and again, and the study has no signal at all. Visitors get the same password as the family.",
    "Look at the measurements, choose better settings, and see below what changes. The old printer must keep working. It knows only 2.4 GHz and WPA2.",
  ],
  parts: [
    {
      kind: "text", title: "What Robin has measured",
      blocks: [
        "```\nkitchen | living | hall | study\n  ^ cupboard with the router\n\nneighbors on 2.4 GHz\n  channel  1   strong\n  channel  6   strong\n  channel 11   very weak\n```",
        "The television stands in the living room and can use 2.4 and 5 GHz.",
      ],
    },
    {
      kind: "choose", title: "Settings",
      fields: [
        { id: "place", label: "Place of the router", start: "cupboard", options: [{ id: "cupboard", text: "In the kitchen, in the metal cupboard" }, { id: "window", text: "In the kitchen, at the window" }, { id: "hall", text: "In the hall, on a shelf" }] },
        { id: "channel", label: "Channel for 2.4 GHz", start: "6", options: [{ id: "1", text: "1" }, { id: "3", text: "3" }, { id: "6", text: "6" }, { id: "11", text: "11" }] },
        { id: "tv", label: "The television uses", start: "2", options: [{ id: "2", text: "2.4 GHz" }, { id: "5", text: "5 GHz" }] },
        { id: "lock", label: "Encryption", start: "old", options: [{ id: "none", text: "None" }, { id: "old", text: "WPA (the first version)" }, { id: "two", text: "WPA2" }, { id: "mixed", text: "WPA2 and WPA3 together" }, { id: "three", text: "Only WPA3" }] },
        { id: "guests", label: "Visitors", start: "same", options: [{ id: "same", text: "Get the family's password" }, { id: "own", text: "Get a guest network of their own" }] },
      ],
    },
  ],
  preview: {
    title: "An evening at Robin's",
    run: (s) => {
      const [hall, ch, lock] = [s.get("place") === "hall", s.get("channel"), s.get("lock")];
      const tv = s.get("tv") === "5";
      return [
        hall ? { text: "The study has a good signal.", good: true } : { text: `The study has no signal: ${s.get("place") === "cupboard" ? "metal and three walls are in the way" : "three walls are in the way"}.`, good: false },
        tv && hall ? { text: "The film runs without a break.", good: true } : { text: tv ? "The film stops: 5 GHz hardly gets through the walls from there." : "The film stops whenever the neighbors are online.", good: false },
        ch === "11" ? { text: "On 2.4 GHz, there is hardly anyone else on the channel.", good: true } : { text: ch === "3" ? "Channel 3 overlaps with channels 1 and 6, and is disturbed by both." : `On channel ${ch}, a strong neighbor talks at the same time.`, good: false },
        lock === "three" ? { text: "The old printer does not find the network any more.", good: false } : { text: "The old printer prints.", good: true },
        lock === "none" ? { text: "Everyone in the street can use the network and listen in.", good: false } : lock === "old" ? { text: "The encryption is from 2003, and was broken long ago.", good: false } : { text: "Without the password, nobody can listen in.", good: true },
        s.get("guests") === "own" ? { text: "Visitors are online, and do not see the family's devices.", good: true } : { text: "A visitor's infected laptop sees the family's files.", good: false },
      ];
    },
  },
  goals: [
    { text: "There is a good signal in every room", check: (s) => (s.get("place") === "hall" ? null : "The router is still at one end of the flat.") },
    { text: "The film and the other devices do not get in each other's way", check: (s) => (s.get("tv") !== "5" ? "The television is still on the crowded band." : s.get("channel") !== "11" ? "On 2.4 GHz, there is a quieter channel." : null) },
    { text: "The encryption is good, and the printer still works", check: (s) => (["two", "mixed"].includes(s.get("lock")) ? null : s.get("lock") === "three" ? "The printer does not know this kind of encryption." : "This does not protect the network.") },
    { text: "Visitors stay apart from the family's devices", check: (s) => (s.get("guests") === "own" ? null : "Visitors still get into the family's network.") },
  ],
  hints: [
    "Radio waves go in all directions and lose strength at each wall. Where is the middle of the flat?",
    "On 2.4 GHz, only channels 1, 6 and 11 do not overlap. Compare them with the list of neighbors.",
    "5 GHz is faster and less crowded, but does not reach as far. For a television near the router, it is ideal.",
    "Read again what the printer knows. There is a setting that is good for old and new devices.",
  ],
  solution: [
    { set: { place: "hall" }, say: "Put the router in the hall, in the middle and in the open." },
    { set: { channel: "11", tv: "5" }, say: "Use channel 11, where the neighbor is very weak, and move the television to 5 GHz." },
    { set: { lock: "mixed" }, say: "Choose WPA2 and WPA3 together. New devices get the better one, and the printer still works. WPA2 alone is fine too." },
    { set: { guests: "own" }, say: "Switch on the guest network." },
  ],
  otherWays: [{ place: "hall", channel: "11", tv: "5", lock: "two", guests: "own" }],
  recap: [
    "- The place of the router matters more than its price: in the middle, high up, in the open.\n- On 2.4 GHz, take the quietest of the channels 1, 6 and 11.\n- 5 GHz for what is near and needs a lot, 2.4 GHz for what is far away or old.\n- WPA2 or WPA3, and a guest network for visitors and simple devices.",
  ],
  sources: [WIFI_SOURCE],
};

type Need = { id: string; name: string; devices: number };
const NEEDS: Need[] = [
  { id: "office", name: "Office", devices: 90 },
  { id: "bakery", name: "Bakery", devices: 45 },
  { id: "guests", name: "Guests", devices: 25 },
  { id: "link", name: "Line to the shop", devices: 2 },
];
const STARTS = [0, 32, 64, 96, 128, 160, 192, 224, 240];
const SIZES = [24, 25, 26, 27, 28, 30];
const planned = (s: BoardState, n: Need) => `192.168.40.${s.get(`${n.id}-at`)}/${s.get(`${n.id}-size`)}`;
/** A subnet has to begin where its size fits evenly. */
const begins = (s: BoardState, n: Need) => subnetOf(planned(s, n)).first % 256 === Number(s.get(`${n.id}-at`));
const roomy = (s: BoardState, n: Need) => hostsIn(Number(s.get(`${n.id}-size`))) >= n.devices;
const clashes = (s: BoardState) => NEEDS.flatMap((a, i) => NEEDS.slice(i + 1).filter((b) => overlap(subnetOf(planned(s, a)), subnetOf(planned(s, b)))).map((b) => [a, b] as const));

export const planSubnets: BoardLab = {
  kind: "board",
  id: "lab-plan-subnets",
  title: "Cut up a network",
  unit: "addresses",
  minutes: 10,
  task: [
    "Crumb & Co. bakes bread. Its new house gets the range `192.168.40.0/24`, and that has to be enough for four networks:",
    "- **Office**: 90 devices\n- **Bakery**: 45 devices, such as ovens and scales\n- **Guests**: 25 devices in the café\n- **Line to the shop**: 2 routers",
    "Choose the first address and the size of each network. They must not overlap. There is more than one good plan.",
  ],
  parts: [
    {
      kind: "choose", title: "The plan", note: "Every address begins with 192.168.40.",
      fields: NEEDS.flatMap((n) => [
        { id: `${n.id}-at`, label: `${n.name}: first address`, start: "0", options: STARTS.map((a) => ({ id: String(a), text: `192.168.40.${a}` })) },
        { id: `${n.id}-size`, label: `${n.name}: size`, start: n.id === "office" ? "24" : "26", options: SIZES.map((p) => ({ id: String(p), text: `/${p}` })) },
      ]),
    },
  ],
  preview: {
    title: "What comes out of it",
    run: (s) => [
      ...NEEDS.map((n) => {
        const net = subnetOf(planned(s, n));
        const free = hostsIn(net.prefix);
        if (!begins(s, n)) return { text: `**${n.name}:** \`${planned(s, n)}\` is not the start of a subnet. This address lies in the one that begins at \`192.168.40.${net.first % 256}\`.`, good: false };
        return { text: `**${n.name}:** \`.${net.first % 256}\` to \`.${net.last % 256}\`, room for ${free} devices${free < n.devices ? `, but ${n.devices} are needed` : ""}.`, good: free >= n.devices };
      }),
      ...clashes(s).map(([a, b]) => ({ text: `${a.name} and ${b.name} use the same addresses.`, good: false })),
    ],
  },
  goals: [
    { text: "Each network has enough addresses", check: (s) => { const n = NEEDS.find((x) => !roomy(s, x)); return n ? `${n.name}: there is not enough room for ${n.devices} devices.` : null; } },
    { text: "Each network begins where a subnet of its size can begin", check: (s) => { const n = NEEDS.find((x) => !begins(s, x)); return n ? `${n.name}: a subnet of this size cannot begin there.` : null; } },
    { text: "No two networks overlap", check: (s) => { const c = clashes(s)[0]; return c ? `${c[0].name} and ${c[1].name} overlap.` : null; } },
  ],
  hints: [
    "First find the size for each network, and only then the place. Two addresses in each subnet are not for devices.",
    "90 devices need 128 addresses, which is a /25. 45 devices need 64 addresses. How long is that prefix?",
    "Place the largest network first, then the next smaller one right behind it. Then every start fits by itself.",
    "The office takes .0 to .127. The bakery needs 64 addresses, and the next free one is .128.",
  ],
  solution: [
    { set: { "office-at": "0", "office-size": "25" }, say: "Office: 90 devices need a /25 with 126 addresses, from .0 to .127." },
    { set: { "bakery-at": "128", "bakery-size": "26" }, say: "Bakery: 45 devices need a /26 with 62 addresses, from .128 to .191." },
    { set: { "guests-at": "192", "guests-size": "27" }, say: "Guests: 25 devices need a /27 with 30 addresses, from .192 to .223." },
    { set: { "link-at": "224", "link-size": "30" }, say: "The line: 2 routers need a /30, from .224 to .227. Everything from .228 on stays free." },
  ],
  otherWays: [
    { "office-at": "128", "office-size": "25", "bakery-at": "64", "bakery-size": "26", "guests-at": "0", "guests-size": "27", "link-at": "32", "link-size": "30" },
    { "office-at": "0", "office-size": "25", "bakery-at": "192", "bakery-size": "26", "guests-at": "128", "guests-size": "27", "link-at": "160", "link-size": "28" },
  ],
  recap: [
    "- Size first: devices plus 2, then up to the next power of two.\n- The first address must be a multiple of the size.\n- Large networks first, then small ones, and nothing gets in the way.\n- What is left over is a reserve. Write down where it is.",
  ],
  sources: [rfc(4632, "Classless Inter-domain Routing (CIDR)"), rfc(1918, "Address Allocation for Private Internets")],
};

const PORTS: [id: string, label: string][] = [
  ["p1", "Port 1: router"], ["p2", "Port 2: access point, for the staff's and the guests' Wi-Fi"], ["p3", "Port 3: computer in the office"],
  ["p4", "Port 4: printing machine"], ["p5", "Port 5: control computer of the machine"], ["p6", "Port 6: camera"], ["p7", "Port 7: recorder for the camera"], ["p8", "Port 8: empty socket in the sales room"],
];
const VLAN: Record<string, string> = { "10": "Office", "20": "Print", "30": "Guests", "40": "Cameras" };
const carries = (s: BoardState, port: string, vlan: string) => s.get(port) === "trunk" || s.get(port) === vlan;

export const switchVlans: BoardLab = {
  kind: "board",
  id: "lab-switch-vlans",
  title: "One switch, four networks",
  unit: "local",
  minutes: 7,
  task: [
    "At Pico Print, everything is connected to one switch, and everything sees everything. Last week, a guest printed 400 pages on the large machine from the sales room.",
    "Separate the networks. There are four VLANs: 10 for the office, 20 for print, 30 for guests and 40 for cameras. The router knows all of them, and decides who may go where. The access point sends out two Wi-Fi networks, one for the staff (VLAN 10) and one for guests (VLAN 30).",
  ],
  parts: [
    {
      kind: "choose", title: "Ports of the switch",
      fields: PORTS.map(([id, label]) => ({
        id, label, start: "10",
        options: [...Object.entries(VLAN).map(([v, name]) => ({ id: v, text: `VLAN ${v}, ${name}` })), { id: "trunk", text: "Trunk, all VLANs with tags" }, { id: "off", text: "Switched off" }],
      })),
    },
  ],
  preview: {
    title: "Who reaches what",
    run: (s) => {
      const out = (v: string) => carries(s, "p1", v);
      const wide = PORTS.slice(2).filter(([id]) => s.get(id) === "trunk").map(([, label]) => label.split(":")[0]!);
      const spare = s.get("p8");
      return [
        s.get("p3") === "10" && out("10") ? { text: "The computer in the office is in its own network, and gets to the internet.", good: true } : { text: "The computer in the office cannot work as it should.", good: false },
        s.get("p2") === "trunk" && out("10") && out("30") ? { text: "Staff and guests surf by Wi-Fi, each in their own network.", good: true } : s.get("p2") === "10" ? { text: "Guests on the Wi-Fi are in the office network.", good: false } : { text: "At least one of the two Wi-Fi networks does not work.", good: false },
        s.get("p4") === s.get("p5") && !["off", "trunk"].includes(s.get("p4")) ? { text: "The control computer sends a job to the printing machine.", good: true } : { text: "The control computer does not find the printing machine.", good: false },
        s.get("p6") !== s.get("p7") || ["off", "trunk"].includes(s.get("p6")) ? { text: "The recorder gets no picture.", good: false } : s.get("p6") === "40" ? { text: "The recorder gets the picture of the camera, and nobody else does.", good: true } : { text: `The recorder gets a picture, but an old camera like this is a risk in the network "${VLAN[s.get("p6")]}".`, good: false },
        s.get("p4") === "20" && s.get("p3") !== "20" && s.get("p8") !== "20" ? { text: "Only devices in the print network see the machine directly.", good: true } : { text: "Devices from other areas see the printing machine, or it has no network of its own.", good: false },
        spare === "off" ? { text: "A stranger plugs a laptop into the empty socket. Nothing happens.", good: true } : spare === "30" ? { text: "A stranger plugs a laptop into the empty socket, and is a guest like any other.", good: true } : { text: `A stranger plugs a laptop into the empty socket, and is in ${spare === "trunk" ? "all networks" : `the network "${VLAN[spare]}"`}.`, good: false },
        wide.length === 0 ? { text: "No single device can choose its VLAN by itself.", good: true } : { text: `${wide.join(", ")}: a device there can send into every VLAN.`, good: false },
      ];
    },
  },
  goals: [
    { text: "The router and the access point get all the networks that they need", check: (s) => (s.get("p1") !== "trunk" ? "The router needs all four networks over one cable." : s.get("p2") !== "trunk" ? "The access point has to carry two networks over one cable." : null) },
    { text: "Each device is in the network of its area", check: (s) => { const wrong = [["p3", "10"], ["p4", "20"], ["p5", "20"], ["p6", "40"], ["p7", "40"]].filter(([p, v]) => s.get(p!) !== v).length; return wrong === 0 ? null : wrong === 1 ? "One device is not in the right network yet." : `${wrong} devices are not in the right network yet.`; } },
    { text: "The empty socket leads nowhere that matters", check: (s) => (["off", "30"].includes(s.get("p8")) ? null : "Whoever plugs something into the sales room's socket is inside.") },
  ],
  hints: [
    "Ask of each port: does one device hang there, or does the cable carry several networks?",
    "A cable with several networks needs tags, so that the other side can tell them apart. This is called a trunk. Which two ports are like this?",
    "Devices that work together belong in the same VLAN: the machine with its control computer, the camera with its recorder.",
    "What is the safest setting for a socket that nobody uses?",
  ],
  solution: [
    { set: { p1: "trunk", p2: "trunk" }, say: "The router and the access point get a trunk, as their cables carry several networks." },
    { set: { p3: "10", p4: "20", p5: "20" }, say: "The computer goes to the office, the machine and its control computer to print." },
    { set: { p6: "40", p7: "40" }, say: "The camera and the recorder get the camera network." },
    { set: { p8: "off" }, say: "Switch the empty socket off. Putting it into the guest network is fine too." },
  ],
  otherWays: [{ p1: "trunk", p2: "trunk", p3: "10", p4: "20", p5: "20", p6: "40", p7: "40", p8: "30" }],
  recap: [
    "- An access port belongs to one VLAN, and the device knows nothing of it.\n- A trunk carries several VLANs with tags: to routers, to other switches, and to access points with several networks.\n- Between VLANs, only the router passes packets on. That is the place for rules.\n- Switch off ports that nobody uses.",
  ],
  sources: [link("IEEE 802.1: The working group for switched networks", "https://1.ieee802.org/"), rfc(5517, "Private VLANs, with an introduction to VLANs")],
};
