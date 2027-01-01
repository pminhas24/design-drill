import { useState, type ReactNode } from "react";
import { QUESTIONS } from "../content/questions.js";
import { topicLabel, type Question, type Topic } from "../content/types.js";
import { dayKeyOf, pickPractice, recordPractice, type DayKey, type OpenQuestion, type Picked, type Progress } from "../shared/daily.js";
import { topicResults } from "../shared/stats.js";
import { useLook } from "./look.js";
import { QuestionCard } from "./QuestionCard.js";
import { topicStyle } from "./topicColors.js";
import { useFocusOnMount } from "./useFocusOnMount.js";

type Props = { progress: Progress; onChange: (edit: (p: Progress) => Progress) => void; onLeave: () => void };

/** One round of extra practice. Only the answers are saved, as they are given; the round itself ends with the page. */
type Round = { topic: Topic | null; day: DayKey; question: Question; open?: OpenQuestion; asked: string[]; answered: number; right: number };

export function PracticeScreen({ progress, onChange, onLeave }: Props) {
  const [round, setRound] = useState<Round | null>(null);
  const [stopped, setStopped] = useState<{ answered: number; right: number } | null>(null);

  const ask = (topic: Topic | null, from: Pick<Round, "asked" | "answered" | "right">) => {
    const day = dayKeyOf(new Date());
    const question = pickPractice(topic ? QUESTIONS.filter((q) => q.topic === topic) : QUESTIONS, progress, day, from.asked);
    setRound(question && { ...from, topic, day, question, open: undefined });
  };

  if (!round) {
    return <TopicPicker progress={progress} stopped={stopped} onPick={(topic) => ask(topic, { asked: [], answered: 0, right: 0 })} onLeave={onLeave} />;
  }

  const { question, topic, open } = round;
  const onAnswer = (id: string, correct: boolean, pick?: Picked) => {
    onChange((p) => recordPractice(p, id, correct, dayKeyOf(new Date()), undefined, pick?.spot));
    const next = {
      asked: [...round.asked.filter((x) => x !== id), id],
      answered: round.answered + 1,
      right: round.right + (correct ? 1 : 0),
    };
    if (!pick) ask(topic, next);
    else setRound({ ...round, ...next, open: { id, picked: pick.picked, order: pick.order } });
  };
  // Clearing a question that has been answered means the person pressed Next.
  const onOpen = (next: OpenQuestion | undefined) => (next ? setRound({ ...round, open: next }) : ask(topic, round));
  const number = open?.picked === undefined ? round.answered + 1 : round.answered;

  return (
    <Asking question={question}>
      <QuestionCard
        key={number}
        question={question}
        day={round.day}
        last={progress.attempts[question.id]}
        where={`Extra question ${number}, ${topicLabel(question.topic)}`}
        open={open}
        onAnswer={onAnswer}
        onOpen={onOpen}
      >
        <div className="bar">
          <span>{topic ? `Practicing ${topicLabel(topic)}` : "Practicing all topics"}</span>
          <button
            onClick={() => {
              setStopped(round.answered > 0 ? { answered: round.answered, right: round.right } : null);
              setRound(null);
            }}
          >
            Stop or change topic
          </button>
        </div>
      </QuestionCard>
    </Asking>
  );
}

function Asking({ question, children }: { question: Question; children: ReactNode }) {
  useLook("question", "practice", topicStyle(question.topic));
  return children;
}

type PickerProps = { progress: Progress; stopped: { answered: number; right: number } | null; onPick: (topic: Topic | null) => void; onLeave: () => void };

function TopicPicker({ progress, stopped, onPick, onLeave }: PickerProps) {
  useLook("practice");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  return (
    <section className="column body page">
      <h2 ref={heading} tabIndex={-1}>
        {stopped ? `${stopped.right} of ${stopped.answered} right` : "Keep practicing"}
      </h2>
      <p>
        As many questions as you like. They count toward your topic results and bring back what you miss, and your streak stays
        as it is.
      </p>
      <ul className="picker">
        <li>
          <button className="primary" onClick={() => onPick(null)}>
            All topics
          </button>
        </li>
        {topicResults(QUESTIONS, progress).map((t) => (
          <li key={t.topic} style={topicStyle(t.topic)}>
            <button onClick={() => onPick(t.topic)}>
              <span className="swatch" />
              <span className="name">{topicLabel(t.topic)}</span>
              <span className="muted">{t.answered === 0 ? "New" : `${t.right} of ${t.total} right`}</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="link" onClick={onLeave}>
        Back to today's result
      </button>
    </section>
  );
}
