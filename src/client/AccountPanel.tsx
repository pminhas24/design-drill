import { useEffect, useRef } from "react";
import { AiSetting } from "./AiHelp.js";
import { WHAT } from "./HomeScreen.js";
import { useUpdate } from "./offline.js";
import type { Account, Notice } from "./useAccount.js";

export function AccountPanel({ account }: { account: Account }) {
  const { status, required, signedIn, busy, notice, usage } = account;
  const update = useUpdate();
  if (!status) {
    if (!required) return null;
    return (
      <section className="account">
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
    <section className="account" aria-label="Account">
      {notice && <Message key={notice.text} notice={notice} still={required} />}
      {signedIn ? (
        <p>{status.handle ? `Signed in with publik as @${status.handle}.` : "Signed in with publik."}</p>
      ) : (
        <p>
          {required && <span className="what">{WHAT}</span>}
          {required
            ? `Sign in with publik to open Design Drill. ${status.sync ? "Your progress is saved to your account, so your phone and laptop match." : "Your progress stays in this browser."}`
            : `Sign-in is optional. ${status.sync ? "Sign in to save your progress to your account, so your phone and laptop match." : "The drill works without it, and your progress stays in this browser either way."}`}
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
      {signedIn && <AiSetting />}
      {update && (
        <div>
          <p>A new version of Design Drill is ready. It starts the next time you open the app.</p>
          <button onClick={update}>Start it now</button>
        </div>
      )}
      {usage !== null && (
        <>
          <label className="check">
            <input type="checkbox" checked={usage} disabled={busy} onChange={(e) => account.setUsage(e.target.checked)} />
            Share usage counts with publik
          </label>
          <p className="muted">
            While you are signed in, Design Drill tells publik that you opened the app and that it is still open. These
            counts never include your questions, answers or results.
          </p>
        </>
      )}
    </section>
  );
}

/** `still`: do not scroll. After a required sign-in the drill opens at its top, and this message is at the bottom. */
function Message({ notice, still }: { notice: Notice; still: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice.focus) ref.current?.focus({ preventScroll: still });
  }, [notice, still]);
  return (
    <p ref={ref} tabIndex={-1} role="status">
      {notice.text}
    </p>
  );
}
