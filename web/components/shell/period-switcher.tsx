"use client";

import { DateRangePicker } from "@/components/controls/date-range-picker";
import { periodFromRange, periodLabel, periodPresets, periodRange } from "@/lib/url-state/period";
import { useUrlState } from "@/lib/url-state/hooks";

export function PeriodSwitcher({ className }: { className?: string }) {
  const { period, today, setPeriod } = useUrlState();
  return (
    <DateRangePicker
      ariaLabel="Period"
      className={className}
      label={periodLabel(period, today)}
      value={periodRange(period)}
      presets={periodPresets(today).map(preset => ({ label: preset.label, range: periodRange(preset.period) }))}
      onChange={range => void setPeriod(periodFromRange(range))}
    />
  );
}
