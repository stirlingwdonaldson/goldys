import { RiCheckLine, RiErrorWarningLine, RiInformationLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

export type NoticeTone = "good" | "info" | "caution" | "bad";

const TONES: Record<NoticeTone, { icon: typeof RiCheckLine; className: string }> = {
  good: { icon: RiCheckLine, className: "text-good" },
  info: { icon: RiInformationLine, className: "text-muted-foreground" },
  caution: { icon: RiErrorWarningLine, className: "text-caution" },
  bad: { icon: RiErrorWarningLine, className: "text-bad" },
};

export function Notice({ tone, children, className }: { tone: NoticeTone; children: React.ReactNode; className?: string }) {
  const { icon: Icon, className: toneClass } = TONES[tone];
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={cn("flex items-start gap-1.5 text-sm", toneClass, className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
