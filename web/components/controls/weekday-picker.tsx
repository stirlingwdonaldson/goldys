"use client";

import { Field, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export function WeekdayPicker({ id, label, value, onValueChange }: {
  id: string;
  label: string;
  value: readonly number[];
  onValueChange: (days: number[]) => void;
}) {
  return (
    <Field>
      <FieldLabel id={id}>{label}</FieldLabel>
      <ToggleGroup aria-labelledby={id} multiple variant="outline" size="sm" spacing={0} className="w-full"
        value={value.map(String)}
        onValueChange={next => onValueChange(next.map(Number).toSorted((a, b) => a - b))}>
        {DAYS.map((day, index) => (
          <ToggleGroupItem key={day} value={String(index)} aria-label={FULL[index]} className="min-w-0 flex-1 px-0 text-xs">{day}</ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  );
}
