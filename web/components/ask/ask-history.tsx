"use client";

import { RiChatHistoryLine } from "@remixicon/react";
import Link from "next/link";
import { useState } from "react";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { AskThreadSummary } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { dayLabel, venueToday } from "@/lib/url-state/period";

export function AskHistory({ threads, status, current }: {
  threads: readonly (AskThreadSummary & { href: string })[];
  status: SectionStatus;
  current: string | null;
}) {
  const [open, setOpen] = useState(false);
  const sorted = [...threads].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const shown: SectionStatus = status.kind === "ready" && !sorted.length ? { kind: "empty", message: "No saved conversations yet." } : status;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" />}>
        <RiChatHistoryLine data-icon="inline-start" />History
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[min(28rem,var(--available-height))] w-80 max-w-[calc(100vw-2rem)] gap-1 p-1.5">
        <PopoverTitle className="sr-only">Conversation history</PopoverTitle>
        {shown.kind === "ready" ? (
          <nav aria-label="Conversation history" className="min-h-0 overflow-y-auto">
            <ul className="flex flex-col">
              {sorted.map(thread => (
                <li key={thread.id}>
                  <Link href={thread.href} onClick={() => setOpen(false)} aria-current={thread.id === current ? "page" : undefined}
                    className={cn("flex items-baseline justify-between gap-3 rounded-md px-2.5 py-2 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none",
                      thread.id === current && "bg-muted")}>
                    <span className="truncate font-medium">{thread.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{dayLabel(venueToday(new Date(thread.updatedAt)))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : <SectionStatusView status={shown} />}
      </PopoverContent>
    </Popover>
  );
}
