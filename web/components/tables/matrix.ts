export interface MatrixRow {
  label: string;
  values: (number | null)[];
}

export interface Total {
  value: number;
  complete: boolean;
}

function total(values: (number | null)[]): Total {
  return {
    value: values.reduce<number>((sum, value) => sum + (value ?? 0), 0),
    complete: values.every(value => value !== null),
  };
}

export function matrixTotals(rows: MatrixRow[], columnCount: number) {
  const rowTotals = rows.map(row => total(row.values));
  const columnTotals = Array.from({ length: columnCount }, (_, column) => total(rows.map(row => row.values[column] ?? null)));
  return { rowTotals, columnTotals, grandTotal: total(rows.flatMap(row => row.values)) };
}
