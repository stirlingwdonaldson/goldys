"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { Api } from "@/lib/api/types";
import { formatRecentTime } from "@/lib/format";

const SHOWN = 3;

/** The latest few conversations, each one click from a fresh chat. Stays quiet when history can't be read. */
export function RecentChats({ api }: { api: Pick<Api, "listThreads"> }) {
  const threads = useQuery({ queryKey: ["listThreads"], queryFn: ({ signal }) => api.listThreads({ signal }), retry: false });
  const recent = [...(threads.data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, SHOWN);
  if (!recent.length) return null;
  return (
    <section aria-labelledby="recent-chats" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="recent-chats" className="text-sm font-medium text-text-primary">Pick up where you left off</h2>
        <Link href="/conversations" className="text-sm text-text-secondary underline underline-offset-4">All chats</Link>
      </div>
      <ul className="-mx-4 flex flex-col">
        {recent.map(thread => (
          <li key={thread.id}>
            <Link href={`/conversations?thread=${encodeURIComponent(thread.id)}`} className="flex items-baseline justify-between gap-4 rounded-lg px-4 py-2 text-sm transition-colors hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 truncate">{thread.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatRecentTime(thread.updatedAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
