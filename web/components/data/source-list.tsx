import Link from "next/link";
import type { SourceSummary } from "@/lib/data/sources";
import { SourceStateBadge } from "./source-state";

export function SourceList({ sources, hrefFor }: {
  sources: readonly (SourceSummary & { delivered: string | null })[];
  hrefFor: (code: string) => string;
}) {
  return (
    <ul aria-label="Sources" className="flex flex-col divide-y">
      {sources.map(source => (
        <li key={source.code} className="@container">
          <Link href={hrefFor(source.code)} scroll={false}
            className="-mx-2 flex flex-col gap-1 rounded-md px-2 py-2.5 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring @md:flex-row @md:items-center @md:gap-4">
            <span className="min-w-0 flex-1">
              <span className="font-medium">{source.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{source.feeds}</span>
            </span>
            <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground @md:justify-end">
              <SourceStateBadge state={source.state} />
              <span className="tabular-nums">{source.delivered ? `Last delivered ${source.delivered}` : source.state === "nothing" ? "" : "Last delivery not known"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
