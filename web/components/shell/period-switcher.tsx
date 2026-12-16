"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parsePeriod, periodLabel, periodOptions, samePeriod, serializePeriod } from "@/lib/url-state/period";
import { useUrlState } from "@/lib/url-state/hooks";

export function PeriodSwitcher() {
  const { period, today, setPeriod } = useUrlState();
  const options = periodOptions(today);
  if (!options.some(option => samePeriod(option, period))) options.unshift(period);
  const items = options.map(option => ({ value: serializePeriod(option), label: periodLabel(option, today) }));
  return (
    <Select
      items={items}
      value={serializePeriod(period)}
      onValueChange={value => {
        const next = typeof value === "string" ? parsePeriod(value) : null;
        if (next) void setPeriod(next);
      }}
    >
      <SelectTrigger aria-label="Period" className="min-w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map(item => (
          <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
