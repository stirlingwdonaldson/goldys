import { RiAlertLine, RiErrorWarningLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

export type TrustNoteKind = "partial" | "conflict";

const ICONS = { partial: RiErrorWarningLine, conflict: RiAlertLine } as const;
const PREFIX = { partial: "Partial", conflict: "Conflict" } as const;

export function TrustNote({ kind, children, className }: {
  kind: TrustNoteKind;
  children: React.ReactNode;
  className?: string;
}) {
  const Icon = ICONS[kind];
  return (
    <p className={cn("flex items-start gap-1.5 text-xs text-caution", className)}>
      <Icon aria-hidden className="mt-px size-3.5 shrink-0" />
      <span><span className="sr-only">{PREFIX[kind]}: </span>{children}</span>
    </p>
  );
}
