"use client";

import { RiArrowDownSLine } from "@remixicon/react";
import Link from "next/link";
import { useState } from "react";
import { TrustBadge } from "@/components/states/trust-badge";
import { TrustNote, type TrustNoteKind } from "@/components/states/trust-note";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { AskFreshness } from "@/lib/api/ask-schema";
import type { AskTraceEntry } from "@/lib/api/types";
import { dayLabel, formatDay, VENUE_TIME_ZONE, venueToday } from "@/lib/url-state/period";

export interface AnswerTrustIssue {
  kind: TrustNoteKind;
  text: string;
}

export function metricName(metric: string): string {
  const words = metric.replace(/[._]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function day(value: string, withYear: boolean): string {
  return ISO_DAY.test(value) ? formatDay(value, withYear) : value;
}

function days(periods: string[]): string {
  return periods.map(period => ISO_DAY.test(period) ? dayLabel(period) : period).join(", ");
}

const TIME = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: VENUE_TIME_ZONE });

export function instantLabel(iso: string | null): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  return `${dayLabel(venueToday(at))} ${TIME.format(at).replace(/\s/g, "").toLowerCase()}`;
}

const LATE: Partial<Record<AskFreshness, string>> = { STALE: "source data is late", SOURCE_FAILURE: "source failed", UNKNOWN: "freshness unknown" };

export function trustIssues(trace: readonly AskTraceEntry[]): AnswerTrustIssue[] {
  const issues = new Map<string, AnswerTrustIssue>();
  const add = (issue: AnswerTrustIssue) => issues.set(`${issue.kind}:${issue.text}`, issue);
  for (const provenance of trace.flatMap(entry => entry.provenance)) {
    const name = metricName(provenance.metric);
    const trust = provenance.trust;
    if (trust?.state === "CONFLICTED") add({ kind: "conflict", text: `${name}: sources disagree` });
    if (provenance.missingPeriods.length) add({ kind: "partial", text: `${name}: no data for ${days(provenance.missingPeriods)}` });
    else if (trust?.state === "INCOMPLETE" || trust?.state === "NOT_RECEIVED") add({ kind: "partial", text: `${name}: incomplete data` });
    if (trust?.freshness === "STALE" || trust?.freshness === "SOURCE_FAILURE") add({ kind: "partial", text: `${name}: source data is late` });
    if (!trust) add({ kind: "partial", text: `${name}: trust state unknown` });
    if (instantLabel(provenance.dataFreshness) === null || trust?.freshness === "UNKNOWN") add({ kind: "partial", text: `${name}: data freshness unknown` });
  }
  return [...issues.values()];
}

export function AnswerTrust({ trace }: { trace: readonly AskTraceEntry[] }) {
  const issues = trustIssues(trace);
  if (!issues.length) return null;
  return (
    <div className="flex flex-col gap-1">
      {issues.map(issue => (
        <TrustNote key={`${issue.kind}:${issue.text}`} kind={issue.kind}>
          {issue.text}
          {issue.kind === "conflict" ? <> · <Link href="/data/conflicts" className="underline underline-offset-2">Review</Link></> : null}
        </TrustNote>
      ))}
    </div>
  );
}

export function AnswerSources({ trace, asOf }: { trace: readonly AskTraceEntry[]; asOf: string | null }) {
  const [open, setOpen] = useState(false);
  const asOfLabel = instantLabel(asOf);
  const stamp = <span className="text-xs text-muted-foreground tabular-nums">As of {asOfLabel ?? "unknown"}</span>;
  if (!trace.length) return stamp;
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="flex flex-wrap items-center gap-x-2">
        <CollapsibleTrigger render={<Button variant="ghost" size="xs" className="-ml-2 text-muted-foreground" />}>
          How Goldy&apos;s got this
          <RiArrowDownSLine aria-hidden data-icon="inline-end" className={open ? "rotate-180" : undefined} />
        </CollapsibleTrigger>
        {stamp}
      </div>
      <CollapsibleContent>
        <ul className="mt-1 flex flex-col gap-2 border-l pl-3 text-xs text-muted-foreground">
          {trace.map((entry, index) => (
            <li key={index} className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2 text-foreground">
                {entry.description}
                {entry.provenance.length ? null : <TrustBadge state={null} />}
              </span>
              {entry.provenance.map((provenance, p) => {
                const fresh = instantLabel(provenance.dataFreshness);
                const late = provenance.trust ? LATE[provenance.trust.freshness] : undefined;
                return (
                  <span key={p} className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                    <span>{metricName(provenance.metric)}, {day(provenance.range.from, false)} – {day(provenance.range.to, true)}</span>
                    <TrustBadge state={provenance.trust?.state ?? null} />
                    <span className={fresh ? undefined : "text-caution"}>data as of {fresh ?? "unknown"}</span>
                    {late ? <span className="text-caution">{late}</span> : null}
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
