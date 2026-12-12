"use client";

import { Suspense, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleAlert, ArrowRight } from "lucide-react";
import { InformationHint } from "./information-hint";
import { DayCoverageHeatmap, type DayCoverage } from "./day-coverage-heatmap";
import { useIncompleteNotices } from "@/lib/incomplete-notices";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export function isIncompleteNotice(notice: string) {
  const message = notice.trim().replace(/^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+:\s*/i, "");
  return /^(no attributed line detail;|incomplete(?:\b|:)|partial coverage\b|\d+ day\(s\) unresolved\b|ratio unavailable: missing inputs\b|no shared coverage for\b|unreconciled:|missing inputs\b)/i.test(message);
}

function qualificationSummary(notices: string[]) {
  return [...new Set(notices.map(notice => {
    if (/^WET incomplete/i.test(notice)) return "WET amounts missing";
    if (/^Food cost % unavailable/i.test(notice)) return "Food cost % unavailable";
    if (/applicability is unverified/i.test(notice)) return "Tax applicability unknown";
    if (/^Ranked by known sales; full-period ranking unverified/i.test(notice)) return "Ranking unverified";
    if (notice.length <= 90) return notice;
    if (/rounding tolerance/i.test(notice)) return "Rounding tolerance applied";
    if (/unresolved|identity.*review/i.test(notice)) return "Attribution unresolved";
    if (/unavailable/i.test(notice)) return "Result unavailable";
    if (/unverified|unknown/i.test(notice)) return "Evidence unverified";
    return "Source qualifications apply";
  }))].join(" · ");
}
interface Props {
  notices?: string[] | null;
  label?: string;
  scope?: string;

  children?: ReactNode;
  recovery?: { href: string; label: string };
  days?: DayCoverage;
}
export function DataQualifications({ notices, label = "Data quality", scope, children, recovery, days }: Props) {
  const { showIncomplete } = useIncompleteNotices();
  const unique = [...new Set(notices ?? [])];
  const incomplete = unique.filter(isIncompleteNotice);
  const access = unique.filter(notice => /permission|not permitted|access denied/i.test(notice));
  const visible = unique.filter(notice => !isIncompleteNotice(notice) && !access.includes(notice));
  return <>
    {access.map(notice => <p key={notice} role="status" className="text-sm text-muted-foreground">{notice}</p>)}
    {incomplete.length ? <Suspense fallback={<span className="text-sm text-muted-foreground">{label}: incomplete</span>}>
      <IssueControl notices={incomplete} label={label} scope={scope} recovery={recovery} evidence={children} days={days} />
    </Suspense> : null}
    {incomplete.length && days ? <DayCoverageHeatmap coverage={days} compact /> : null}
    {showIncomplete && incomplete.length ? <p role="status" className="text-xs text-muted-foreground">Incomplete — known subtotals only.</p> : null}
    {(!incomplete.length || showIncomplete) ? children : null}
    {visible.length ? <div role="status" className="flex items-start justify-between gap-2 text-xs leading-relaxed text-muted-foreground">
      <span>{qualificationSummary(visible)}</span>
      <InformationHint label={`${label}: source notes`}><ul className="list-inside list-disc space-y-2">{visible.map(notice => <li key={notice}>{notice}</li>)}</ul></InformationHint>
    </div> : null}

  </>;
}

