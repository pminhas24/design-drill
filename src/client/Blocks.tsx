import type { Block } from "../content/courses/types.js";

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
  if (block.startsWith("> ")) return <p className="note">{inline(block.slice(2))}</p>;
  if (block.startsWith("- ")) return <ul>{items(block)}</ul>;
  if (block.startsWith("1. ")) return <ol>{items(block)}</ol>;
  return <p>{inline(block)}</p>;
}

const items = (block: string) => block.split("\n").map((line, i) => <li key={i}>{inline(line.replace(/^(- |\d+\. )/, ""))}</li>);

/** `code` and **bold**. */
const inline = (text: string) =>
  text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
