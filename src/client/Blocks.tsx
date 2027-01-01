import type { Block } from "../content/courses/types.js";
import { MARKS } from "../content/marks.js";

/** A lesson's text. The format is described at `Block`. */
export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose">
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  if (block.startsWith("```")) {
    // Long lines scroll sideways, so the box must be reachable by keyboard.
    return (
      <pre tabIndex={0}>
        <code>{block.slice(4, -4)}</code>
      </pre>
    );
  }
  if (block.startsWith("## ")) return <h3>{block.slice(3)}</h3>;
  if (block.startsWith("> ")) return <p className="note"><Inline text={block.slice(2)} /></p>;
  if (block.startsWith("- ")) return <ul>{items(block)}</ul>;
  if (block.startsWith("1. ")) return <ol>{items(block)}</ol>;
  return <p><Inline text={block} /></p>;
}

const items = (block: string) => block.split("\n").map((line, i) => <li key={i}><Inline text={line.replace(/^(- |\d+\. )/, "")} /></li>);

/** Keeps short words of a command, such as "-q", from being broken at their dash at the end of a line. */
const whole = (code: string) =>
  code.split(/(\s+)/).map((word, i) => (word.includes("-") && word.length <= 24 ? <span key={i} className="whole">{word}</span> : word));

/** Text with `code`, **bold** and *emphasis*, as used in lessons and questions. */
export function Inline({ text }: { text: string }) {
  return text.split(MARKS).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("`")) return <code key={i}>{whole(part.slice(1, -1))}</code>;
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <em key={i}>{part.slice(1, -1)}</em>;
  });
}
