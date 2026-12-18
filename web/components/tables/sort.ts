export type SortDirection = "asc" | "desc";
export type SortValue = number | string | null;

export interface TableSort { column: string; direction: SortDirection }

export function sortRows<T>(rows: readonly T[], value: (row: T) => SortValue, direction: SortDirection): T[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    if (typeof left === "number" && typeof right === "number") return (left - right) * sign;
    return String(left).localeCompare(String(right), "en-AU") * sign;
  });
}

export function nextSort(current: TableSort | null, column: string, numeric: boolean): TableSort {
  if (current?.column !== column) return { column, direction: numeric ? "desc" : "asc" };
  return { column, direction: current.direction === "asc" ? "desc" : "asc" };
}
