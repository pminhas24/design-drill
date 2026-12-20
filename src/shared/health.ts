export type Health = { ok: true; app: "design-drill"; version: string };

export function health(version: string): Health {
  return { ok: true, app: "design-drill", version };
}
