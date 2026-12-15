"use client";

import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { formatShortDay } from "@/lib/format";
import { formatWeekRange } from "@/components/reports/weekly-figures";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const WEEK_OPTIONS = Array.from({ length: 13 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} week${i ? "s" : ""}` }));

/** Steps the reviewed week through the loaded weeks; the week shown is the one the stat cards and tabs describe. */
export function WeekStepper({ weeks, selected, onSelect }: { weeks: { start: string; end: string }[]; selected?: string; onSelect: (start: string) => void }) {
  const index = weeks.findIndex(week => week.start === selected);
  const current = weeks[index];
  return <div role="group" aria-label="Reviewed week" className="flex items-center gap-2">
    <Button variant="outline" size="icon" aria-label="Previous week" disabled={index <= 0} onClick={() => onSelect(weeks[index - 1].start)}><ChevronLeft aria-hidden="true" /></Button>
    <span className="min-w-48 text-center text-sm font-medium tabular-nums" aria-live="polite">{current ? formatWeekRange(current.start, current.end) : "No week loaded"}</span>
    <Button variant="outline" size="icon" aria-label="Next week" disabled={index < 0 || index >= weeks.length - 1} onClick={() => onSelect(weeks[index + 1].start)}><ChevronRight aria-hidden="true" /></Button>
  </div>;
}

/** Chooses which Monday–Sunday weeks are loaded for comparison and included in the Excel. */
export function ReportRange({ from, weeks, onChange }: { from: string; weeks: number; onChange: (key: "from" | "weeks", value: string) => void }) {
  return <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline"><SlidersHorizontal aria-hidden="true" />{weeks} week{weeks === 1 ? "" : "s"} from {formatShortDay(from)}</Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="flex w-72 flex-col gap-4" aria-label="Weeks in this report">
      <p className="text-sm text-text-secondary">Choose the weeks to compare. The Excel includes all of them.</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="report-from">First week (Monday)</Label>
        <DatePicker id="report-from" value={from} onChange={value => onChange("from", value)} />
      </div>
      <OptionSelect label="Number of weeks" value={String(weeks)} options={WEEK_OPTIONS} onChange={value => onChange("weeks", value)} className="w-full" />
    </PopoverContent>
  </Popover>;
}
