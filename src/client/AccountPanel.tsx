import { useEffect, useRef } from "react";
import type { Account, Notice } from "./useAccount.js";

export function AccountPanel({ account }: { account: Account }) {
  const { status, required, signedIn, busy, notice, usage } = account;
  if (!status) {
    if (!required) return null;
    return (
      <section className="card account">
        {account.failed ? (
          <>
            <p role="alert">Design Drill could not check your sign-in. Check your connection.</p>
            <button onClick={() => void account.refresh()}>Retry</button>
          </>
        ) : (
          <p>Checking your sign-in…</p>
        )}
      </section>
    );
  }
  return (
    <section className="card account" aria-label="Account">
      {notice && <Message key={notice.text} notice={notice} />}
      {signedIn ? (
        <p>{status.handle ? `Signed in with publik as @${status.handle}.` : "Signed in with publik."}</p>
      ) : (
        <p>
          {required
            ? "Sign in with publik to open Design Drill. Your progress stays in this browser."
            : "Sign-in is optional. The drill works without it, and your progress stays in this browser either way."}
        </p>
      )}
      {signedIn ? (
        <button disabled={busy} onClick={() => void account.signOut()}>
          Sign out
        </button>
      ) : (
        <button className={required ? "primary" : undefined} disabled={busy} onClick={() => void account.signIn()}>
          Sign in with publik
        </button>
      )}
      {usage !== null && (
        <>
          <label className="check">
            <input type="checkbox" checked={usage} disabled={busy} onChange={(e) => account.setUsage(e.target.checked)} />
            Share usage counts with publik
          </label>
          <p className="muted">
            While you are signed in, Design Drill tells publik that you opened the app and that it is still open. It never
            sends your questions, answers or results.
          </p>
        </>
      )}
    </section>
  );
}

function Message({ notice }: { notice: Notice }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice.focus) ref.current?.focus();
  }, [notice]);
  return (
    <p ref={ref} tabIndex={-1} role="status">
      {notice.text}
    </p>
  );
}
