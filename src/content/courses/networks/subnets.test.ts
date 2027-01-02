import { describe, expect, it } from "vitest";
import { addressOf, has, hostsIn, maskOf, nameOf, overlap, routeTo, subnetOf, summaryOf, textOf } from "../../../labs/ipv4.js";
import { itemsOf } from "../types.js";
import { networking } from "./index.js";

const questions = new Map(itemsOf(networking).flatMap((i) => i.questions.map((q) => [q.id.replace("networks/", ""), q] as const)));
const choiceOf = (id: string) => {
  const q = questions.get(id);
  if (q?.kind !== "choice") throw new Error(`no question to choose in: ${id}`);
  return q;
};
const last = (s: string) => textOf(subnetOf(s).last);
/** The addresses for devices, by their last number only: "`.33` to `.46`". */
const range = (s: string) => `\`.${(subnetOf(s).first % 256) + 1}\` to \`.${(subnetOf(s).last % 256) - 1}\``;
const smallestFor = (devices: number) => [30, 29, 28, 27, 26, 25, 24, 23, 22].find((p) => hostsIn(p) >= devices)!;
const count = (n: number) => n.toLocaleString("en-US");
/** A plan such as "`10.50.0.0/25`, `10.50.0.128/26`": every subnet begins where it should, none overlap, and each has room. */
const planWorks = (text: string, devices: number[]) => {
  const nets = [...text.matchAll(/[\d.]+\/\d+/g)].map(([s]) => s);
  return nets.every((s) => nameOf(subnetOf(s)) === s) && nets.every((a, i) => nets.slice(i + 1).every((b) => !overlap(subnetOf(a), subnetOf(b)))) && devices.every((n, i) => hostsIn(subnetOf(nets[i]!).prefix) >= n);
};
const PRIVATE = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"].map(subnetOf);

const ABC = [{ to: "default", via: "A" }, { to: "10.0.0.0/8", via: "B" }, { to: "10.5.0.0/16", via: "C" }];
/** The table of the quiz on routing, read from its own text. */
const QUIZ = [...networking.units.find((u) => u.id === "routing")!.quiz.body[0]!.matchAll(/`(\S+) via (\S+)`/g)].map(([, to, via]) => ({ to: to!, via: via! }));

