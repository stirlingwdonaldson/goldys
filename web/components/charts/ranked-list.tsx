import Link from "next/link";

export interface RankedItem {
  key: string;
  label: string;
  value: number;
  display: string;
  detail?: React.ReactNode;
  muted?: boolean;
  href?: string;
  openLabel?: string;
}

export function RankedList({ items, caption }: { items: readonly RankedItem[]; caption: string }) {
  const max = Math.max(0, ...items.map(item => item.value));
  return (
    <ol aria-label={caption} className="flex flex-col gap-3">
      {items.map((item, index) => (
        <li key={item.key} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm">
          <span className="text-xs text-muted-foreground tabular-nums">{item.muted ? "" : index + 1}</span>
          {item.href ? (
            <Link href={item.href} scroll={false} aria-label={item.openLabel} title={item.label}
              className="truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{item.label}</Link>
          ) : <span className="truncate" title={item.label}>{item.label}</span>}
          <span className="text-right font-medium tabular-nums">{item.display}</span>
          <span aria-hidden className="col-start-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <span className={item.muted ? "block h-full rounded-full bg-muted-foreground/40" : "block h-full rounded-full bg-(--chart-1)"} style={{ width: `${max ? (item.value / max) * 100 : 0}%` }} />
          </span>
          <span className="col-start-3 text-right text-xs text-muted-foreground tabular-nums">{item.detail}</span>
        </li>
      ))}
    </ol>
  );
}
