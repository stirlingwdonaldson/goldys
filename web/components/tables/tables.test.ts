import { describe, expect, it } from "vitest";
import { matrixTotals } from "./matrix";
import { nextSort, sortRows } from "./sort";
import { sortableBy } from "./url-sorting";

describe("sortRows", () => {
  const rows = [{ v: 3 }, { v: null }, { v: 10 }, { v: 1 }];
  it("sorts numbers both ways and keeps missing values last", () => {
    expect(sortRows(rows, row => row.v, "asc").map(row => row.v)).toEqual([1, 3, 10, null]);
    expect(sortRows(rows, row => row.v, "desc").map(row => row.v)).toEqual([10, 3, 1, null]);
  });
  it("starts numeric columns high to low and text columns A to Z", () => {
    expect(nextSort(null, "sales", true)).toEqual({ column: "sales", direction: "desc" });
    expect(nextSort(null, "name", false)).toEqual({ column: "name", direction: "asc" });
    expect(nextSort({ column: "name", direction: "asc" }, "name", false).direction).toBe("desc");
  });
});

describe("sortableBy", () => {
  it("turns off sorting for columns the server can't order by", () => {
    const columns = sortableBy<{ a: number }>(["a"], [{ id: "a", header: "A", value: row => row.a }, { id: "b", header: "B", value: () => null }]);
    expect(columns.map(column => column.sortable)).toEqual([undefined, false]);
  });
});

describe("matrixTotals", () => {
  it("adds rows and columns and marks any total with a gap incomplete", () => {
    const totals = matrixTotals([
      { label: "Food", values: [10, 20] },
      { label: "Bev", values: [5, null] },
    ], 2);
    expect(totals.rowTotals).toEqual([{ value: 30, complete: true }, { value: 5, complete: false }]);
    expect(totals.columnTotals).toEqual([{ value: 15, complete: true }, { value: 20, complete: false }]);
    expect(totals.grandTotal).toEqual({ value: 35, complete: false });
  });
});
