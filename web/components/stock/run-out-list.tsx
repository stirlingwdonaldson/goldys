import { EmptyState } from "@/components/states/empty-state";
import { Notice } from "@/components/states/notice";
import { StatusBadge } from "@/components/states/status-badge";
import type { StockCoverItem } from "@/lib/api/types";
import { uncheckedReason, type CoverCheck } from "@/lib/stock/cover";
import { dayLabel } from "@/lib/url-state/period";

function ItemRow({ item, children }: { item: StockCoverItem; children: React.ReactNode }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-2">
      <span className="min-w-0">{item.description}<span className="block text-xs text-muted-foreground">{item.supplierName ?? "No supplier"}{item.status === "SHORTFALL_OPEN_ORDER" ? " · on order" : ""}</span></span>
      <span className="shrink-0 tabular-nums">{children}</span>
    </li>
  );
}

export function RunOutList({ check, days }: { check: CoverCheck; days: number }) {
  if (check.allClear) return <EmptyState message={`Nothing looks short in the next ${days} days`} />;
  const count = check.unchecked.length;
  return (
    <div className="flex flex-col gap-3 text-sm">
      {check.missing.map(reason => <Notice key={reason} tone="caution">{reason}.</Notice>)}
      {check.short.length ? (
        <ul aria-label="May run out" className="flex flex-col divide-y">
          {check.short.map(item => (
            <ItemRow key={item.stockCode} item={item}>{item.firstShortfallDate ? `Short ${dayLabel(item.firstShortfallDate)}` : "Short"}</ItemRow>
          ))}
        </ul>
      ) : null}
      {count ? (
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground">
            {count} {count === 1 ? "item" : "items"} couldn&apos;t be checked, so {count === 1 ? "it isn't" : "they aren't"} counted as covered
          </p>
          <ul aria-label="Couldn't be checked" className="flex flex-col divide-y">
            {check.unchecked.map(item => (
              <ItemRow key={item.stockCode} item={item}><StatusBadge status="missing" label={uncheckedReason(item)} /></ItemRow>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
