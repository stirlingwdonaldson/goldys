import { useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { WeeklyReport, WeeklyReportRow, WeeklyReportWeek } from "@/lib/api/types";
import { formatCurrency, formatDay, formatFullDay, formatNumber } from "@/lib/format";
import { formatWeekRange, weekOnWeek } from "@/components/reports/weekly-figures";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import { WidgetShell } from "@/components/widgets/widget-shell";
import type { ChartWidget } from "@/components/widgets/types";
import { reportPercent } from "@/lib/weekly-report-targets";
import { presentWeeklyAssessment } from "@/lib/weekly-report-assessment";
import { StatCard } from "@/components/data-display/stat-card";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption } from "@/components/ui/table";

const metric = (week: WeeklyReportWeek, id: string) => week.rows.find(row => row.id === id)!;
const available = (row: WeeklyReportRow) => row.status === "QUALIFIED" && row.total !== null;
const datesWithValues = (row: WeeklyReportRow) => row.days.filter(day => day !== null).length;

export function reportValue(row: WeeklyReportRow, amount: number | null) {
  if (row.unit === "AUD") return formatCurrency(amount);
  if (row.unit === "PERCENT") return reportPercent(amount);
  return `${formatNumber(amount, 2)}${row.unit === "STARS" && amount !== null ? " stars" : ""}`;
}

