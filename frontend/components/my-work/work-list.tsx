"use client";

import Link from "next/link";
import { ChevronRight, FileWarning, Plug, RefreshCcw, Scale, type LucideIcon } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatAgo, formatDay } from "@/lib/format";
import { FOCUS_OPTIONS, type Focus, type WorkCategory, type WorkItem, type WorkSeverity } from "@/lib/work-queue";

const CATEGORY_ICON: Record<WorkCategory, LucideIcon> = {
  decision: Scale,
  source: Plug,
  invoice: FileWarning,
  recompute: RefreshCcw,
};

const SEVERITY: Record<WorkSeverity, { label: string; tone: "failed" | "conflict" | "neutral" }> = {
  high: { label: "Urgent", tone: "failed" },
  medium: { label: "Soon", tone: "conflict" },
  low: { label: "When you can", tone: "neutral" },
};

/** Why each kind of item matters, and the one thing to do about it. */
export const CATEGORY_GUIDE: Record<WorkCategory, { why: string; action: string }> = {
  decision: { why: "Sales figures stay unconfirmed in reports until you choose which source is right.", action: "Choose the right figure" },
  source: { why: "Reports that use this feed may be incomplete until it delivers again.", action: "Check the feed" },
  invoice: { why: "Kitchen costs from this invoice may be wrong until it matches the supplier's copy.", action: "Check the invoice" },
  recompute: { why: "Figures may still use the old rule until the change applies.", action: "Retry the rule change" },
};

const PRIORITY: { severity: WorkSeverity; title: string }[] = [
  { severity: "high", title: "Do now" },
  { severity: "medium", title: "Do soon" },
  { severity: "low", title: "When you can" },
];

function when(at: string | null): string | null {
  if (!at) return null;

  return /^\d{4}-\d{2}-\d{2}$/.test(at) ? formatDay(at) : formatAgo(at);
}

export function WorkItemRow({ item, explain = false }: { item: WorkItem; explain?: boolean }) {
  const Icon = CATEGORY_ICON[item.category];
  const severity = SEVERITY[item.severity];
  const at = when(item.at);
  return (
    <li>
      <Link
        href={item.href}
        className="group flex items-center gap-4 px-6 py-4 transition-colors hover:bg-background-primary-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500"
      >
        <IconTile tone={severity.tone === "neutral" ? "neutral" : severity.tone}>
          <Icon />
        </IconTile>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-body-medium text-text-primary sm:truncate">{item.title}</p>
          <p className="mt-0.5 truncate text-body-regular text-text-primary/80 tabular-nums">{item.detail}</p>
          {explain ? <p className="mt-0.5 text-caption-1-regular text-text-secondary">{CATEGORY_GUIDE[item.category].why}</p> : null}
        </div>
        {explain ? <span className="hidden h-8 shrink-0 items-center rounded-lg bg-card px-4 text-body-medium text-text-primary ring-1 ring-inset ring-border-button-default transition-colors group-hover:ring-border-button-hover md:inline-flex">{CATEGORY_GUIDE[item.category].action}</span> : null}
        <div className={cn("hidden shrink-0 flex-col items-end gap-2 sm:flex", explain && "w-24")}>
          {explain ? null : <Badge variant={severity.tone}>{severity.label}</Badge>}
          {at ? <span className="text-caption-1-regular tabular-nums text-text-secondary">{at}</span> : null}
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-text-secondary transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

export function WorkList({ items, label }: { items: WorkItem[]; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-ink/8 overflow-hidden rounded-card bg-card ring-1 ring-ink/8">
      {items.map((item) => (
        <WorkItemRow key={item.id} item={item} />
      ))}
    </ul>
  );
}

/** My work's to-do list: items grouped by how soon they need doing, each with why it matters and one action. */
export function PrioritisedWorkList({ items }: { items: WorkItem[] }) {
  return (
    <div className="flex flex-col gap-8">
      {PRIORITY.map(({ severity, title }) => {
        const group = items.filter(item => item.severity === severity);
        if (!group.length) return null;
        const id = `priority-${severity}`;
        return (
          <section key={severity} aria-labelledby={id} className="flex flex-col gap-4">
            <h2 id={id} className="flex items-center gap-2 text-lg font-medium tracking-tight text-text-primary">
              {title}<Badge variant={SEVERITY[severity].tone}>{group.length}</Badge>
            </h2>
            <ul aria-label={title} className="flex flex-col divide-y divide-ink/8 overflow-hidden rounded-card bg-card ring-1 ring-ink/8">
              {group.map(item => <WorkItemRow key={item.id} item={item} explain />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function FocusSwitcher({ value, onChange }: { value: Focus; onChange: (f: Focus) => void }) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      attached
      value={value}
      onValueChange={(v) => v && onChange(v as Focus)}
      className="max-w-full flex-wrap"
      aria-label="View as"
    >
      {FOCUS_OPTIONS.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} title={o.description}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