/** For each question whose answer can be calculated: which choices are right. Exactly the marked one must be. */
const RIGHT: Record<string, (choice: string) => boolean> = {
  "addresses-1/1": (c) => addressOf(c.replaceAll("`", "")) !== null,
  "addresses-1/2": (c) => Number(c) === 0b10100000,
  "addresses-2/1": (c) => c.startsWith(hostsIn(24) > hostsIn(28) ? "`/24`" : "`/28`"),
  "addresses-2/2": (c) => c === `\`${maskOf(26)}\``,
  "addresses-2/3": (c) => c.startsWith("It delivers directly") === has(subnetOf("10.4.7.20/16"), "10.4.200.9"),
  "addresses-3/1": (c) => c === `\`${nameOf(subnetOf("10.20.30.200/26"))}\``,
  "addresses-3/2": (c) => c === `\`${last("172.16.5.128/25")}\``,
  "addresses-3/3": (c) => c === String(hostsIn(28)),
  "addresses-3/4": (c) => c === `Yes, both are in \`${nameOf(subnetOf("10.0.5.9/22"))}\`` && has(subnetOf("10.0.5.9/22"), "10.0.7.200"),
  "addresses-4/1": (c) => c === `\`/${smallestFor(61)}\``,
  "addresses-4/2": (c) => c === `At ${[0, 64, 128, 192].filter((n) => n >= 128).map((n) => `\`.${n}\``).join(" or ")}`,
  "addresses-4/3": (c) => c === `\`${nameOf(summaryOf([8, 9, 10, 11].map((n) => subnetOf(`10.1.${n}.0/24`))))}\``,
  "addresses-5/1": (c) => PRIVATE.some((s) => has(s, c.replaceAll("`", ""))),
  "addresses-6/2": (c) => c === count(2 ** (64 - 56)),
  "addresses-quiz/1": (c) => c === range("192.168.50.32/28"),
  "addresses-quiz/2": (c) => c.startsWith("No, as 120") === !has(subnetOf("10.3.4.130/25"), "10.3.4.120"),
  "addresses-quiz/3": (c) => c === count(hostsIn(23)),
  "addresses-quiz/4": (c) => c === `\`${maskOf(20)}\``,
  "addresses-quiz/5": (c) => planWorks(c, [100, 50, 25]),
  "routing-1/1": (c) => c === `To ${routeTo(ABC, "10.5.9.1")!.via}`,
  "routing-1/2": (c) => c === `To ${routeTo(ABC, "10.50.0.1")!.via}`,
  "routing-4/3": (c) => c.startsWith(routeTo([{ to: "10.2.0.0/16", via: "The static way" }, { to: "10.2.30.0/24", via: "The way learned" }], "10.2.30.7")!.via),
  "routing-quiz/1": (c) => c === `\`${routeTo(QUIZ, "10.8.6.20")!.via}\``,
  "routing-quiz/2": (c) => c === `\`${routeTo(QUIZ, "10.8.8.20")!.via}\``,
  "routing-quiz/3": (c) => c === `\`${routeTo(QUIZ, "172.16.8.4")!.via}\``,
  // One window for each round trip, in megabits per second, to the nearest power of ten.
  "transport-3/1": (c) => Number(c.split(" ")[0]!.replace(",", "")) === 10 ** Math.round(Math.log10((65_536 * 8) / 0.05 / 1e6)),
  "transport-5/3": (c) => c === `${count(1500 - 20 - 20)} bytes`,
  // The smallest one that is large enough, and the network of an address.
  "final/1": (c) => hostsIn(Number(c.slice(1))) >= 300 && hostsIn(Number(c.slice(1)) + 1) < 300,
  "final/2": (c) => c === `\`${nameOf(subnetOf("172.20.37.200/21"))}\``,
  "final/5": (c) => c === `To ${routeTo([{ to: "default", via: "A" }, { to: "10.0.0.0/9", via: "B" }, { to: "10.64.0.0/10", via: "C" }, { to: "10.96.0.0/12", via: "D" }], "10.100.3.4")!.via}`,
  "capstone/2": (c) => hostsIn(Number(c.slice(1))) >= 120 && hostsIn(Number(c.slice(1)) + 1) < 120,
  "secure-1/1": (c) => c.startsWith("It is allowed, as rule 1") === (has(subnetOf("10.1.0.0/16"), "10.1.30.8") && has(subnetOf("10.1.30.0/24"), "10.1.30.8")),
  // AWS keeps five addresses in each subnet.
  "secure-5/2": (c) => c === String(2 ** (32 - 26) - 5),
  "operate-1/2": (c) => c === `${((2_750_000_000 - 2_000_000_000) * 8) / 60 / 1e6} megabits per second`,
  "operate-quiz/4": (c) => c === `${((6_000_000_000 * 8) / 60 / 1e9) * 100}%`,
  "services-4/2": (c) => c.startsWith("Your provider has a NAT") === has(subnetOf("100.64.0.0/10"), "100.72.14.3"),
};

