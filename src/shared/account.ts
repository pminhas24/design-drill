/** What the browser is told about the publik sign-in. It never includes the publik key. */
export type AccountStatus =
  | { enabled: false }
  | {
      enabled: true;
      /** True when the drill opens only after signing in. */
      required: boolean;
      /** "expired": publik rejected the key or says the person is no longer linked, so the session has just ended. "unreachable": a sign-in was started, but publik does not answer. */
      state: "signed_out" | "signed_in" | "expired" | "unreachable";
      handle: string | null;
      /** Whether this person shares usage counts. Null when counting is off for the whole server. */
      usage: boolean | null;
      /** Whether this server saves progress to the accounts of signed-in people. */
      sync: boolean;
    };

export type SignInStart =
  | { state: "sign_in"; embedUrl: string; claimUrl: string; scriptUrl: string }
  | { state: "signed_in" }
  | { state: "unreachable" }
  /** Sent with status 429: too many attempts from one address. */
  | { state: "too_many" };
