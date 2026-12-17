"use client";

import type { DateRange, PropsRange } from "react-day-picker";
import { enAU } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";

export function RangeCalendar({ numberOfMonths, month, onMonthChange, selected, onSelect, className }: {
  numberOfMonths: number;
  month: Date;
  onMonthChange: (month: Date) => void;
  selected: DateRange;
  onSelect: NonNullable<PropsRange["onSelect"]>;
  className?: string;
}) {
  return (
    <Calendar mode="range" locale={enAU} weekStartsOn={1} showOutsideDays={false} numberOfMonths={numberOfMonths}
      month={month} onMonthChange={onMonthChange} selected={selected} onSelect={onSelect} className={className} />
  );
}
