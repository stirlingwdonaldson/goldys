"use client";

import { useEffect, useRef } from "react";
import { formatTarget } from "@/lib/plan/target-display";
import type { TargetGrid as TargetGridModel } from "@/lib/plan/targets";
import { MONTHS } from "@/lib/url-state/period";
import { cn } from "@/lib/utils";
import { TargetCellEditor } from "./target-cell-editor";

interface PendingRow {
  label: string;
  needs: string;
}

function monthSpans(weeks: readonly string[]): { label: string; span: number }[] {
  const spans: { label: string; span: number }[] = [];
  for (const week of weeks) {
    const label = MONTHS[Number(week.slice(5, 7)) - 1].slice(0, 3);
    if (spans.at(-1)?.label === label) spans.at(-1)!.span += 1;
    else spans.push({ label, span: 1 });
  }
  return spans;
}

const STICKY = "sticky left-0 z-10 [background:linear-gradient(var(--card),var(--card)),var(--backdrop-base)] shadow-[inset_-1px_0_0_var(--border)]";

export function TargetGrid({ grid, pending, currentWeek, returnPath }: {
  grid: TargetGridModel;
  pending: readonly PendingRow[];
  currentWeek: string | null;
  returnPath: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = scroller.current;
    const column = container?.querySelector<HTMLElement>("[data-current-week]");
    if (!container || !column) return;
    container.scrollLeft = Math.max(0, column.offsetLeft - container.clientWidth / 2);
  }, []);
  const groups = grid.rows.reduce<string[]>((list, row) => (list.includes(row.def.group) ? list : [...list, row.def.group]), []);
  const columns = grid.weeks.length + 1;
  return (
    <div ref={scroller} className="relative overflow-x-auto overscroll-x-contain" tabIndex={0} role="region"
      aria-label={`Weekly targets for the financial year ending June ${grid.endYear}`}>
      <table className="w-max border-separate border-spacing-0 text-xs tabular-nums">
        <caption className="sr-only">Weekly targets by metric. Each cell opens an editor for that week.</caption>
        <thead>
          <tr>
            <th scope="col" rowSpan={2} className={cn(STICKY, "z-20 min-w-32 border-b px-4 text-left align-bottom font-medium text-muted-foreground")}>
              <span className="sr-only">Metric</span>
            </th>
            {monthSpans(grid.weeks).map((month, index) => (
              <th key={`${month.label}-${index}`} scope="colgroup" colSpan={month.span}
                className="border-l px-2 pt-2 pb-1 text-left font-medium text-foreground">
                {month.label}
              </th>
            ))}
          </tr>
          <tr>
            {grid.weeks.map((week, index) => {
              const monthStart = index === 0 || week.slice(5, 7) !== grid.weeks[index - 1].slice(5, 7);
              const current = week === currentWeek;
              return (
                <th key={week} scope="col" data-current-week={current || undefined}
                  className={cn("border-b px-1 pb-2 text-center font-normal text-muted-foreground", monthStart && "border-l",
                    current && "rounded-t-md bg-primary/8 font-medium text-primary")}>
                  <span className="sr-only">Week of </span>{Number(week.slice(8, 10))}
                  {current ? <span className="sr-only"> (this week)</span> : null}
                </th>
              );
            })}
          </tr>
        </thead>
        {groups.map(group => (
          <tbody key={group}>
            <tr>
              <th scope="colgroup" colSpan={columns} className="px-4 pt-4 pb-1 text-left text-xs font-medium text-muted-foreground">
                <span className="sticky left-4">{group}</span>
              </th>
            </tr>
            {grid.rows.filter(row => row.def.group === group).map(row => (
              <tr key={row.def.key}>
                <th scope="row" className={cn(STICKY, "px-4 py-0.5 text-left text-sm font-normal text-foreground")}>
                  <span className="sr-only">{group}, </span>{row.def.label}
                </th>
                {row.cells.map((cell, index) => {
                  const week = grid.weeks[index];
                  const text = formatTarget(row.def.kind, cell.values);
                  const current = week === currentWeek;
                  return (
                    <td key={week} className={cn("p-0.5", current && "bg-primary/8")}>
                      <TargetCellEditor def={row.def} week={week} cell={cell} returnPath={returnPath} current={current}
                        className={cn("flex h-8 w-full min-w-16 items-center justify-end rounded-md px-2 outline-none transition-colors",
                          "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-muted",
                          cell.setThisWeek ? "font-medium text-foreground" : "text-muted-foreground")}>
                        {text ?? <span aria-label="No target">—</span>}
                      </TargetCellEditor>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        ))}
        <tbody>
          <tr>
            <th scope="colgroup" colSpan={columns} className="px-4 pt-4 pb-1 text-left text-xs font-medium text-muted-foreground">
              <span className="sticky left-4">Not yet available</span>
            </th>
          </tr>
          {pending.map(row => (
            <tr key={row.label}>
              <th scope="row" className={cn(STICKY, "px-4 py-1.5 text-left text-sm font-normal text-muted-foreground")}>{row.label}</th>
              <td colSpan={grid.weeks.length} className="px-2 py-1.5 text-muted-foreground">
                <span className="sticky left-36">{row.needs}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
