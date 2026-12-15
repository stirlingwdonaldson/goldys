"use client";

import { useQuery } from "@tanstack/react-query";
import { Section } from "@/components/layout/section";
import { QueryRegion } from "@/components/states/query-region";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useApi } from "@/lib/demo-mode";
import { completenessRows, parseCellKey, statusCounts } from "@/lib/data-completeness";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { CompletenessDaySheet } from "./completeness-day-sheet";
import { DataCompletenessMatrix } from "./data-completeness-matrix";
import { SourceFreshnessSummary } from "./source-freshness-summary";

const WINDOWS = ["14", "31", "92"] as const;

function isoDay(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function DataCompletenessSection() {
  const api = useApi();
  const panel = useInvestigationUrl();
  const windowDays = WINDOWS.find((w) => w === panel.params.get("completenessDays")) ?? "14";
  const from = isoDay(new Date(Date.now() - (Number(windowDays) - 1) * 86_400_000));
  const query = useQuery({
    queryKey: ["getDataCompleteness", from],
    queryFn: ({ signal }) => api.getDataCompleteness({ from }, { signal }),
  });
  const cell = parseCellKey(panel.params.get("completeness"));
  const data = query.data;
  const counts = data ? statusCounts(data) : null;
  const rows = data ? completenessRows(data) : [];
  const selectedRow = cell ? rows.find((r) => r.source === cell.source) ?? null : null;
  const selectedDay = cell && selectedRow ? selectedRow.days.get(cell.date) ?? null : null;

  return <Section
    title="Completeness by day"
    description={counts
      ? `${counts.FAILED} failed, ${counts.MISSING} missing and ${counts.NEEDS_REVIEW} held source-days in this window. Select a day for what landed, what was published and why.`
      : "Per source and trading day: what landed, what was published, what is held, failed or missing, and why."}
    help={<>
      <p>Runs, landed raw records, holds and failures are counted by the venue day each run started. Published records and missing days use the trading day the data describes.</p>
      <p>Missing means an expected day has nothing published. It is never shown as zero.</p>
      <p>Lightspeed is authoritative for daily sales. A conflict is flagged when Lightspeed and CTB differ by more than $50 or 1% of Lightspeed, whichever is greater.</p>
    </>}
    actions={<ToggleGroup type="single" size="sm" variant="outline" attached value={windowDays}
      onValueChange={(value) => { if (value) panel.update({ completenessDays: value === "14" ? null : value, completeness: null }); }}
      aria-label="Completeness window">
      {WINDOWS.map((w) => <ToggleGroupItem key={w} value={w}>{w} days</ToggleGroupItem>)}
    </ToggleGroup>}
    card
  >
    <QueryRegion query={query} subject="data completeness">
      {data ? <div className="flex flex-col gap-4">
        <SourceFreshnessSummary sources={data.sources} />
        <DataCompletenessMatrix
          data={data}
          selected={cell ? `${cell.source}:${cell.date}` : null}
          onOpen={(source, date) => panel.openPanel("completeness", `${source}:${date}`)}
        />
      </div> : null}
    </QueryRegion>
    <CompletenessDaySheet
      day={selectedDay}
      freshness={selectedRow?.freshness ?? null}
      onClose={() => panel.closePanel("completeness")}
      onCloseAutoFocus={(event) => panel.restoreFocus(event)}
    />
  </Section>;
}
