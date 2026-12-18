"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useApi } from "@/lib/demo-mode";
import { ConversationsScreen } from "@/components/conversations/conversations-screen";
import { LoadingState } from "@/components/states/loading-state";

function Conversations() {
  const api = useApi();
  const thread = useSearchParams().get("thread");
  return <ConversationsScreen key={thread ?? "list"} api={api} initialThreadId={thread} />;
}

export default function ConversationsPage() {
  return <Suspense fallback={<LoadingState rows={3} />}><Conversations /></Suspense>;
}
