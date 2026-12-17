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

  let threads: AskThreadSummary[] = [];
  let historyStatus: SectionStatus = { kind: "ready" };
  try {
    threads = await api.listAskThreads();
  } catch (error) {
    historyStatus = denied(error) ? { kind: "denied", what: "saved conversations" } : { kind: "error", what: "saved conversations" };
  }

  let thread: AskThread | null = null;
  let threadFailure: "denied" | "failed" | null = null;
  if (threadId) {
    try {
      thread = await api.getAskThread(threadId);
    } catch (error) {
      threadFailure = denied(error) ? "denied" : "failed";
    }
  }

  const href = (extra: Record<string, string>) => {
    const query = new URLSearchParams({ ...(from ? { from } : {}), ...extra });
    return withUrlState(`${ASK_HREF}${query.size ? `?${query}` : ""}`, state);
  };

  return (
    <div className="@container flex h-[calc(100svh-5.5rem)] flex-col gap-6 sm:h-[calc(100svh-6.5rem)]">
      <PageHeader title="Ask Goldy's" action={<NewConversationLink href={href({})} />} />
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-6 @3xl:grid-cols-[minmax(0,1fr)_18rem] @3xl:grid-rows-1">
        <section aria-label="Conversation" className="flex min-h-0 min-w-0 flex-col gap-4">
          {threadFailure === "denied" ? <PermissionDenied what="this conversation" className="items-start p-0 text-left" /> : null}
          {threadFailure === "failed" ? <Notice tone="bad">This conversation couldn&apos;t be loaded.</Notice> : null}
          {thread ? <ResumeThread thread={thread} /> : null}
          <AskConversation variant="page" className="flex-1" />
        </section>
        <AskHistory className="max-h-56 @3xl:max-h-full" threads={threads} status={historyStatus} current={thread?.id ?? null}
          hrefFor={id => href({ [ASK_THREAD_KEY]: id })} />
      </div>
    </div>
  );
}
