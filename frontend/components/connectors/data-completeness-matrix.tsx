import { SourceLabel } from "@/components/sources/source-tile";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CompletenessSourceDay, DataCompleteness, SalesAgreementDay } from "@/lib/api";
import { completenessDates, completenessRows, DAY_STATUS } from "@/lib/data-completeness";
import { EMPTY, formatCurrency, formatDay, formatNumber } from "@/lib/format";
import { sourceIdentity } from "@/lib/sources";
import { cn } from "@/lib/utils";
import { CompletenessStatusBadge } from "./completeness-status-badge";

export function DataCompletenessMatrix({ data, selected, onOpen }: {
  data: DataCompleteness;
  selected: string | null;
  onOpen: (source: string, date: string) => void;
}) {
  const rows = completenessRows(data);
  const dates = completenessDates(data).reverse();
  const agreement = new Map(data.salesAgreement.map((a) => [a.date, a]));
  return <Table aria-label="Data completeness by trading day and source">
    <TableHeader>
      <TableRow>
        <TableHead scope="col">Day</TableHead>
        {rows.map((row) => <TableHead key={row.source} scope="col"><SourceLabel source={row.source} /></TableHead>)}
        <TableHead scope="col"><span className="text-xs">Lightspeed vs CTB sales</span></TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {dates.map((date) => <TableRow key={date}>
        <TableHead scope="row" className="whitespace-nowrap font-medium text-foreground">{formatDay(date)}</TableHead>
        {rows.map((row) => {
          const day = row.days.get(date);
          return <TableCell key={row.source} className="p-2">
            {day ? <CompletenessCell day={day} selected={selected === `${row.source}:${date}`} onOpen={() => onOpen(row.source, date)} /> : <span className="text-muted-foreground">{EMPTY}</span>}
          </TableCell>;
        })}
        <TableCell className="p-2"><SalesAgreementCell day={agreement.get(date)} /></TableCell>
      </TableRow>)}
    </TableBody>
  </Table>;
}

function CompletenessCell({ day, selected, onOpen }: { day: CompletenessSourceDay; selected: boolean; onOpen: () => void }) {
  const published = day.published.reduce((sum, p) => sum + p.records, 0);
  const missing = day.published.some((p) => p.missing);
  const label = `${sourceIdentity(day.source).label}, ${formatDay(day.date)}: ${DAY_STATUS[day.status].label}. ${day.reason} Open details.`;
  return <button type="button" onClick={onOpen} aria-label={label} aria-haspopup="dialog" aria-expanded={selected}
    className={cn("flex w-full min-w-32 items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", selected && "bg-muted")}>
    <CompletenessStatusBadge status={day.status} />
    <span className="ml-auto text-xs tabular-nums text-muted-foreground">
      {published === 0 && (missing || day.status === "IN_PROGRESS") ? EMPTY : formatNumber(published)}
    </span>
  </button>;
}

function SalesAgreementCell({ day }: { day: SalesAgreementDay | undefined }) {
  if (!day) return <span className="text-xs text-muted-foreground">No sales from either source</span>;
  if (day.lightspeed == null) return <Badge variant="missing">Lightspeed missing</Badge>;
  if (day.ctb == null) return <Badge variant="missing">CTB missing</Badge>;
  const title = `Lightspeed ${formatCurrency(day.lightspeed, { cents: true })} · CTB ${formatCurrency(day.ctb, { cents: true })} · tolerance ${formatCurrency(day.tolerance, { cents: true })}`;
  return <span className="flex items-center gap-2" title={title}>
    {day.conflict ? <Badge variant="conflict">Conflict</Badge> : <Badge variant="neutral">Within tolerance</Badge>}
    <span className="text-xs tabular-nums text-muted-foreground">Δ {formatCurrency(day.difference, { cents: true })}</span>
  </span>;
}
