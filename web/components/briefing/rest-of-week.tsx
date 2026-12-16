import { compare } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { MissingValue } from "@/components/states/missing-value";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatValue } from "@/lib/format";

export interface RestOfWeekDay {
  day: string;
  bookings: number | null;
  bookingsLastYear: number | null;
  rosteredHours: number | null;
  budgetHours: number | null;
}

function Pair({ value, reference, unit, polarity }: {
  value: number | null;
  reference: number | null;
  unit: "count" | "hours";
  polarity: "higherIsBetter" | "lowerIsBetter";
}) {
  if (value === null) return <MissingValue />;
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <span className="font-medium">{formatValue(value, unit)}</span>
      {reference === null ? null : <DeltaChip size="sm" delta={compare({ actual: value, reference, unit, polarity })} />}
    </span>
  );
}

export function RestOfWeek({ days }: { days: RestOfWeekDay[] }) {
  return (
    <Table>
      <TableCaption className="sr-only">Bookings against last year and rostered hours against budget for the rest of the week</TableCaption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="px-3">Day</TableHead>
          <TableHead className="px-3 text-right">Bookings vs last year</TableHead>
          <TableHead className="px-3 text-right">Rostered hours vs budget</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {days.map(day => (
          <TableRow key={day.day}>
            <TableHead scope="row" className="px-3 font-medium text-foreground">{day.day}</TableHead>
            <TableCell className="px-3 text-right"><Pair value={day.bookings} reference={day.bookingsLastYear} unit="count" polarity="higherIsBetter" /></TableCell>
            <TableCell className="px-3 text-right"><Pair value={day.rosteredHours} reference={day.budgetHours} unit="hours" polarity="lowerIsBetter" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
