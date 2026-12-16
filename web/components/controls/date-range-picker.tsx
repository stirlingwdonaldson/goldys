"use client";

import { RiCalendarLine } from "@remixicon/react";
import { useState } from "react";
import { enAU } from "react-day-picker/locale";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

export function DateRangePicker({ value, label, presets, onChange, ariaLabel }: {
  value: DateRange;
  label: string;
  presets: DateRangePreset[];
  onChange: (range: DateRange) => void;
  ariaLabel: string;
}) {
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
      <PopoverTrigger render={<Button variant="outline" aria-label={`${ariaLabel}: ${label}`} />}>
        <RiCalendarLine data-icon="inline-start" />
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] flex-row gap-0 p-0">
        <div role="group" aria-label="Presets" className="flex w-44 shrink-0 flex-col gap-1 border-r p-2 max-sm:hidden">
          {presets.map(preset => (
            <Button
              key={preset.label}
              variant={sameRange(draft, preset.range) ? "secondary" : "ghost"}
              aria-pressed={sameRange(draft, preset.range)}
              className="justify-start"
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
            numberOfMonths={2}
            showOutsideDays={false}
            month={month}
            onMonthChange={setMonth}
            selected={{
              from: draft.start ? isoToLocalDate(draft.start) : undefined,
              to: draft.end ? isoToLocalDate(draft.end) : undefined,
            }}
            onSelect={(_, day) => setDraft(current => nextDraft(current, localDateToIso(day)))}
            className="p-3 [--cell-size:--spacing(9)]"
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
