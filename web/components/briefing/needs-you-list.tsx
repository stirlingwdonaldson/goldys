"use client";

import { RiArrowRightLine } from "@remixicon/react";
import Link from "next/link";
import { DeltaChip } from "@/components/metrics/delta-chip";
import type { Delta } from "@/components/metrics/delta";
import { EmptyState } from "@/components/states/empty-state";
import { useNeedsYouExpanded } from "@/lib/url-state/hooks";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface NeedsYouItem {
  id: string;
  title: string;
  detail: string;
  delta?: Delta;
  href: string;
}

export function NeedsYouList({ items, density = "comfortable", limit = 5 }: {
  items: NeedsYouItem[];
  density?: "comfortable" | "compact";
  limit?: number;
}) {
  const [expanded, setExpanded] = useNeedsYouExpanded();
  if (!items.length) return <EmptyState message="Nothing needs you" className="p-3" />;
  const hidden = expanded ? 0 : Math.max(0, items.length - limit);
  const shown = hidden ? items.slice(0, limit) : items;
  return (
    <>
      <ul className="flex flex-col divide-y">
        {shown.map(item => (
          <li key={item.id} className={cn("@container flex flex-col gap-2", density === "compact" ? "py-2" : "py-3", "first:pt-0 last:pb-0")}>
            <div className="flex flex-col gap-2 @lg:flex-row @lg:items-center @lg:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {item.title}
                  {item.delta ? <DeltaChip delta={item.delta} size="sm" /> : null}
                </p>
                {density === "comfortable" ? <p className="text-sm text-muted-foreground">{item.detail}</p> : null}
              </div>
              <div className="flex shrink-0 gap-2">
                <Link href={item.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Open
                  <RiArrowRightLine data-icon="inline-end" />
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {hidden ? (
        <Button variant="link" size="sm" className="self-start px-0" onClick={() => setExpanded(true)}>
          and {hidden} more
        </Button>
      ) : null}
    </>
  );
}
