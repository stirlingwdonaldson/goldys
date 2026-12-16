"use client";

import type { RemixiconComponentType } from "@remixicon/react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: RemixiconComponentType;
}

export function SegmentedControl<T extends string>({ options, value, onValueChange, ariaLabel, size = "default", className }: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  return (
    <ToggleGroup aria-label={ariaLabel} className={className} variant="outline" size={size} spacing={0} value={[value]}
      onValueChange={next => {
        const option = options.find(candidate => candidate.value === next[0]);
        if (option) onValueChange(option.value);
      }}>
      {options.map(option => {
        const Icon = option.icon;
        return (
          <ToggleGroupItem key={option.value} value={option.value}>
            {Icon ? <Icon data-icon="inline-start" /> : null}
            {option.label}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
