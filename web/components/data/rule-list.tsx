import type { RuleLine } from "@/lib/data/conflicts";

export function RuleList({ rules }: { rules: readonly (RuleLine & { changed: string })[] }) {
  return (
    <ul aria-label="Rules" className="flex flex-col divide-y">
      {rules.map(rule => (
        <li key={rule.id} className="@container py-2.5 first:pt-0 last:pb-0">
          <div className="flex flex-col gap-0.5 @lg:flex-row @lg:items-baseline @lg:justify-between @lg:gap-4">
            <span className="min-w-0">
              <span className="font-medium">{rule.subject}</span>
              <span className="block text-sm text-muted-foreground">{rule.rule}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">Changed {rule.changed} by {rule.updatedBy}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
