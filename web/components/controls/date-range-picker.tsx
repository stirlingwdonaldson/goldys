"use client";

import { RiCalendarLine } from "@remixicon/react";
import { useState } from "react";
import { enAU } from "react-day-picker/locale";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMediaQuery } from "@/hooks/use-media-query";
import { rangeDays, type DateRange } from "@/lib/url-state/period";
import { formatDmy, isoToLocalDate, localDateToIso, nextDraft, parseDmy, type Draft } from "./date-range";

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
      className="w-32"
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
      <PopoverTrigger render={<Button variant="outline" aria-label={`${ariaLabel}: ${label}`} className={className} />}>
        <RiCalendarLine data-icon="inline-start" />
        <span className="truncate">{label}</span>
      </PopoverTrigger>
      <PopoverContent align="start"
        className="max-h-(--available-height) w-auto max-w-(--available-width) gap-0 overflow-y-auto p-0 sm:flex-row">
        <div role="group" aria-label="Presets"
          className="flex shrink-0 flex-wrap gap-1 border-b p-2 sm:w-44 sm:flex-col sm:flex-nowrap sm:border-r sm:border-b-0">
          {presets.map(preset => (
            <Button
              key={preset.label}
              variant={sameRange(draft, preset.range) ? "secondary" : "ghost"}
              aria-pressed={sameRange(draft, preset.range)}
              size="sm"
              className="sm:justify-start"
              onClick={() => show(preset.range)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <div className="flex min-w-0 flex-col">
          <Calendar
            mode="range"
            locale={enAU}
            weekStartsOn={1}
            numberOfMonths={twoMonths ? 2 : 1}
            showOutsideDays={false}
            month={month}
            onMonthChange={setMonth}
            selected={{
              from: draft.start ? isoToLocalDate(draft.start) : undefined,
              to: draft.end ? isoToLocalDate(draft.end) : undefined,
            }}
            onSelect={(_, day) => setDraft(current => nextDraft(current, localDateToIso(day)))}
            className="p-3 [--cell-size:--spacing(9)] max-sm:w-full"
          />
          <div className="flex flex-wrap items-center gap-2 border-t p-3">
            {draft.start ? (
              <>
                <DateField key={`start-${draft.start}`} label="Start date" value={draft.start}
                  onCommit={start => show({ start, end: draft.end && draft.end >= start ? draft.end : start })} />
                <span aria-hidden>–</span>
                {draft.end ? (
                  <DateField key={`end-${draft.end}`} label="End date" value={draft.end}
                    onCommit={end => setDraft({ start: end < draft.start! ? end : draft.start, end })} />
                ) : null}
                {complete ? (
                  <Badge variant="secondary">
                    {rangeDays(complete)} {rangeDays(complete) === 1 ? "day" : "days"} selected
                  </Badge>
                ) : null}
              </>
            ) : null}
            <div className="ml-auto flex gap-2">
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
