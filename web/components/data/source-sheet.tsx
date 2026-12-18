"use client";

import { RiArrowDownSLine, RiArrowLeftLine, RiPlayLine, RiRefreshLine } from "@remixicon/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CopyButton } from "@/components/controls/copy-button";
import { PostButton } from "@/components/controls/post-button";
import { MissingValue } from "@/components/states/missing-value";
import { Notice, type NoticeTone } from "@/components/states/notice";
import { SectionStatusView } from "@/components/states/section-status";
import { RecordSheet } from "@/components/tables/record-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { RunDetail, RunTone, SourceHistoryView } from "@/lib/data/source-runs";
import type { SourceState } from "@/lib/data/sources";
import type { Loaded } from "@/lib/sales/sales";
import { useSourceSheet } from "@/lib/url-state/hooks";
import { cn } from "@/lib/utils";
import { OpenTableSync } from "./opentable-sync";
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
  signInSync?: boolean;
  history?: Loaded<SourceHistoryView>;
  waiting?: { runId: string; text: string; href: string }[];
  retry?: { action: string; returnTo: string } | null;
  result?: { tone: NoticeTone; text: string } | null;
  fetching?: boolean;
  errors?: string;
  runDetail?: { back: string; detail: Loaded<RunDetail> } | null;
}

const TONE_TEXT: Record<RunTone, string> = { good: "text-good", caution: "text-caution", bad: "text-bad", info: "text-muted-foreground" };

const REFRESH_MS = 10_000;

function RefreshWhile({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [active, router]);
  return null;
}

function Lines({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col divide-y text-sm">{children}</ul>
    </section>
  );
}

function RunDetailSheet({ name, detail, onClose }: { name: string; detail: NonNullable<SourceSheetView["runDetail"]>; onClose: () => void }) {
  const back = (
    <Link href={detail.back} scroll={false} className="inline-flex items-center gap-1 self-start text-sm underline-offset-2 hover:underline">
      <RiArrowLeftLine aria-hidden className="size-4" />
      All of {name}
    </Link>
  );
  if (detail.detail.kind !== "ok") {
    return (
      <RecordSheet open onClose={onClose} title={`${name} run`} fields={[]}>
        {back}
        <SectionStatusView status={detail.detail.kind === "denied" ? { kind: "denied", what: "this run" } : { kind: "error", what: "this run" }} />
      </RecordSheet>
    );
  }
  const run = detail.detail.value;
  return (
    <RecordSheet open onClose={onClose} title={run.title} description={name}
      fields={[{ label: "Outcome", value: <span className={TONE_TEXT[run.tone]}>{run.status}</span> }, ...run.fields]}>
      {back}
      {run.problems.length ? (
        <Lines title="What happened">
          {run.problems.map(problem => (
            <li key={problem.id} className="flex flex-col gap-0.5 py-2">
              <span className={cn("font-medium", problem.held ? "text-caution" : "text-bad")}>{problem.what}</span>
              {problem.message ? <span className="text-muted-foreground">{problem.message}</span> : null}
              {problem.items.length ? <span className="text-xs text-muted-foreground">{problem.held ? "Held" : "Affected"}: {problem.items.join(", ")}</span> : null}
            </li>
          ))}
        </Lines>
      ) : <Notice tone="good">Nothing went wrong in this run.</Notice>}
      {run.steps.length ? (
        <Lines title="Steps">
          {run.steps.map(step => <li key={step.id} className={cn("py-2", step.failed && "text-bad")}>{step.text}</li>)}
        </Lines>
      ) : null}
      {run.related.length ? (
        <Lines title="Related runs">
          {run.related.map(related => <li key={related.href} className="py-2"><Link href={related.href} scroll={false} className="underline underline-offset-2">{related.label}</Link></li>)}
        </Lines>
      ) : <p className="text-xs text-muted-foreground">No later run is recorded as recovering this one.</p>}
      <Technical rows={run.technical} />
    </RecordSheet>
  );
}

function Technical({ rows }: { rows: string[] }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="-ml-2 group" />}>
        Technical details
        <RiArrowDownSLine data-icon="inline-end" className="transition-transform group-data-[panel-open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 pt-2 text-xs">
        <p className="text-muted-foreground">For support. Copy these when reporting a problem.</p>
        {rows.map(row => <pre key={row} className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 font-mono">{row}</pre>)}
      </CollapsibleContent>
    </Collapsible>
  );
}

