import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface BriefItem {
  id: string;
  title: string;
  detail?: string;
  href: string;
  /** high = urgent; shown as a coloured marker and a pill. */
  severity?: "high" | "medium" | "low";
  meta?: ReactNode;
}

const MARKER = { high: "bg-destructive", medium: "bg-status-conflict", low: "bg-status-missing" } as const;

/** A numbered list of things that need someone, each one click from its detail. */
export function BriefList({ items, empty, className }: { items: BriefItem[]; empty?: ReactNode; className?: string }) {
  if (items.length === 0) return <div className="py-4 text-sm text-muted-foreground">{empty ?? "Nothing here."}</div>;
  return (
    <ol className={cn("divide-y divide-foreground/5", className)}>
      {items.map((item, i) => (
        <li key={item.id}>
          <Link href={item.href} className="group -mx-3 flex gap-3 rounded-xl px-3 py-3 outline-none transition-colors hover:bg-white/70 focus-visible:bg-white/70 focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground/5 text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 space-y-0.5">
              <span className="flex items-start gap-2">
                {item.severity ? <span aria-hidden="true" className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", MARKER[item.severity])} /> : null}
                <span className="text-sm font-medium leading-snug">{item.title}</span>
              </span>
              {item.detail ? <span className="block text-xs text-muted-foreground">{item.detail}</span> : null}
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              {item.severity === "high" ? <Badge variant="failed">Urgent</Badge> : null}
              {item.meta ? <span className="text-2xs text-muted-foreground">{item.meta}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export interface RankedRow {
  label: string;
  /** Formatted primary figure, or null when unknown. */
  value: string | null;
  /** 0–1 share used for the inline bar; null hides the bar. */
  share: number | null;
  secondary?: string;
  flag?: ReactNode;
}

/** A ranked list with inline proportional bars: "What sold", "Top suppliers". */
export function RankedBars({ rows, className }: { rows: RankedRow[]; className?: string }) {
  return (
    <ol className={cn("divide-y divide-foreground/5", className)}>
      {rows.map((row, i) => (
        <li key={`${row.label}-${i}`} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5">
          <span className="text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
          <span className="min-w-0 space-y-1.5">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm font-medium capitalize" title={row.label}>{row.label}</span>
              {row.flag}
            </span>
            <span className="block h-1.5 w-full overflow-hidden rounded-full bg-foreground/5" aria-hidden="true">
              {row.share !== null ? <span className="block h-full rounded-full bg-gradient-to-r from-chart-5 to-chart-1" style={{ width: `${Math.max(2, Math.min(100, row.share * 100))}%` }} /> : null}
            </span>
          </span>
          <span className="text-right">
            <span className="block text-sm tabular-nums">{row.value ?? "—"}</span>
            {row.secondary ? <span className="block text-2xs text-muted-foreground tabular-nums">{row.secondary}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** "Continue reading" style link at the foot of a story. */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-status-info transition-opacity hover:opacity-75">
      {children}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}
