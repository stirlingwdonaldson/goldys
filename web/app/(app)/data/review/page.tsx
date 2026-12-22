import type { SearchParams } from "nuqs/server";
import { ConflictSheet } from "@/components/data/conflict-sheet";
import { IssueList, type Issue } from "@/components/data/issue-list";
import { SourceSheet } from "@/components/data/source-sheet";
import { SectionCard } from "@/components/layout/section-card";
import { Notice } from "@/components/states/notice";
import { PageHeader } from "@/components/templates/page-header";
import { getApi } from "@/lib/api/server";
import { loadReview } from "@/lib/data/review";
import { conflictSheetView, sourceSheetView } from "@/lib/data/sheets";
import { formatWhen } from "@/lib/data/sources";
import { navItemFor } from "@/lib/nav";
import { loadReviewState, withReviewState } from "@/lib/url-state/data";
import { loadUrlState, withUrlState } from "@/lib/url-state/parsers";
import { venueToday } from "@/lib/url-state/period";

const RUN_TEXT = { started: "Fetch started. Check back in a few minutes.", denied: "You can't start a fetch. An owner can give you access.", failed: "The fetch couldn't start. Try again in a minute." };
const SAVED_TEXT = { saved: "Saved. Your reports now use that figure.", global: "Saved as a global rule. Your reports use that source every day, and differences are no longer flagged.", denied: "You can't decide this figure. An owner can give you access.", failed: "Your choice wasn't saved. Try again.", invalid: "Pick the figure to use, then save." };

export default async function ReviewPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, local] = await Promise.all([loadUrlState(searchParams), loadReviewState(searchParams)]);
  const today = venueToday();
  const model = await loadReview(await getApi(), today, local.record);
  const when = (iso: string) => formatWhen(iso, today);
  const here = withReviewState("/data/review", { ...state, record: local.record });
  const issues: Issue[] = model.items.map(item => ({
    id: item.id, tone: item.tone, title: item.title, detail: item.detail, context: item.area,
    href: "record" in item.target ? withReviewState("/data/review", { ...state, record: item.target.record }) : withUrlState(item.target.href, state),
  }));
  const notice = local.run ? { tone: local.run === "started" ? "good" as const : "bad" as const, text: RUN_TEXT[local.run] }
    : local.saved ? { tone: local.saved === "saved" || local.saved === "global" ? "good" as const : "bad" as const, text: SAVED_TEXT[local.saved] } : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={navItemFor("/data/review")!.label} />
      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
      <SectionCard title={issues.length ? `${issues.length} to review` : "Nothing to review"}>
        <div className="flex flex-col gap-3">
          {issues.length || !model.unchecked.length ? <IssueList label="To review" items={issues} empty="Every source has delivered and no figure needs a decision" /> : null}
          {model.unchecked.length ? (
            <Notice tone="caution">Couldn&apos;t check {model.unchecked.join(", ")}, so this list may be incomplete.</Notice>
          ) : null}
        </div>
      </SectionCard>
      <SourceSheet view={model.sourceSheet ? sourceSheetView(model.sourceSheet, when, here) : null} />
      <ConflictSheet view={model.conflictSheet ? conflictSheetView(model.conflictSheet, when, here) : null} />
    </div>
  );
}
