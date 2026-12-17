"use client";

import { UnitInput } from "@/components/controls/unit-input";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldGroup } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { describeSource } from "@/lib/plan/target-display";
import { toEntered, unitOf, type TargetCell, type TargetRowDef } from "@/lib/plan/targets";
import { formatDay } from "@/lib/url-state/period";

export const SAVE_TARGET_ACTION = "/plan/targets/save";

export function TargetCellEditor({ def, week, cell, returnPath, children, className, current }: {
  def: TargetRowDef;
  week: string;
  cell: TargetCell;
  returnPath: string;
  children: React.ReactNode;
  className?: string;
  current?: boolean;
}) {
  const entered = cell.values.map(value => (value === null ? null : toEntered(def.kind, value)));
  const id = `target-${def.key}-${week}`;
  const source = describeSource(cell.source);
  const origin = cell.setFrom === null
    ? "No target set"
    : cell.setThisWeek ? `Set for this week${source ? ` · ${source}` : ""}` : `Carried from ${formatDay(cell.setFrom, true)}${source ? ` · ${source}` : ""}`;
  return (
    <Popover>
      <PopoverTrigger className={className} aria-label={`${def.group}, ${def.label}, week of ${formatDay(week, true)}${current ? ", this week" : ""}: edit`}>
        {children}
      </PopoverTrigger>
      <PopoverContent className="w-72" align="center">
        <PopoverHeader>
          <PopoverTitle>{def.group} · {def.label}</PopoverTitle>
          <PopoverDescription>Week of {formatDay(week, true)}. {origin}.</PopoverDescription>
        </PopoverHeader>
        <form method="post" action={SAVE_TARGET_ACTION} className="flex flex-col gap-4">
          <input type="hidden" name="row" value={def.key} />
          <input type="hidden" name="week" value={week} />
          <input type="hidden" name="return" value={returnPath} />
          <FieldGroup className="gap-3">
            {def.kind === "band" ? (
              <div className="grid grid-cols-2 gap-3">
                <UnitInput id={`${id}-min`} name="min" unit={unitOf(def.kind)} defaultValue={entered[0]} label="Minimum" />
                <UnitInput id={`${id}-max`} name="max" unit={unitOf(def.kind)} defaultValue={entered[1]} label="Maximum" />
              </div>
            ) : (
              <UnitInput id={id} name="value" unit={unitOf(def.kind)} defaultValue={entered[0]} label="Target" />
            )}
            <FieldDescription>Changes this week only.</FieldDescription>
          </FieldGroup>
          <Button type="submit" className="self-end">Save</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
