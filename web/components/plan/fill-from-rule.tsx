"use client";

import { RiMagicLine } from "@remixicon/react";
import { useState } from "react";
import { SegmentedControl } from "@/components/controls/segmented-control";
import { SelectControl } from "@/components/controls/select-control";
import { UnitInput } from "@/components/controls/unit-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldTitle } from "@/components/ui/field";
import { TARGET_ROWS, unitOf } from "@/lib/plan/targets";
import { formatDay } from "@/lib/url-state/period";

export const FILL_TARGETS_ACTION = "/plan/targets/fill";

type RuleKind = "set" | "step" | "lastYear";

const RULES: { value: RuleKind; label: string }[] = [
  { value: "set", label: "Same value" },
  { value: "step", label: "Step" },
  { value: "lastYear", label: "Last year ±%" },
];

export function FillFromRule({ weeks, initialFrom, returnPath }: {
  weeks: readonly string[];
  initialFrom: string;
  returnPath: string;
}) {
  const [rowKey, setRowKey] = useState<string>(TARGET_ROWS[0].key);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(weeks.at(-1)!);
  const [rule, setRule] = useState<RuleKind>("set");
  const def = TARGET_ROWS.find(row => row.key === rowKey)!;
  const rules = RULES.filter(option => (option.value === "step" ? def.kind !== "band" : option.value === "lastYear" ? !!def.actualRow : true));
  const activeRule = rules.some(option => option.value === rule) ? rule : "set";
  const weekOptions = weeks.map(week => ({ value: week, label: formatDay(week, false) }));
  const count = weeks.filter(week => week >= from && week <= to).length;
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <RiMagicLine data-icon="inline-start" />
        Fill from rule
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form method="post" action={FILL_TARGETS_ACTION} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Fill from rule</DialogTitle>
            <DialogDescription>Sets each week in the range. You can still change single weeks afterwards.</DialogDescription>
          </DialogHeader>
          <input type="hidden" name="row" value={def.key} />
          <input type="hidden" name="from" value={from} />
          <input type="hidden" name="to" value={to} />
          <input type="hidden" name="rule" value={activeRule} />
          <input type="hidden" name="return" value={returnPath} />
          <FieldGroup>
            <SelectControl id="fill-row" label="Target" value={rowKey} onValueChange={setRowKey}
              options={TARGET_ROWS.map(row => ({ value: row.key, label: `${row.group} · ${row.label}` }))} />
            <div className="flex flex-wrap gap-3">
              <SelectControl id="fill-from" label="From week of" value={from} options={weekOptions}
                onValueChange={next => { setFrom(next); if (next > to) setTo(next); }} />
              <SelectControl id="fill-to" label="To week of" value={to} options={weekOptions.filter(option => option.value >= from)} onValueChange={setTo} />
            </div>
            <Field>
              <FieldTitle>Rule</FieldTitle>
              <SegmentedControl ariaLabel="Rule" options={rules} value={activeRule} onValueChange={setRule} size="sm" className="w-fit" />
            </Field>
            {activeRule === "set" ? (
              def.kind === "band" ? (
                <div className="grid grid-cols-2 gap-3">
                  <UnitInput id="fill-min" name="min" label="Minimum" unit={unitOf(def.kind)} />
                  <UnitInput id="fill-max" name="max" label="Maximum" unit={unitOf(def.kind)} />
                </div>
              ) : <UnitInput id="fill-value" name="value" label="Value" unit={unitOf(def.kind)} />
            ) : null}
            {activeRule === "step" ? (
              <div className="grid grid-cols-2 gap-3">
                <UnitInput id="fill-step-from" name="stepFrom" label={`Week of ${formatDay(from, false)}`} unit={unitOf(def.kind)} />
                <UnitInput id="fill-step-to" name="stepTo" label={`Week of ${formatDay(to, false)}`} unit={unitOf(def.kind)} />
              </div>
            ) : null}
            {activeRule === "lastYear" ? (
              <UnitInput id="fill-percent" name="percent" label="Change on last year" unit="percent"
                description="Uses each week's sales a year earlier. Weeks with a missing day last year are left as they are." />
            ) : null}
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancel</DialogClose>
            <Button type="submit">Fill {count} {count === 1 ? "week" : "weeks"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