function IssueControl({ notices, label, scope, recovery, evidence, days }: { notices: string[]; label: string; scope?: string; recovery?: Props["recovery"]; evidence?: ReactNode; days?: DayCoverage }) {
  const panel = useInvestigationUrl();
  const trigger = useRef<HTMLButtonElement>(null);
  const [hint, setHint] = useState(false);
  const id = `${label}:${scope ?? "current scope"}`;
  const open = panel.params.get("issue") === id;
  function inspect() { setHint(false); panel.openPanel("issue", id); }
  return <>
    <HoverCard open={hint && !open} onOpenChange={setHint} openDelay={150} closeDelay={300}>
      <HoverCardTrigger asChild>
        <Button ref={trigger} variant="outline" size="sm" className="h-auto min-h-9 max-w-full justify-start gap-2 self-start whitespace-normal border-status-conflict/20 bg-status-conflict-soft px-3 py-2 text-left text-status-conflict hover:bg-status-conflict-soft hover:text-status-conflict" aria-label={`${label}: incomplete — view issue`} aria-haspopup="dialog" onFocus={() => setHint(true)} onBlur={() => setHint(false)} onClick={inspect} onKeyDown={event => { if (event.key === "Escape") { setHint(false); event.stopPropagation(); } }}>
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>{label}: incomplete</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Button>
      </HoverCardTrigger>
      <HoverCardContent align="start" className="w-80 max-w-[calc(100vw-2rem)] space-y-2 text-xs leading-relaxed" onEscapeKeyDown={() => setHint(false)}>
        <p className="font-medium text-foreground">{label}: incomplete</p>
        <p className="text-muted-foreground">{stripMetricPrefix(notices[0])}</p>
        <Button variant="link" aria-label={`View full issue for ${label}`} className="h-auto max-w-full whitespace-normal p-0 text-xs" onClick={inspect}>View full issue</Button>
      </HoverCardContent>
    </HoverCard>
    <Sheet open={open} onOpenChange={value => { if (!value) panel.closePanel("issue"); }}>
      <SheetContent className="overflow-y-auto sm:max-w-xl" onCloseAutoFocus={event => { setHint(false); panel.restoreFocus(event, trigger.current); }}>
        <SheetHeader><SheetTitle>{label}: incomplete data</SheetTitle><SheetDescription>{scope ?? "The current reporting scope shown on this page."}</SheetDescription></SheetHeader>
        <div className="mt-6 space-y-6 text-sm">
          {days ? <section className="space-y-3"><h3 className="font-medium">Affected days</h3><DayCoverageHeatmap coverage={days} /></section> : null}
          <section className="space-y-3">
            <h3 className="font-medium">What is affected</h3>
            <ul className="space-y-3">{notices.map(notice => <NoticeCard key={notice} notice={notice} withoutDates={Boolean(days)} />)}</ul>
          </section>
          {evidence ? <section className="space-y-2"><h3 className="font-medium">Affected observations — incomplete</h3>{evidence}</section> : null}
          {recovery ? <Button asChild variant="outline"><Link href={recovery.href}>{recovery.label}</Link></Button> : null}
          <p className="border-t pt-4 text-xs leading-relaxed text-muted-foreground">Missing or disputed inputs prevent a complete result. Known observations are not a complete total; unavailable values are not zero.</p>
        </div>
      </SheetContent>
    </Sheet>
  </>;
}

function stripMetricPrefix(notice: string) {
  return notice.replace(/^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+:\s*/i, "");
}

export function splitNotice(notice: string, withoutDates = false) {
  const text = stripMetricPrefix(notice);
  const heading = /^([^:.]{3,60}):\s+([\s\S]+)$/.exec(text);
  const detail = heading ? heading[2] : text;
  const body = (withoutDates ? detail.replace(/\s*Affected dates?: [^.]*\./i, "") : detail).trim();
  return { title: heading ? heading[1] : null, sentences: body.split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean) };
}

function NoticeCard({ notice, withoutDates }: { notice: string; withoutDates: boolean }) {
  const { title, sentences } = splitNotice(notice, withoutDates);
  return <li className="rounded-md border border-status-conflict/20 bg-status-conflict-soft/50 px-4 py-3">
    {title ? <p className="font-medium text-foreground">{title}</p> : null}
    <ul className={title ? "mt-1.5 space-y-1 text-muted-foreground" : "space-y-1"}>{sentences.map(sentence => <li key={sentence}>{sentence}</li>)}</ul>
  </li>;
}
