"use client";

import { useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { timeOptions, type TimeOption } from "./time-options";

export function TimeSelect({ name, value, onValueChange, label, stepMinutes = 15, leadingOptions, className }: {
  name: string;
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  stepMinutes?: number;
  leadingOptions?: readonly TimeOption[];
  className?: string;
}) {
  const options = useMemo(() => [...(leadingOptions ?? []), ...timeOptions(stepMinutes, value)], [leadingOptions, stepMinutes, value]);
  return (
    <Select name={name} required items={options} value={value}
      onValueChange={next => { if (typeof next === "string") onValueChange(next); }}>
      <SelectTrigger aria-label={label} className={cn("w-full tabular-nums", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="max-h-72">
        {options.map(option => <SelectItem key={option.value} value={option.value} className="tabular-nums">{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
