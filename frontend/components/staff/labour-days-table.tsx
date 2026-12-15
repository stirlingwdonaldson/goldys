import type { LabourSummary } from "@/lib/api";
import { Section } from "@/components/layout/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDay, formatHours } from "@/lib/format";

export function LabourDaysTable({ summary, showWages }: { summary: LabourSummary | null; showWages: boolean }) {
  if (!summary?.days?.length) return null;
  return (
    <Section title="Day by day, by team" description="Recorded rosters and timesheets for the period and the next 14 days." help="A dash means unavailable, including shifts still open. Teams use their Tanda names.">
      <Table>
        <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Team</TableHead><TableHead className="text-right">Rostered hours</TableHead><TableHead className="text-right">Worked hours</TableHead>{showWages && <TableHead className="text-right">Rostered wages</TableHead>}{showWages && <TableHead className="text-right">Recorded wages</TableHead>}</TableRow></TableHeader>
        <TableBody>{summary.days.map((day) => (
          <TableRow key={`${day.date}-${day.department}`}>
            <TableCell className="whitespace-nowrap">{formatDay(day.date)}{day.date > summary.to ? <Badge variant="info" className="ml-2">Upcoming</Badge> : null}</TableCell>
            <TableCell>{day.department}</TableCell>
            <TableCell className="text-right tabular-nums">{formatHours(day.scheduledHours)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatHours(day.actualHours)}</TableCell>
            {showWages && <TableCell className="text-right tabular-nums">{formatCurrency(day.scheduledCost)}</TableCell>}{showWages && <TableCell className="text-right tabular-nums">{formatCurrency(day.actualCost)}</TableCell>}
          </TableRow>
        ))}</TableBody>
      </Table>
    </Section>
  );
}
