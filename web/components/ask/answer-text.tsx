import { Fragment } from "react";

export type AnswerBlock = { kind: "paragraph"; text: string } | { kind: "list"; items: string[] };

const BULLET = /^\s*[-*•]\s+/;

export function answerBlocks(text: string): AnswerBlock[] {
  return text.split(/\n\s*\n/).map(block => block.trim()).filter(Boolean).flatMap(block => {
    const lines = block.split("\n");
    if (lines.every(line => BULLET.test(line))) return [{ kind: "list" as const, items: lines.map(line => line.replace(BULLET, "")) }];
    const intro = lines.findIndex(line => BULLET.test(line));
    if (intro > 0 && lines.slice(intro).every(line => BULLET.test(line))) {
      return [
        { kind: "paragraph" as const, text: lines.slice(0, intro).join("\n") },
        { kind: "list" as const, items: lines.slice(intro).map(line => line.replace(BULLET, "")) },
      ];
    }
    return [{ kind: "paragraph" as const, text: block }];
  });
}

function Inline({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>
      : <Fragment key={index}>{part}</Fragment>);
}

export function AnswerText({ text }: { text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm leading-relaxed tabular-nums wrap-break-word">
      {answerBlocks(text).map((block, index) => block.kind === "list" ? (
        <ul key={index} className="flex list-disc flex-col gap-1 pl-5">
          {block.items.map((item, itemIndex) => <li key={itemIndex}><Inline text={item} /></li>)}
        </ul>
      ) : (
        <p key={index} className="whitespace-pre-line"><Inline text={block.text} /></p>
      ))}
    </div>
  );
}
