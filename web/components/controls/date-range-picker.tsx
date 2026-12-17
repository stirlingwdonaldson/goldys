"use client";

import { RiCalendarLine } from "@remixicon/react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useMediaQuery } from "@/hooks/use-media-query";
import { rangeDays, type DateRange } from "@/lib/url-state/period";
import { formatDmy, isoToLocalDate, localDateToIso, nextDraft, parseDmy, type Draft } from "./date-range";

const RangeCalendar = dynamic(() => import("./range-calendar").then(module => module.RangeCalendar), {
  ssr: false,
  loading: () => <Skeleton aria-busy className="m-3 h-80 w-64" />,
});

export interface DateRangePreset {
  label: string;
  range: DateRange;
}

function sameRange(a: Draft, b: DateRange): boolean {
  return a.start === b.start && a.end === b.end;
}

function DateField({ label, value, onCommit }: { label: string; value: string; onCommit: (iso: string) => void }) {
  const [text, setText] = useState(formatDmy(value));
  const valid = parseDmy(text) !== null;
  return (
    <Input
      aria-label={label}
      aria-invalid={!valid || undefined}
      placeholder="dd/mm/yyyy"
      inputMode="numeric"
      className="w-full min-w-0 sm:w-32"
      value={text}
      onChange={event => setText(event.target.value)}
      onBlur={() => {
        const iso = parseDmy(text);
        if (iso) onCommit(iso);
        else setText(formatDmy(value));
      }}
      onKeyDown={event => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

export function DateRangePicker({ value, label, presets, onChange, ariaLabel, className }: {
  value: DateRange;
  label: string;
  presets: DateRangePreset[];
  onChange: (range: DateRange) => void;
  ariaLabel: string;
  className?: string;
}) {
  const twoMonths = useMediaQuery("(min-width: 768px)");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(value);
  const [month, setMonth] = useState(() => isoToLocalDate(value.start));

  function show(range: Draft) {
    setDraft(range);
    if (range.start) setMonth(isoToLocalDate(range.start));
  }

  function onOpenChange(next: boolean) {
    if (next) show(value);
    setOpen(next);
  }

  const complete = draft.start && draft.end ? { start: draft.start, end: draft.end } : null;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button variant="outline" aria-label={`${ariaLabel}: ${label}`} title={label} className={className} />}>
        <RiCalendarLine data-icon="inline-start" />
        <span className="truncate">{label}</span>
      </PopoverTrigger>
      <PopoverContent align="start"
        className="max-h-(--available-height) w-min max-w-(--available-width) gap-0 overflow-y-auto p-0 sm:w-auto sm:flex-row">
        <div role="group" aria-label="Presets"
          className="grid shrink-0 grid-cols-2 gap-1 border-b p-2 sm:flex sm:w-44 sm:flex-col sm:border-r sm:border-b-0">
          {presets.map(preset => (
            <Button
              key={preset.label}
              variant={sameRange(draft, preset.range) ? "secondary" : "ghost"}
              aria-pressed={sameRange(draft, preset.range)}
              size="sm"
              className="justify-start"
              onClick={() => show(preset.range)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <div className="flex min-w-0 flex-col">
          <RangeCalendar
            numberOfMonths={twoMonths ? 2 : 1}
            month={month}
            onMonthChange={setMonth}
            selected={{
              from: draft.start ? isoToLocalDate(draft.start) : undefined,
              to: draft.end ? isoToLocalDate(draft.end) : undefined,
            }}
            onSelect={(_, day) => setDraft(current => nextDraft(current, localDateToIso(day)))}
            className="mx-auto p-3 [--cell-size:--spacing(9)]"
          />
          <div className="flex flex-col gap-3 border-t p-3 sm:flex-row sm:items-center">
            {draft.start ? (
              <div className="flex items-center gap-2">
                <DateField key={`start-${draft.start}`} label="Start date" value={draft.start}
                  onCommit={start => show({ start, end: draft.end && draft.end >= start ? draft.end : start })} />
                <span aria-hidden>–</span>
                {draft.end ? (
                  <DateField key={`end-${draft.end}`} label="End date" value={draft.end}
                    onCommit={end => setDraft({ start: end < draft.start! ? end : draft.start, end })} />
                ) : null}
              </div>
            ) : null}
            <div className="flex items-center gap-2 sm:ml-auto">
              {complete ? (
                <Badge variant="secondary" className="mr-auto sm:mr-2">
                  {rangeDays(complete)} {rangeDays(complete) === 1 ? "day" : "days"} selected
                </Badge>
              ) : null}
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                disabled={!complete}
                onClick={() => {
                  if (!complete) return;
                  onChange(complete);
                  setOpen(false);
                }}
              >
                Apply
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
