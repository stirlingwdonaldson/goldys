"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SCOPES, type Scope } from "@/lib/url-state/parsers";
import { useUrlState } from "@/lib/url-state/hooks";

const LABELS: Record<Scope, string> = { food: "Food", bev: "Bev", both: "Both" };

export function ScopeToggle({ className }: { className?: string }) {
  const { scope, setScope } = useUrlState();
  return (
    <ToggleGroup
      aria-label="Food, Bev or Both"
      className={className}
      variant="outline"
      spacing={0}
      value={[scope]}
      onValueChange={value => {
        const next = SCOPES.find(option => option === value[0]);
        if (next) void setScope(next);
      }}
    >
      {SCOPES.map(option => (
        <ToggleGroupItem key={option} value={option}>{LABELS[option]}</ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
