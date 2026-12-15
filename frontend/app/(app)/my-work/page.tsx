"use client";

import { useMemo, useState } from "react";
import { CircleCheck, Info } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { TablePagination, useClientPagination } from "@/components/data-table/table-pagination";
import { FocusSwitcher, PrioritisedWorkList } from "@/components/my-work/work-list";
import { useFocus, useWorkQueue } from "@/components/my-work/use-work-queue";
import { CATEGORY_LABEL, filterByFocus, type WorkCategory } from "@/lib/work-queue";

type CategoryFilter = WorkCategory | "all";

const PAGE_SIZE = 25;

export default function MyWorkPage() {
  const { data, isPending: loading, error, refetch: reload } = useWorkQueue();
  const [focus, setFocus] = useFocus();
  const [category, setCategory] = useState<CategoryFilter>("all");

  const inFocus = useMemo(() => filterByFocus(data?.items ?? [], focus), [data, focus]);
  const visible = category === "all" ? inFocus : inFocus.filter((i) => i.category === category);
  const counts = useMemo(() => {
    const c: Record<CategoryFilter, number> = { all: inFocus.length, decision: 0, source: 0, invoice: 0, recompute: 0 };
    for (const i of inFocus) c[i.category] += 1;
    return c;
  }, [inFocus]);

  const { pageRows, pagination } = useClientPagination(visible, `${focus}-${category}`, PAGE_SIZE);

  if (loading) return <LoadingState rows={4} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Couldn't load your work"
        message={error?.message ?? "Nothing came back."}
        correlationId={error?.correlationId}
        onRetry={reload}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="My work"
        description="What needs doing, most urgent first, with why it matters."
        status={inFocus.length > 0 ? <Badge variant="conflict">{inFocus.length} open</Badge> : null}
        actions={<FocusSwitcher value={focus} onChange={setFocus} />}
      />

      {data.truncated.length > 0 ? (
        <p role="status" className="rounded-lg border px-4 py-2 text-sm">
          Showing the first 200 {data.truncated.join(" and ")}. Additional decisions are not included in this queue.
        </p>
      ) : null}

      <ToggleGroup
        type="single"
        size="sm"
        variant="outline"
        attached
        value={category}
        onValueChange={(v) => v && setCategory(v as CategoryFilter)}
        aria-label="Filter by kind"
        className="flex-wrap justify-start"
      >
        <ToggleGroupItem value="all">All {counts.all}</ToggleGroupItem>
        {(Object.keys(CATEGORY_LABEL) as WorkCategory[]).map((c) => (
          <ToggleGroupItem key={c} value={c}>
            {CATEGORY_LABEL[c]} {counts[c]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {visible.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="No known items in this view"
          description={
            inFocus.length === 0
              ? "No items were found in the available signals for this focus. This does not establish that every source was checked or every figure reconciles."
              : "Nothing of this kind is open. Try another filter."
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <PrioritisedWorkList items={pageRows} />
          <TablePagination {...pagination} />
        </div>
      )}

      {data.unavailable.length > 0 ? (
        <p className="flex items-start gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Not included: {data.unavailable.join(", ")}. Your role may not cover them, or they couldn&apos;t be
            reached, so this list may be incomplete.
          </span>
        </p>
      ) : null}
    </div>
  );
}
