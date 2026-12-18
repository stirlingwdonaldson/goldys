import { RiChatHistoryLine } from "@remixicon/react";
import Link from "next/link";
import { SectionCard } from "@/components/layout/section-card";
import type { SectionStatus } from "@/components/states/section-status";
import type { AskThreadSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { dayLabel, venueToday } from "@/lib/url-state/period";

export function AskHistory({ threads, status, current, hrefFor, className }: {
  threads: readonly AskThreadSummary[];
  status: SectionStatus;
  current: string | null;
  hrefFor: (threadId: string) => string;
  className?: string;
}) {
  const sorted = [...threads].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className={cn("flex min-h-0 flex-col overflow-y-auto rounded-xl", className)}>
      <SectionCard title="History" status={status.kind === "ready" && !sorted.length ? { kind: "empty", message: "No saved conversations yet." } : status} flush>
        <nav aria-label="Conversation history">
          <ul className="flex flex-col">
            {sorted.map(thread => (
              <li key={thread.id}>
                <Link href={hrefFor(thread.id)} aria-current={thread.id === current ? "page" : undefined}
                  className={cn("flex flex-col gap-0.5 px-(--card-spacing) py-2 text-sm hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
                    thread.id === current && "bg-muted")}>
                  <span className="flex items-center gap-1.5 font-medium">
                    <RiChatHistoryLine aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{thread.title}</span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{dayLabel(venueToday(new Date(thread.updatedAt)))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </SectionCard>
    </div>
  );
}
