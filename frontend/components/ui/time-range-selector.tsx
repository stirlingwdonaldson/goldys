"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { parseIsoDate, toIsoDate } from "@/components/ui/date-picker";
import { cn } from "@/lib/utils";

export interface DateRange {
  from: string;
  to: string;
}

type Preset = "today" | "week" | "month" | "year";

const PRESETS: { id: Preset; label: string; daysBack: number }[] = [
  { id: "today", label: "Today", daysBack: 0 },
  { id: "week", label: "Past week", daysBack: 6 },
  { id: "month", label: "Past month", daysBack: 29 },
  { id: "year", label: "Past year", daysBack: 364 },
];

export function presetRange(preset: Preset, now = new Date()): DateRange {
  const from = new Date(now);
  from.setDate(from.getDate() - (PRESETS.find((p) => p.id === preset)?.daysBack ?? 0));
  return { from: toIsoDate(from), to: toIsoDate(now) };
}

export function defaultRange(now = new Date()): DateRange {
  return presetRange("month", now);
}

function matchPreset(value: DateRange): Preset | "custom" {
  for (const p of PRESETS) {
    const r = presetRange(p.id);
    if (r.from === value.from && r.to === value.to) return p.id;
  }
  return "custom";
}

function formatRangeLabel(value: DateRange): string {
  const from = parseIsoDate(value.from);
  const to = parseIsoDate(value.to);
  if (!from || !to) return "Custom range";
  const fmt = (d: Date) => d.toLocaleDateString("en-AU", { day: "numeric", month: "short", ...(from.getFullYear() !== to.getFullYear() ? { year: "numeric" as const } : {}) });
  if (from.getTime() === to.getTime()) return fmt(from);
  return `${fmt(from)} – ${fmt(to)}`;
}

interface TimeRangeSelectorProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}

export function TimeRangeSelector({ value, onChange, className }: TimeRangeSelectorProps) {
  const [open, setOpen] = useState(false);
  const active = matchPreset(value);

  return (
    <div className={cn("flex min-w-0 max-w-full flex-wrap items-center gap-2", className)}>
      <div className="inline-flex flex-wrap items-center gap-0.5 rounded-2lg bg-background-tertiary-default p-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={active === p.id}
            onClick={() => onChange(presetRange(p.id))}
            className="rounded-md px-2.5 py-1 text-body-regular text-text-secondary transition-[background-color,color,box-shadow] hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring aria-pressed:bg-segmented-control-selected-background aria-pressed:text-body-medium aria-pressed:text-text-primary aria-pressed:shadow-2xs"
          >
            {p.label}
          </button>
        ))}
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={active === "custom"}
            aria-label={`Custom date range: ${parseIsoDate(value.from)?.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })} to ${parseIsoDate(value.to)?.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}, inclusive`}
            className="h-auto min-h-9 max-w-full gap-1.5 whitespace-normal py-1 text-left aria-pressed:border-accent-500 aria-pressed:ring-1 aria-pressed:ring-accent-500"
          >
            <CalendarIcon className="size-4" aria-hidden="true" />
            {formatRangeLabel(value)}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="range"
            selected={{ from: parseIsoDate(value.from), to: parseIsoDate(value.to) }}
            defaultMonth={parseIsoDate(value.from)}
            weekStartsOn={1}
            onSelect={(range) => {
              if (range?.from && range.to) {
                onChange({ from: toIsoDate(range.from), to: toIsoDate(range.to) });
                setOpen(false);
              }
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
