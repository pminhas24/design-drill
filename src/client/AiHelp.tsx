import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { QuestionBody } from "../content/types.js";
import { isOwnKey, KEY_HOLDERS, MAX_ANSWER, type AiAnswer, type AiRequest, type KeyHolder, type PlanAnswer } from "../shared/ai.js";
import { Inline } from "./Blocks.js";
import { saveOwnKey, useOwnKey } from "./ownKey.js";
import { loadPublik } from "./publikFrame.js";

/** Whether this person can ask the AI: they are signed in with publik. Everyone else sees none of it. */
export const AiContext = createContext(false);

type Props = {
  question: QuestionBody;
  /** Multiple choice: what the person picked, as an index into the question's own `choices`. */
  picked?: number;
  /** What the person wrote, for a question that can get feedback. */
  written?: string;
};
type Kind = AiRequest["kind"];
type Done = Partial<Record<Kind, Extract<AiAnswer, { state: "ok" }>>>;

const SAY: Record<Exclude<AiAnswer["state"], "ok" | "no_credit" | "used_up">, string> = {
  failed: "The AI did not answer. It needs a connection. Try again in a moment.",
  too_many: "That was a lot of questions for the AI. Wait 10 minutes, then try again.",
  signed_out: "Sign in with publik again to ask the AI.",
  bad_request: "This question cannot be sent to the AI.",
  key_refused: "Your key was not accepted. Check it, or use your publik credit instead.",
  key_used_up: "Your key has no credit left, or has made too many requests.",
};

/** Help from an AI with the question on screen. It never touches the score, the review dates or the streak. */
export function AiHelp(props: Props) {
  return useContext(AiContext) ? <Help {...props} /> : null;
}

function Help({ question, picked, written }: Props) {
  const own = useOwnKey();
  const [done, setDone] = useState<Done>({});
  const [busy, setBusy] = useState<Kind | null>(null);
  const [problem, setProblem] = useState<Exclude<AiAnswer, { state: "ok" }> | null>(null);
  const [newest, setNewest] = useState<Kind | null>(null);

  const send = async (kind: Kind) => {
    setBusy(kind);
    setProblem(null);
    const answer = await ask({ id: question.id, ...(kind === "explain" ? { kind, picked } : { kind, text: written! }), ...(own && { own }) });
    setBusy(null);
    if (answer.state !== "ok") return setProblem(answer);
    setDone((d) => ({ ...d, [answer.kind]: answer }));
    setNewest(kind);
  };

  const canJudge = written !== undefined && written.trim() !== "";
  const tooLong = canJudge && written.length > MAX_ANSWER;
  const explain = !done.explain;
  const judge = canJudge && !tooLong && !done.feedback;
  const to = own ? `${KEY_HOLDERS[own.holder]} with your own key` : "publik, which passes it to an AI company and uses your publik credit";
  const goes = [
    explain && `**Explain it another way** sends this question, ${picked === undefined ? "its answer and its explanation" : "its answer, its explanation and your pick"}`,
    judge && `**Get feedback** sends this question, what a good answer covers and what you wrote`,
  ].filter(Boolean);

  return (
    <section className="ai" aria-label="Help from AI">
      {done.feedback?.kind === "feedback" && (
        <Reply title="AI feedback" focus={newest === "feedback"}>
          <dl>
            <dt>What was good</dt>
            <dd><Inline text={done.feedback.feedback.good} /></dd>
            <dt>What was missing</dt>
            <dd><Inline text={done.feedback.feedback.missing} /></dd>
            <dt>One thing to improve</dt>
            <dd><Inline text={done.feedback.feedback.improve} /></dd>
          </dl>
        </Reply>
      )}
      {done.explain?.kind === "explain" && (
        <Reply title="AI explanation" focus={newest === "explain"}>
          {done.explain.text.split(/\n\s*\n/).map((p, i) => <p key={i}><Inline text={p} /></p>)}
        </Reply>
      )}
      {(explain || judge) && (
        <div className="row">
          {judge && (
            <button disabled={busy !== null} onClick={() => void send("feedback")}>
              {busy === "feedback" ? "Reading your answer…" : "Get feedback"}
            </button>
          )}
          {explain && (
            <button disabled={busy !== null} onClick={() => void send("explain")}>
              {busy === "explain" ? "Explaining…" : "Explain it another way"}
            </button>
          )}
        </div>
      )}
      {tooLong && <p className="small">{`Feedback works for answers of up to ${MAX_ANSWER.toLocaleString("en")} characters. Yours has ${written.length.toLocaleString("en")}.`}</p>}
      <div role="status">{problem && <Problem answer={problem} />}</div>
      {goes.length > 0 && <p className="small"><Inline text={`${goes.join(". ")} to ${to}. Nothing is sent until you press a button.`} /></p>}
    </section>
  );
}