describe("subnets in the course", () => {
  it.each(Object.entries(RIGHT))("%s has the calculated answer, and no other choice fits", (id, right) => {
    const q = choiceOf(id);
    expect(q.choices.filter(right)).toEqual([q.choices[q.answer]]);
  });

  it("says what is true of the numbers in lessons and explanations", () => {
    expect([nameOf(subnetOf("192.168.10.77/27")), last("192.168.10.77/27"), hostsIn(27)]).toEqual(["192.168.10.64/27", "192.168.10.95", 30]);
    expect([nameOf(subnetOf("172.16.40.5/20")), last("172.16.40.5/20")]).toEqual(["172.16.32.0/20", "172.16.47.255"]);
    expect([maskOf(24), maskOf(26), maskOf(27), maskOf(20), maskOf(21), maskOf(12)]).toEqual(["255.255.255.0", "255.255.255.192", "255.255.255.224", "255.255.240.0", "255.255.248.0", "255.240.0.0"]);
    expect([24, 25, 26, 27, 28, 29, 30, 23, 22].map(hostsIn)).toEqual([254, 126, 62, 30, 14, 6, 2, 510, 1022]);
    expect([100, 50, 20, 10].map((n) => smallestFor(n))).toEqual([25, 26, 27, 28]);
    expect(planWorks("192.168.20.0/25 192.168.20.128/26 192.168.20.192/27 192.168.20.224/28", [100, 50, 20, 10])).toBe(true);
    expect([last("192.168.20.0/25"), last("192.168.20.128/26"), last("192.168.20.192/27"), last("192.168.20.224/28")].map((a) => a.split(".")[3])).toEqual(["127", "191", "223", "239"]);
    expect(last("172.16.0.0/12")).toBe("172.31.255.255");
    expect(last("10.0.0.0/22")).toBe("10.0.3.255");
    const table = [{ to: "default", via: "1" }, { to: "10.1.10.0/24", via: "link" }, { to: "10.2.0.0/16", via: "2" }, { to: "10.2.30.0/24", via: "3" }];
    expect(["10.2.30.7", "10.2.99.7", "8.8.8.8"].map((a) => routeTo(table, a)!.via)).toEqual(["3", "2", "1"]);
    expect(last("10.8.4.0/22")).toBe("10.8.7.255");
    // TCP: 64 KB at 100 ms, what fills 100 megabits per second at 100 ms, and the backup in the quiz.
    expect(Math.round((65_536 * 8) / 0.1 / 1e6)).toBe(5);
    expect([(100e6 * 0.1) / 8, (40e6 * 0.12) / 8, (1000e6 * 0.12) / 8]).toEqual([1.25e6, 600e3, 15e6]);
    // What is left in a cloud subnet, and the counter in the lesson on monitoring.
    expect([2 ** 8 - 5, 2 ** 4 - 5]).toEqual([251, 11]);
    expect(((4_600_000_000 - 4_000_000_000) * 8) / 60 / 1e6).toBe(80);
    expect([2 ** (64 - 56), 2 ** (64 - 48)]).toEqual([256, 65_536]);
  });

  it("writes each subnet with its first address, unless it is the address of a device", () => {
    const texts = [...itemsOf(networking).flatMap((i) => [...i.body, ...i.questions.flatMap((q) => [q.prompt, q.explanation, ...(q.kind === "choice" ? [q.choices[q.answer]!] : q.kind === "command" ? [...q.accept, q.output] : [q.sampleAnswer])])]), ...(networking.labs ?? []).flatMap((l) => [...l.task, ...l.recap])];
    const found = new Set(texts.flatMap((t) => [...t.matchAll(/(?<![\d.])(\d+\.\d+\.\d+\.\d+\/\d+)/g)].map((m) => m[1]!)));
    expect([...found].filter((s) => nameOf(subnetOf(s)) !== s).sort()).toEqual(DEVICES);
  });
});

/** Addresses of devices that are written with their prefix. */
const DEVICES = [
  "10.0.5.9/22", "10.0.7.200/22", "10.20.30.200/26", "10.3.4.120/25", "10.3.4.130/25", "10.4.7.20/16", "10.9.0.1/30", "127.0.0.1/8", "172.16.40.5/20", "172.20.37.200/21",
  "192.168.1.20/24", "192.168.10.5/24", "192.168.10.77/27", "192.168.20.15/24",
].sort();

describe("the calculator", () => {
  it("agrees with the slow way: writing out all 32 bits", () => {
    const bits = (address: string) => address.split(".").map((p) => Number(p).toString(2).padStart(8, "0")).join("");
    for (let i = 0; i < 400; i++) {
      const [at, prefix] = [(i * 2_654_435_761) % 2 ** 32, 1 + (i % 32)];
      const s = subnetOf(`${textOf(at)}/${prefix}`);
      const net = bits(textOf(at)).slice(0, prefix);
      expect(bits(textOf(s.first))).toBe(net.padEnd(32, "0"));
      expect(bits(textOf(s.last))).toBe(net.padEnd(32, "1"));
      expect(bits(maskOf(prefix))).toBe("1".repeat(prefix).padEnd(32, "0"));
    }
  });
  it("knows what is no address", () => {
    for (const bad of ["1.2.3", "1.2.3.256", "1.2.3.4.5", "01.2.3.4", "a.b.c.d", ""]) expect(addressOf(bad)).toBeNull();
    expect(() => subnetOf("10.0.0.0/33")).toThrow();
  });
  it("takes the route with the longest prefix", () => {
    const routes = [{ to: "default", via: "a" }, { to: "10.0.0.0/8", via: "b" }, { to: "10.2.0.0/16", via: "c" }];
    expect(["10.2.3.4", "10.3.3.4", "8.8.8.8"].map((a) => routeTo(routes, a)!.via)).toEqual(["c", "b", "a"]);
    expect(routeTo(routes.slice(1), "8.8.8.8")).toBeNull();
  });
});
