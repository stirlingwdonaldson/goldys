import { RiCheckLine } from "@remixicon/react";
import { StatusBadge } from "@/components/states/status-badge";
import type { SourceState } from "@/lib/data/sources";

export function SourceStateBadge({ state }: { state: SourceState }) {
  switch (state) {
    case "signIn":
      return <StatusBadge status="outOfBand" label="Needs you to sign in" />;
    case "failing":
      return <StatusBadge status="outOfBand" label="Not delivering" />;
    case "gaps":
      return <StatusBadge status="partial" label="Days missing" />;
    case "held":
      return <StatusBadge status="conflict" label="Held for a check" />;
    case "late":
      return <StatusBadge status="partial" label="Late" />;
    case "nothing":
      return <StatusBadge status="missing" label="Nothing received" />;
    case "ok":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <RiCheckLine aria-hidden className="size-3.5 text-good" />
          Up to date
        </span>
      );
  }
}