function History({ history }: { history: Loaded<SourceHistoryView> }) {
  if (history.kind !== "ok") {
    return (
      <section aria-label="Runs, last 4 weeks" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Runs, last 4 weeks</h3>
        <SectionStatusView status={history.kind === "denied" ? { kind: "denied", what: "run history" } : { kind: "error", what: "run history" }} />
      </section>
    );
  }
  const { stats, datasets, runs, more } = history.value;
  return (
    <>
      <section aria-label="Runs, last 4 weeks" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Runs, last 4 weeks</h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {stats.map(stat => (
            <div key={stat.label} className="flex items-baseline justify-between gap-2">
              <dt className="text-muted-foreground">{stat.label}</dt>
              <dd className="font-medium tabular-nums">{stat.value ?? <MissingValue reason={stat.missing} />}</dd>
            </div>
          ))}
        </dl>
      </section>
      {datasets.length ? (
        <Lines title="Raw records received, last 4 weeks">
          {datasets.map(dataset => (
            <li key={dataset.id} className="flex items-baseline justify-between gap-4 py-2">
              <span className="min-w-0">{dataset.label}<span className="block text-xs text-muted-foreground">{dataset.delivered ? `Last ${dataset.delivered}` : "Nothing delivered"}</span></span>
              <span className="shrink-0 tabular-nums">{dataset.records}</span>
            </li>
          ))}
        </Lines>
      ) : null}
      <section aria-label="Recent runs" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Recent runs</h3>
        {runs.length ? (
          <ul className="flex flex-col divide-y text-sm">
            {runs.map(run => (
              <li key={run.id}>
                <Link href={run.href} scroll={false} className="flex items-baseline justify-between gap-4 py-2 hover:bg-muted/50">
                  <span className="min-w-0">
                    <span className={cn("font-medium", TONE_TEXT[run.tone])}>{run.status}</span>
                    {run.detail ? <span className="block truncate text-xs text-muted-foreground" title={run.detail}>{run.detail}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{run.when}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <Notice tone="info">No runs recorded in the last 4 weeks.</Notice>}
        {more ? <p className="text-xs text-muted-foreground">{more}</p> : null}
      </section>
    </>
  );
}

export function SourceSheet({ view }: { view: SourceSheetView | null }) {
  const { closeSheet: closeRecord } = useSourceSheet();
  if (!view) return <RecordSheet open={false} onClose={closeRecord} title="" fields={[]} />;
  if (view.runDetail) return <RunDetailSheet name={view.name} detail={view.runDetail} onClose={closeRecord} />;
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
      <RefreshWhile active={Boolean(view.fetching)} />
      {view.fetching ? <Notice tone="info">Fetching from {view.name} now. This updates every few seconds until it finishes.</Notice> : null}
      {view.result ? <Notice tone={view.result.tone}>{view.result.text}</Notice> : null}
      {view.run ? (
        <PostButton action={view.run.action} fields={{ source: view.run.source, return: view.run.returnTo }} icon={RiPlayLine}
          label={view.fetching ? `Fetching from ${view.name}` : `Fetch from ${view.name} now`} pendingLabel="Starting the fetch…" disabled={view.fetching}
          hint="Runs the same fetch as the nightly schedule. It can take a few minutes." />
      ) : null}
      {view.signInSync ? <OpenTableSync /> : null}
      {view.retry ? (
        <PostButton action={view.retry.action} fields={{ return: view.retry.returnTo }} icon={RiRefreshLine} variant="outline"
          label="Retry invoice files" pendingLabel="Checking invoice files…"
          hint="Checks the invoice file drop again. Files that still can't be matched stay held." />
      ) : null}
      {view.waiting?.length ? (
        <Lines title="Waiting on a check">
          {view.waiting.map(item => (
            <li key={item.runId} className="py-2">
              <Link href={item.href} scroll={false} className="underline-offset-2 hover:underline">{item.text}</Link>
            </li>
          ))}
        </Lines>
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
      {view.history ? <History history={view.history} /> : null}
      <Collapsible>
        <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="-ml-2 group" />}>
          Technical details
          <RiArrowDownSLine data-icon="inline-end" className="transition-transform group-data-[panel-open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-3 pt-2 text-xs">
          <p className="text-muted-foreground">For support. Copy these when reporting a problem.</p>
          {view.errors !== undefined ? <CopyButton text={view.errors} label="Copy all errors" /> : null}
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
