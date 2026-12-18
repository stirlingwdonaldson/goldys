"use client";

import { RiArrowDownSLine, RiPlayLine } from "@remixicon/react";
import { Notice } from "@/components/states/notice";
import { SectionStatusView } from "@/components/states/section-status";
import { RecordSheet } from "@/components/tables/record-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { SourceState } from "@/lib/data/sources";
import type { Loaded } from "@/lib/sales/sales";
import { useServerRecord } from "@/lib/url-state/hooks";
import { SourceStateBadge } from "./source-state";

export interface SourceSheetView {
  name: string;
  state: SourceState;
  feeds: string;
  affects: string;
  delivered: string | null;
  missingDays: string[];
  heldDays: { day: string; reason: string }[];
  problems: { id: string; what: string; message: string | null; when: string | null; link: { href: string; label: string } | null }[];
  failures: Loaded<{ id: string; when: string; what: string; affected: number }[]>;
  technical: { id: string; connector: string; status: string; lastRun: string | null; runId: string | null; error: string | null }[];
  run: { action: string; returnTo: string; source: string } | null;
}

function Lines({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col divide-y text-sm">{children}</ul>
    </section>
  );
}

export function SourceSheet({ view }: { view: SourceSheetView | null }) {
  const { closeRecord } = useServerRecord();
  if (!view) return <RecordSheet open={false} onClose={closeRecord} title="" fields={[]} />;
  return (
    <RecordSheet open onClose={closeRecord} title={view.name} description={view.feeds}
      fields={[
        { label: "Status", value: <SourceStateBadge state={view.state} /> },
        { label: "Last delivered", value: view.delivered ?? (view.state === "nothing" ? "Nothing received yet" : "Not known") },
        { label: "Affects", value: view.affects },
      ]}>
      {view.problems.length ? (
        <Lines title="What's wrong">
          {view.problems.map(problem => (
            <li key={problem.id} className="flex flex-col gap-0.5 py-2">
              <span className="font-medium">{problem.what}</span>
              {problem.message ? <span className="text-muted-foreground">{problem.message}</span> : null}
              {problem.when ? <span className="text-xs text-muted-foreground">{problem.when}</span> : null}
              {problem.link ? <a href={problem.link.href} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-1 self-start" })}>{problem.link.label}</a> : null}
            </li>
          ))}
        </Lines>
      ) : null}
      {view.run ? (
        <form method="post" action={view.run.action} className="flex flex-col gap-2">
          <input type="hidden" name="source" value={view.run.source} />
          <input type="hidden" name="return" value={view.run.returnTo} />
          <Button type="submit" className="self-start">
            <RiPlayLine data-icon="inline-start" />
            Fetch from {view.name} now
          </Button>
          <p className="text-xs text-muted-foreground">Runs the same fetch as the nightly schedule. It can take a few minutes.</p>
        </form>
      ) : null}
      {view.missingDays.length ? (
        <Lines title="Days not received, last 4 weeks">
          {view.missingDays.map(day => <li key={day} className="py-2">{day}</li>)}
        </Lines>
      ) : null}
      {view.heldDays.length ? (
        <Lines title="Days held for a check, last 4 weeks">
          {view.heldDays.map(held => (
            <li key={held.day} className="flex flex-col gap-0.5 py-2">
              <span>{held.day}</span>
              <span className="text-muted-foreground">{held.reason}</span>
            </li>
          ))}
        </Lines>
      ) : null}
      <section aria-label="Failed deliveries" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Failed deliveries</h3>
        {view.failures.kind !== "ok" ? (
          <SectionStatusView status={view.failures.kind === "denied" ? { kind: "denied", what: "delivery history" } : { kind: "error", what: "delivery history" }} />
        ) : view.failures.value.length ? (
          <ul className="flex flex-col divide-y text-sm">
            {view.failures.value.map(failure => (
              <li key={failure.id} className="flex items-baseline justify-between gap-4 py-2">
                <span className="min-w-0">{failure.what}{failure.affected ? <span className="block text-xs text-muted-foreground">{failure.affected === 1 ? "1 delivery affected" : `${failure.affected} deliveries affected`}</span> : null}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{failure.when}</span>
              </li>
            ))}
          </ul>
        ) : <Notice tone="good">No failed deliveries on record.</Notice>}
      </section>
      <Collapsible>
        <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="-ml-2 group" />}>
          Technical details
          <RiArrowDownSLine data-icon="inline-end" className="transition-transform group-data-[panel-open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-3 pt-2 text-xs">
          <p className="text-muted-foreground">For support. Copy these when reporting a problem.</p>
          {view.technical.map(row => (
            <div key={row.id} className="flex flex-col gap-1 rounded-md border p-2">
              <p className="font-mono">{row.connector} · {row.status}</p>
              <p className="text-muted-foreground">{row.lastRun ? `Last run ${row.lastRun}` : "Never run"}{row.runId ? ` · run ${row.runId}` : ""}</p>
              {row.error ? <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 font-mono">{row.error}</pre> : null}
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>
    </RecordSheet>
  );
}
