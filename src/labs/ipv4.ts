/** Arithmetic with IPv4 addresses, for the labs and for the check of every subnet answer in the Networking course. */

/** An address as a number. Null when it is none. */
export function addressOf(text: string): number | null {
  const parts = text.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255)) return null;
  return parts.reduce((sum, p) => sum * 256 + Number(p), 0);
}
export const textOf = (address: number): string => [24, 16, 8, 0].map((by) => Math.floor(address / 2 ** by) % 256).join(".");

export type Subnet = { first: number; last: number; prefix: number };

/** The subnet in which an address with a prefix lies, such as "192.168.10.77/27". */
export function subnetOf(text: string): Subnet {
  const [address, length] = text.split("/");
  const [at, prefix] = [addressOf(address!), Number(length)];
  if (at === null || !/^\d+$/.test(length ?? "") || prefix > 32) throw new Error(`not a subnet: ${text}`);
  const size = 2 ** (32 - prefix);
  const first = at - (at % size);
  return { first, last: first + size - 1, prefix };
}
export const nameOf = (s: Subnet): string => `${textOf(s.first)}/${s.prefix}`;
/** How many devices can have an address in it. The first and the last address are reserved, except in a /31 and a /32. */
export const hostsIn = (prefix: number): number => (prefix >= 31 ? 2 ** (32 - prefix) : 2 ** (32 - prefix) - 2);
export const maskOf = (prefix: number): string => textOf(2 ** 32 - 2 ** (32 - prefix));
export const has = (s: Subnet, address: string): boolean => {
  const at = addressOf(address);
  return at !== null && at >= s.first && at <= s.last;
};
export const overlap = (a: Subnet, b: Subnet): boolean => a.first <= b.last && b.first <= a.last;
/** The smallest prefix that holds all of these subnets. */
export function summaryOf(subnets: Subnet[]): Subnet {
  const [first, last] = [Math.min(...subnets.map((s) => s.first)), Math.max(...subnets.map((s) => s.last))];
  for (let prefix = 32; ; prefix--) {
    const s = subnetOf(`${textOf(first)}/${prefix}`);
    if (s.last >= last) return s;
  }
}
/** The route with the longest prefix that holds the address, as a router chooses it. "default" is 0.0.0.0/0. */
export function routeTo<R extends { to: string }>(routes: R[], address: string): R | null {
  const fits = routes.map((r) => ({ r, s: subnetOf(r.to === "default" ? "0.0.0.0/0" : r.to) })).filter(({ s }) => has(s, address));
  return fits.sort((a, b) => b.s.prefix - a.s.prefix)[0]?.r ?? null;
}
