import type { SearchParams } from "nuqs/server";
import { AskConversation } from "@/components/ask/ask-conversation";
import { AskHistory } from "@/components/ask/ask-history";
import { NewConversationLink, ResumeThread } from "@/components/ask/ask-page-parts";
import { Notice } from "@/components/states/notice";
import { PermissionDenied } from "@/components/states/permission-denied";
import type { SectionStatus } from "@/components/states/section-status";
import { PageHeader } from "@/components/templates/page-header";
import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import type { AskThread, AskThreadSummary } from "@/lib/api/types";
import { ASK_HREF } from "@/lib/nav";
import { ASK_THREAD_KEY, loadAskThread, loadUrlState, withUrlState } from "@/lib/url-state/parsers";

function denied(error: unknown): boolean {
  return isApiError(error) && (error.status === 403 || error.code === "NOT_PERMITTED");
}

export default async function AskPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const { thread: threadId, from } = loadAskThread(params);
  const state = loadUrlState(params);
  const api = await getApi();

  const [history, opened] = await Promise.allSettled([
    api.listAskThreads(),
    threadId ? api.getAskThread(threadId) : Promise.resolve(null),
  ]);
  const threads: AskThreadSummary[] = history.status === "fulfilled" ? history.value : [];
  const historyStatus: SectionStatus = history.status === "fulfilled" ? { kind: "ready" }
    : denied(history.reason) ? { kind: "denied", what: "saved conversations" } : { kind: "error", what: "saved conversations" };
  const thread: AskThread | null = opened.status === "fulfilled" ? opened.value : null;
  const threadFailure = opened.status === "fulfilled" ? null : denied(opened.reason) ? "denied" : "failed";

  const href = (extra: Record<string, string>) => {
    const query = new URLSearchParams({ ...(from ? { from } : {}), ...extra });
    return withUrlState(`${ASK_HREF}${query.size ? `?${query}` : ""}`, state);
  };

  return (
    <div className="flex h-[calc(100svh-5.5rem)] flex-col gap-6 sm:h-[calc(100svh-6.5rem)]">
      <PageHeader title="Ask Goldy's" action={
        <div className="flex flex-wrap gap-2">
          <AskHistory status={historyStatus} current={thread?.id ?? null}
            threads={threads.map(item => ({ ...item, href: href({ [ASK_THREAD_KEY]: item.id }) }))} />
          <NewConversationLink href={href({})} />
        </div>
      } />
      <section aria-label="Conversation" className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
        {threadFailure === "denied" ? <PermissionDenied what="this conversation" className="items-start p-0 text-left" /> : null}
        {threadFailure === "failed" ? <Notice tone="bad">This conversation couldn&apos;t be loaded.</Notice> : null}
        {thread ? <ResumeThread thread={thread} /> : null}
        <AskConversation variant="page" className="flex-1" />
      </section>
    </div>
  );
}
