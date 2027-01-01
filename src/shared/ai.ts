/** The most of a written answer that is sent for feedback, in characters. */
export const MAX_ANSWER = 4000;

/** Companies whose key a person can use in place of their publik credit. */
export const KEY_HOLDERS = { openai: "OpenAI", openrouter: "OpenRouter" } as const;
export type KeyHolder = keyof typeof KEY_HOLDERS;
/** A person's own key. It stays in their browser and goes along with each request. The server does not keep it. */
export type OwnKey = { holder: KeyHolder; key: string };

export const isOwnKey = (v: unknown): v is OwnKey => {
  const own = v as Partial<OwnKey> | null;
  return typeof own === "object" && own !== null && Object.hasOwn(KEY_HOLDERS, own.holder ?? "") && typeof own.key === "string" && /^[\x21-\x7e]{20,300}$/.test(own.key);
};

/** The question itself is not sent along: the server has it. */
export type AiRequest =
  /** `picked`: multiple choice, an index into the question's own `choices`. */
  | { kind: "explain"; id: string; picked?: number; own?: OwnKey }
  | { kind: "feedback"; id: string; text: string; own?: OwnKey };

export type Judged = { good: string; missing: string; improve: string };

export type AiAnswer =
  | { state: "ok"; kind: "explain"; text: string }
  | { state: "ok"; kind: "feedback"; feedback: Judged }
  /** publik's own words for a person without credit, and why this app needs any. */
  | { state: "no_credit"; message: string; why: string | null; features: string[] }
  /** publik's own words when a plan's or a day's amount is used up. */
  | { state: "used_up"; message: string }
  /** The person's own key was refused, or has no credit left. */
  | { state: "key_refused" | "key_used_up" }
  | { state: "signed_out" | "too_many" | "bad_request" | "failed" };

/** Where a person without credit can get a plan. `insideUrl` opens in publik's frame over the page. */
export type PlanAnswer = { insideUrl: string | null; url: string | null; scriptUrl: string };
