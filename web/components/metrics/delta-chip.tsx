import { cn } from "@/lib/utils";
import type { Delta, Direction, Tone } from "./delta";

const ARROWS: Record<Direction, string> = { up: "▲", down: "▼", flat: "●" };
const TONES: Record<Tone, string> = {
  good: "bg-good/12 text-good",
  bad: "bg-bad/12 text-bad",
  neutral: "bg-muted text-foreground",
};

export function DeltaChip({ delta, size = "default", className }: {
  delta: Delta;
  size?: "sm" | "default";
  className?: string;
}) {
  return (
    <span data-tone={delta.tone} className={cn("inline-flex w-fit shrink-0 items-center gap-1 rounded-full font-medium whitespace-nowrap",
      size === "sm" ? "h-5 px-1.5 text-xs" : "h-6 px-2 text-sm", TONES[delta.tone], className)}>
      <span aria-hidden className={size === "sm" ? "text-[0.6rem]" : "text-[0.65rem]"}>{ARROWS[delta.direction]}</span>
      {delta.amount ? <span>{delta.amount}</span> : null}
      <span>{delta.word}</span>
    </span>
  );
}