function Reply({ title, focus, children }: { title: string; focus: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that was pressed is gone. From here Enter and the number keys do what they do on the question again.
  useEffect(() => {
    if (focus) heading.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <div className="reply">
      <h3 ref={heading} tabIndex={-1}>{title}</h3>
      {children}
      <p className="small">Written by AI, so it can be wrong. It does not change your score or your streak.</p>
    </div>
  );
}

function Problem({ answer }: { answer: Exclude<AiAnswer, { state: "ok" }> }) {
  const [choosing, setChoosing] = useState(false);
  const own = useOwnKey();
  if (answer.state !== "no_credit") {
    const text = answer.state === "used_up" ? answer.message : SAY[answer.state];
    return (
      <div className="confirm">
        <p>{text}</p>
        {own && answer.state.startsWith("key_") && <button onClick={() => saveOwnKey(null)}>Use my publik credit</button>}
      </div>
    );
  }
  if (own) return <div className="confirm"><p>{`AI help now uses your ${KEY_HOLDERS[own.holder]} key. Press the button again.`}</p></div>;
  return (
    <div className="confirm">
      {answer.why && <p>{`Why you may need credit: ${answer.why}`}</p>}
      {answer.features.length > 0 && (
        <>
          <p>Credit powers these features:</p>
          <ul>{answer.features.map((f) => <li key={f}>{f}</li>)}</ul>
        </>
      )}
      <p>{answer.message}</p>
      <div className="row">
        <PlanButton />
        {!choosing && <button onClick={() => setChoosing(true)}>Use my own key</button>}
      </div>
      {choosing && <KeyForm onDone={() => setChoosing(false)} />}
      <p className="small">Lessons, questions and the drill work without it.</p>
    </div>
  );
}

/** publik's plans, in publik's frame over the page. */
function PlanButton() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const open = async () => {
    setBusy(true);
    setNote("");
    try {
      // Read at the press: the address is good for half an hour only.
      const res = await fetch("/api/ai/plan");
      const plan = (await res.json()) as PlanAnswer;
      const publik = plan.insideUrl ? await loadPublik(plan.scriptUrl).catch(() => null) : null;
      if (publik) {
        await publik.signIn({ embedUrl: plan.insideUrl! });
        setNote("If you now have credit, press the button for help again.");
      } else if (plan.url) location.assign(plan.url);
      else throw new Error("no address");
    } catch {
      setNote("Could not open publik's plans. Try again.");
    }
    setBusy(false);
  };
  return (
    <>
      <button className="primary" disabled={busy} onClick={() => void open()}>Get a plan</button>
      {note && <p className="note-line">{note}</p>}
    </>
  );
}

function KeyForm({ onDone }: { onDone: () => void }) {
  const [holder, setHolder] = useState<KeyHolder>("openai");
  const [key, setKey] = useState("");
  const [wrong, setWrong] = useState(false);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const own = { holder, key: key.trim() };
    if (!isOwnKey(own)) return setWrong(true);
    saveOwnKey(own);
    onDone();
  };
  return (
    <form className="own-key" onSubmit={save}>
      <label>
        Company
        <select value={holder} onChange={(e) => setHolder(e.target.value as KeyHolder)}>
          {Object.entries(KEY_HOLDERS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label>
        API key
        <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => (setKey(e.target.value), setWrong(false))} />
      </label>
      {wrong && <p role="alert">This does not look like an API key.</p>}
      <button type="submit">Save key</button>
      <p className="small">
        The key stays in this browser until you remove it or sign out. Design Drill's server passes it on with each request and does
        not keep it. That company charges you for what you use.
      </p>
    </form>
  );
}

/** In the account area: what pays for AI help, and the way to change it. */
export function AiSetting() {
  const own = useOwnKey();
  const [choosing, setChoosing] = useState(false);
  return (
    <div className="ai-setting">
      <p>{own ? `AI help uses your own ${KEY_HOLDERS[own.holder]} key.` : "AI help uses your publik credit, and only when you press a button for it."}</p>
      {own ? (
        <button onClick={() => saveOwnKey(null)}>Remove my key</button>
      ) : choosing ? (
        <KeyForm onDone={() => setChoosing(false)} />
      ) : (
        <button onClick={() => setChoosing(true)}>Use my own key</button>
      )}
    </div>
  );
}

async function ask(request: AiRequest): Promise<AiAnswer> {
  try {
    const res = await fetch("/api/ai/help", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) });
    const answer = (await res.json()) as AiAnswer;
    return typeof answer.state === "string" ? answer : { state: "failed" };
  } catch {
    return { state: "failed" };
  }
}
