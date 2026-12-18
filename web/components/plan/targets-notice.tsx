import { Notice, type NoticeTone } from "@/components/states/notice";
import type { TargetsResult } from "@/lib/url-state/parsers";

const MESSAGES: Record<TargetsResult, { text: string; tone: NoticeTone }> = {
  saved: { text: "Saved. The weeks after it keep their values.", tone: "good" },
  filled: { text: "Filled.", tone: "good" },
  filledSome: { text: "Filled, except weeks with a missing day of sales last year. Those kept their values.", tone: "caution" },
  invalid: { text: "Nothing saved. Check the numbers, and that a band's minimum isn't above its maximum.", tone: "bad" },
  denied: { text: "Nothing saved. Only an owner can change targets.", tone: "bad" },
  failed: { text: "Nothing saved. The server couldn't be reached; try again.", tone: "bad" },
};

export function TargetsNotice({ result, className }: { result: TargetsResult | null; className?: string }) {
  if (!result) return null;
  const { text, tone } = MESSAGES[result];
  return <Notice tone={tone} className={className}>{text}</Notice>;
}
