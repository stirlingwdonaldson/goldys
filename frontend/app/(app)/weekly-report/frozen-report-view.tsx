"use client";

import { useState } from "react";
import type { WeeklyReport } from "@/lib/api/types";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/format";
import { formatWeekRange } from "@/components/reports/weekly-figures";
import { WastageReasons, StockCounts } from "./inventory-panels";
import { WeekSummary, TargetComparison, reportValue } from "./report-sections";

export function FrozenReportView({ report }: { report: WeeklyReport }) {
  const [selected, setSelected] = useState(report.weeks[0]?.start ?? "");
  const week = report.weeks.find(item => item.start === selected) ?? report.weeks[0];
  if (!week) return <p>No weeks are present in this retained report.</p>;
  return <div className="min-w-0 space-y-6">
    <Tabs value={week.start} onValueChange={setSelected}>
      <div className="overflow-x-auto"><TabsList aria-label="Retained report weeks">{report.weeks.map(item => <TabsTrigger key={item.start} value={item.start}>{formatWeekRange(item.start, item.end)}</TabsTrigger>)}</TabsList></div>
    </Tabs>
    <p className="text-sm text-muted-foreground">{formatWeekRange(week.start, week.end)}, {report.timezone} time. A dash means no value was recorded. These figures and their notes are frozen; issuing them does not prove the sources were complete.</p>
    <WeekSummary week={week} previous={report.weeks[report.weeks.indexOf(week) - 1]} />
    <TargetComparison week={week} />
    <section aria-label="Retained report fields" className="space-y-4">
      <h3 className="text-sm font-semibold">All retained fields</h3>
      <Table aria-label="Retained weekly and daily values">
        <TableHeader><TableRow><TableHead>Field</TableHead><TableHead>Unit</TableHead><TableHead className="text-right">Weekly value</TableHead><TableHead>Status</TableHead>{week.dates.map(day => <TableHead key={day} className="text-right">{formatDay(day)}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{week.rows.map(row => <TableRow key={row.id}>
          <TableHead scope="row">{row.label}</TableHead><TableCell>{row.unit}</TableCell><TableCell className="text-right tabular-nums">{reportValue(row, row.total)}</TableCell>
          <TableCell><Badge variant={row.total === null || row.status === "UNAVAILABLE" ? "missing" : "neutral"}>{row.status}</Badge></TableCell>
          {week.dates.map((day, i) => <TableCell key={day} className="text-right tabular-nums">{reportValue(row, row.days[i] ?? null)}</TableCell>)}
        </TableRow>)}</TableBody>
      </Table>
      <div className="space-y-4">{week.rows.map(row => <div key={row.id} className="text-sm"><h4 className="font-medium">{row.label}</h4><p className="text-muted-foreground">{row.notes.join(" · ")}</p></div>)}</div>
    </section>
    <WastageReasons week={week} />
    <StockCounts week={week} />
  </div>;
}