export function SourceNotes({ row, week, target = false, onOpenChange }: { row: WeeklyReportRow; week: WeeklyReportWeek; target?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const setting = target ? week.targets.find(t => t.id === row.id) : undefined;
  const firstNote = row.notes[0] ?? "No additional source notes supplied.";
  const preview = firstNote.length > 180 ? `${firstNote.slice(0, 177)}…` : firstNote;
  return <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
    <span>{available(row) ? target ? "Target" : "Recorded" : "Unavailable"}</span>
    <TooltipProvider delayDuration={200}>
      <Tooltip open={!notesOpen && hintOpen} onOpenChange={setHintOpen}><Popover open={notesOpen} onOpenChange={open => { setNotesOpen(open); onOpenChange?.(open); }}>
        <TooltipTrigger asChild><PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Source notes for ${row.label}, week of ${formatWeekRange(week.start, week.end)}`} className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground">
            <Info className="h-4 w-4" aria-hidden="true" />
          </Button>
        </PopoverTrigger></TooltipTrigger>
        <TooltipContent className="max-w-xs whitespace-normal text-left leading-relaxed">{preview}<span className="mt-2 block text-xs text-muted-foreground">Select for full source notes.</span></TooltipContent>
        <PopoverContent onEscapeKeyDown={event => { event.preventDefault(); event.stopPropagation(); setNotesOpen(false); onOpenChange?.(false); }} aria-label={`${row.label} source notes`} className="max-h-80 w-80 max-w-full overflow-y-auto text-sm">
          <p className="font-semibold">{row.label}</p>
          <p className="my-2 text-xs text-muted-foreground">{formatWeekRange(week.start, week.end)}, in {row.unit === "AUD" ? "dollars" : row.unit === "PERCENT" ? "percent" : row.unit === "STARS" ? "stars" : "counts"}</p>
          {setting ? <p className="mb-2">Set from {formatFullDay(setting.effectiveFrom)} ({setting.source}). Carried forward until changed.</p> : null}
          <ul className="list-disc space-y-2 pl-4 text-muted-foreground">{row.notes.map((note, i) => <li key={i}>{note}</li>)}</ul>
        </PopoverContent>
      </Popover></Tooltip>
    </TooltipProvider>
  </span>;
}

export function WeekSummary({ week, previous }: { week: WeeklyReportWeek; previous?: WeeklyReportWeek }) {
  const sales = metric(week, "net_sales");
  const difference = metric(week, "sales_difference");
  const target = metric(week, "sales_target");
  const wastage = metric(week, "total_wastage");
  const rating = metric(week, "review_average");
  const verdict = presentWeeklyAssessment(week.assessments?.net_sales);
  const before = (id: string) => previous?.rows.find(row => row.id === id);
  const noComparison = previous ? "No comparison: a week has no value" : "No earlier week loaded";
  const days = (row: WeeklyReportRow) => `${datesWithValues(row)} of 7 days recorded`;
  const salesDelta = weekOnWeek(sales, before("net_sales"), "up");
  const wastageDelta = weekOnWeek(wastage, before("total_wastage"), "down");
  const ratingDelta = weekOnWeek(rating, before("review_average"), "up");
  return <section aria-label="Selected week summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <StatCard label="Sales ex GST" value={reportValue(sales, sales.total)} delta={salesDelta}
      hint={salesDelta ? days(sales) : `${days(sales)}. ${noComparison}`} footer={<SourceNotes row={sales} week={week} />} />
    <StatCard label="Against sales target" value={reportValue(difference, difference.total)}
      delta={{ label: verdict.label, direction: "flat", tone: verdict.tone === "good" ? "good" : verdict.tone === "bad" ? "bad" : "neutral" }}
      hint={`Target ${reportValue(target, target.total)}`} footer={<SourceNotes row={target} week={week} target />} />
    <StatCard label="Recorded wastage" value={reportValue(wastage, wastage.total)} delta={wastageDelta}
      hint={`${days(wastage)} at source cost${wastageDelta ? "" : `. ${noComparison}`}`} footer={<SourceNotes row={wastage} week={week} />} />
    <StatCard label="Review rating" value={reportValue(rating, rating.total)} delta={ratingDelta}
      hint={ratingDelta ? "Weekly average by review date" : noComparison} footer={<SourceNotes row={rating} week={week} />} />
  </section>;
}

export function WeekSalesChart({ week, previous }: { week: WeeklyReportWeek; previous?: WeeklyReportWeek }) {
  const now = metric(week, "net_sales");
  const then = previous?.rows.find(row => row.id === "net_sales");
  const x = week.dates.map(formatDay);
  const widget: ChartWidget = {
    schemaVersion: 2, id: "weekly-sales-by-day", type: "chart", kind: "BAR", stacked: false, horizontal: false, yFormat: "currency",
    title: previous ? "Sales by day, against the week before" : "Sales by day",
    description: "Ex GST. A missing bar is a day with no recorded sales, not zero.",
    series: [
      { key: "week", label: formatWeekRange(week.start, week.end), points: x.map((day, i) => ({ x: day, y: now.days[i] ?? null })) },
      ...(previous && then ? [{ key: "previous", label: formatWeekRange(previous.start, previous.end), points: x.map((day, i) => ({ x: day, y: then.days[i] ?? null })) }] : []),
    ],
  };
  if (!widget.series.some(series => series.points.some(point => point.y !== null))) {
    return <WidgetShell title={widget.title} description={widget.description}><p className="text-sm text-muted-foreground">No daily sales were recorded for this week.</p></WidgetShell>;
  }
  return <WidgetRenderer widget={widget} />;
}

export function WeeklyHistory({ report, week, onSelect }: { report: WeeklyReport; week: WeeklyReportWeek; onSelect: (start: string) => void }) {
  return <Section title="Week by week" description="Select a week to review it.">
    <Table aria-label="Weekly comparison">
      <TableCaption>Weeks run Monday to Sunday, {report.timezone} time. Days recorded do not prove a source is complete.</TableCaption>
      <TableHeader><TableRow><TableHead scope="col">Week</TableHead><TableHead scope="col" className="text-right">Sales ex GST</TableHead><TableHead scope="col" className="text-right">Recorded wastage</TableHead><TableHead scope="col" className="text-right">Review rating</TableHead></TableRow></TableHeader>
      <TableBody>{report.weeks.map(w => <TableRow key={w.start} data-state={w.start === week.start ? "selected" : undefined}>
        <TableHead scope="row"><Button variant="ghost" aria-pressed={w.start === week.start} onClick={() => onSelect(w.start)}>{formatWeekRange(w.start, w.end)}</Button></TableHead>
        {["net_sales", "total_wastage", "review_average"].map(id => {
          const row = metric(w, id);
          return <TableCell className="text-right tabular-nums" key={id}>
            {reportValue(row, row.total)}<span className="ml-2 text-xs text-muted-foreground">{available(row) ? id === "review_average" ? "" : `${datesWithValues(row)}/7 days` : "Unavailable"}</span>
          </TableCell>;
        })}
      </TableRow>)}</TableBody>
    </Table>
  </Section>;
}

export function TargetComparison({ week, actions }: { week: WeeklyReportWeek; actions?: ReactNode }) {
  return <Section title="Targets" actions={actions} description="Sales should reach their target; wastage rates should stay under theirs. No verdict is given when the evidence is incomplete.">
    <Table aria-label="Effective weekly targets">
      <TableHeader><TableRow><TableHead scope="col">Measure</TableHead><TableHead scope="col" className="text-right">Weekly value</TableHead><TableHead scope="col" className="text-right">Effective target</TableHead><TableHead scope="col">Assessment</TableHead><TableHead scope="col">Basis</TableHead></TableRow></TableHeader>
      <TableBody>{[
        ["net_sales", "sales_target", "sales_difference"],
        ["food_sales", "food_target", "food_difference"],
        ["beverage_sales", "beverage_target", "beverage_difference"],
        ["total_wastage_percent", "total_wastage_target_percent"],
        ["food_wastage_percent", "food_wastage_target_percent"],
        ["beverage_wastage_percent", "beverage_wastage_target_percent"],
      ].map(([id, targetId, differenceId]) => {
        const row = metric(week, id);
        const target = metric(week, targetId);
        const result = presentWeeklyAssessment(week.assessments?.[id]);
        const difference = differenceId ? metric(week, differenceId) : undefined;
        return <TableRow key={id}>
          <TableHead scope="row" className="font-medium text-foreground">{row.label}{row.unit === "AUD" ? " (AUD)" : ""}</TableHead>
          <TableCell className="text-right tabular-nums">{reportValue(row, row.total)}</TableCell>
          <TableCell className="text-right tabular-nums"><span className="inline-flex items-center gap-2">{reportValue(target, target.total)}<SourceNotes row={target} week={week} target /></span></TableCell>
          <TableCell><Badge variant={result.tone === "good" ? "success" : result.tone === "bad" ? "conflict" : "missing"}>{result.label}</Badge>{difference ? <span className="ml-2 tabular-nums">{reportValue(difference, difference.total)}</span> : null}</TableCell>
          <TableCell><SourceNotes row={row} week={week} /></TableCell>
        </TableRow>;
      })}</TableBody>
    </Table>
  </Section>;
}

export function DailyDetail({ week }: { week: WeeklyReportWeek }) {
  const rows = ["food_sales", "beverage_sales", "net_sales", "total_wastage"].map(id => metric(week, id));
  return <Section title="Day by day" description="Sales ex GST and recorded wastage at source cost. A dash means no value was recorded. Targets and review ratings are weekly only.">
    <Table aria-label="Daily detail">
      <TableHeader><TableRow><TableHead scope="col">Day</TableHead>{rows.map(row => <TableHead scope="col" className="text-right" key={row.id}>{row.id === "total_wastage" ? "Recorded wastage" : row.label}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{week.dates.map((date, i) => <TableRow key={date}>
        <TableHead scope="row" className="font-medium text-foreground">{formatDay(date)}</TableHead>
        {rows.map(row => <TableCell key={row.id} className="text-right tabular-nums" aria-label={row.days[i] === null ? `${row.label}: unavailable` : undefined}>{reportValue(row, row.days[i])}</TableCell>)}
      </TableRow>)}</TableBody>
    </Table>
    <div className="flex flex-wrap gap-2">{rows.map(row => <span key={row.id} className="text-xs text-muted-foreground">{row.id === "total_wastage" ? "Wastage" : row.label}: <SourceNotes row={row} week={week} /></span>)}</div>
  </Section>;
}
