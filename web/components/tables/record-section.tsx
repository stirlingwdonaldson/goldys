"use client";

import { RiArrowDownSLine } from "@remixicon/react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function RecordSection({ title, description, collapsible = false, defaultOpen = true, children }: {
  title: string;
  description?: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const intro = description ? <p className="text-xs text-muted-foreground">{description}</p> : null;
  if (!collapsible) {
    return (
      <section aria-label={title} className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {intro}
        {children}
      </section>
    );
  }
  return (
    <Collapsible defaultOpen={defaultOpen} render={<section aria-label={title} className="flex flex-col gap-2" />}>
      <h3 className="text-sm font-semibold">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {title}
          <RiArrowDownSLine aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-180" />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent className="flex flex-col gap-2">
        {intro}
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function RecordList({ children }: { children: React.ReactNode }) {
  return <ul className="flex flex-col divide-y text-sm">{children}</ul>;
}

export function RecordListItem({ label, detail, value }: { label: React.ReactNode; detail?: React.ReactNode; value?: React.ReactNode }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-2">
      <span className="min-w-0 wrap-break-word">{label}{detail ? <span className="block text-xs text-muted-foreground">{detail}</span> : null}</span>
      {value !== undefined ? <span className="shrink-0 text-right font-medium tabular-nums">{value}</span> : null}
    </li>
  );
}

export function RecordTags({ names, empty }: { names: readonly string[]; empty: React.ReactNode }) {
  if (!names.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {names.map(name => <li key={name}><Badge variant="secondary">{name}</Badge></li>)}
    </ul>
  );
}
