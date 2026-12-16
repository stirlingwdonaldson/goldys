import { MissingValue } from "@/components/states/missing-value";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatValue, type Unit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { matrixTotals, type MatrixRow, type Total } from "./matrix";
import type { Density } from "./data-table";

const CELL: Record<Density, string> = { comfortable: "h-10 px-3", compact: "h-8 px-2 text-xs" };

function TotalValue({ total, unit }: { total: Total; unit: Unit }) {
  return (
    <span className={cn(!total.complete && "underline decoration-caution decoration-dotted decoration-2 underline-offset-4")}
      title={total.complete ? undefined : "Incomplete: a value is missing"}>
      {formatValue(total.value, unit)}
      {total.complete ? null : <span className="sr-only"> (incomplete)</span>}
    </span>
  );
}

export function MatrixTable({ columns, rows, unit, caption, rowHeader, density = "comfortable" }: {
  columns: string[];
  rows: MatrixRow[];
  unit: Unit;
  caption: string;
  rowHeader: string;
  density?: Density;
}) {
  const { rowTotals, columnTotals, grandTotal } = matrixTotals(rows, columns.length);
  const cell = CELL[density];
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={cell}>{rowHeader}</TableHead>
          {columns.map(column => <TableHead key={column} className={cn(cell, "text-right")}>{column}</TableHead>)}
          <TableHead className={cn(cell, "text-right")}>Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, rowIndex) => (
          <TableRow key={row.label}>
            <TableHead scope="row" className={cn(cell, "font-medium text-foreground")}>{row.label}</TableHead>
            {row.values.map((value, index) => (
              <TableCell key={columns[index]} className={cn(cell, "text-right")}>
                {value === null ? <MissingValue /> : formatValue(value, unit)}
              </TableCell>
            ))}
            <TableCell className={cn(cell, "text-right font-medium")}><TotalValue total={rowTotals[rowIndex]} unit={unit} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <TableRow className="hover:bg-transparent">
          <TableHead scope="row" className={cn(cell, "font-medium text-foreground")}>Total</TableHead>
          {columnTotals.map((total, index) => (
            <TableCell key={columns[index]} className={cn(cell, "text-right")}><TotalValue total={total} unit={unit} /></TableCell>
          ))}
          <TableCell className={cn(cell, "text-right")}><TotalValue total={grandTotal} unit={unit} /></TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
