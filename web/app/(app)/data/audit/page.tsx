import type { SearchParams } from "nuqs/server";
import { AuditTable } from "@/components/data/audit-table";
import { SectionCard } from "@/components/layout/section-card";
import type { SectionStatus } from "@/components/states/section-status";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import { AUDIT_PAGE_SIZE, auditLine } from "@/lib/data/audit";
import { formatWhen } from "@/lib/data/sources";
import { navItemFor } from "@/lib/nav";
import { load } from "@/lib/sales/sales";
import { loadAuditState, withAuditState } from "@/lib/url-state/data";
import { loadUrlState } from "@/lib/url-state/parsers";
import { venueToday } from "@/lib/url-state/period";

export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadAuditState(searchParams)]);
  const page = Math.max(1, local.page);
  const today = venueToday();
  const audit = await load((await getApi()).listReconciliationAudit(page - 1, AUDIT_PAGE_SIZE));
  const status: SectionStatus = audit.kind === "denied" ? { kind: "denied", what: "the change history" }
    : audit.kind === "error" ? { kind: "error", what: "the change history" }
    : !audit.value.total ? { kind: "empty", message: "No figure has been decided by hand and no rule has changed" } : { kind: "ready" };
  const total = audit.kind === "ok" ? audit.value.total : 0;
  const first = (page - 1) * AUDIT_PAGE_SIZE + 1;
  const pagination = total > AUDIT_PAGE_SIZE ? {
    summary: `${first}–${Math.min(total, page * AUDIT_PAGE_SIZE)} of ${total} changes`,
    previousHref: page > 1 ? withAuditState("/data/audit", { ...state, page: page - 1 }) : null,
    nextHref: page * AUDIT_PAGE_SIZE < total ? withAuditState("/data/audit", { ...state, page: page + 1 }) : null,
  } : undefined;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={navItemFor("/data/audit")!.label} />
      <SectionCard title="Decisions and rule changes" description="Every figure chosen by hand and every rule change, newest first." status={status} flush>
        {audit.kind === "ok" ? (
          <AuditTable pagination={pagination}
            rows={audit.value.items.map((entry, index) => ({ ...auditLine(entry, index), when: formatWhen(entry.at, today) }))} />
        ) : null}
      </SectionCard>
    </div>
  );
}
