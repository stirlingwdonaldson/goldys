"use client";

import { SegmentedControl } from "@/components/controls/segmented-control";
import { SCOPES, type Scope } from "@/lib/url-state/parsers";
import { useUrlState } from "@/lib/url-state/hooks";

const LABELS: Record<Scope, string> = { food: "Food", bev: "Bev", both: "Both" };
const OPTIONS = SCOPES.map(value => ({ value, label: LABELS[value] }));

export function ScopeToggle({ className }: { className?: string }) {
  const { scope, setScope } = useUrlState();
  return (
    <SegmentedControl ariaLabel="Food, Bev or Both" className={className} options={OPTIONS} value={scope}
      onValueChange={next => void setScope(next)} />
  );
}
