"use client";

import { stopThreadStream } from "@/lib/stream-lifecycle";
import { useState } from "react";
import { ArrowLeft, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import type {
  Api,
  ConversationMessage,
  ConversationThreadSummary,
} from "@/lib/api/types";
import { PageHeader } from "@/components/layout/page-header";
import { ProviderLabel } from "./provider-label";
import { formatDateTime } from "@/lib/format";

/** A stable, short human-readable date for a thread row. */
function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-AU", { year: "numeric", month: "short", day: "numeric" });
}

/** Newest first (the backend already returns this order; sorted defensively). */
function sortThreads(list: ConversationThreadSummary[]): ConversationThreadSummary[] {
  return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * The Ask Goldy's conversation history: a list of threads (title, last-updated, preview) with
 * open/rename/delete, and a transcript view once a thread is opened. Takes an explicit `api` so
 * tests can inject a stub; the page passes the demo/live singleton.
 */
export function ConversationsScreen({ api }: { api: Api }) {

  const list = useQuery({
    queryKey: ["listThreads"], queryFn: ({ signal }) => api.listThreads({ signal }),
    refetchOnMount: "always", staleTime: 0, gcTime: 0, retry: false,
    refetchInterval: query => query.state.error ? false : 10000,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (list.isError) {
    if (list.error.code === "NOT_PERMITTED") return <PermissionDenied subject="conversations" />;
    return (
      <ErrorState
        title="Couldn't load conversations"
        message={list.error.message}
        correlationId={list.error.correlationId}
        onRetry={list.refetch}
      />
    );
  }
  if (!list.isFetchedAfterMount || list.isPending) return <LoadingState rows={3} />;

  if (selectedId) {
    return <ThreadTranscript api={api} threadId={selectedId} onBack={() => setSelectedId(null)} />;
  }

  const threads = sortThreads(list.data ?? []);

  if (threads.length === 0) {
    return (
      <EmptyState
        title="No conversations yet"
        description="Ask Goldy's a question and your threads will appear here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Conversations" description="Your Ask Goldy’s history." />

      <ul className="flex flex-col gap-2">
        {threads.map((t) => (
          <ThreadRow
            key={t.id}
            thread={t}
            api={api}
            onOpen={() => setSelectedId(t.id)}
            onChanged={() => list.refetch()}
          />
        ))}
      </ul>
    </div>
  );
}

interface ThreadRowProps {
  thread: ConversationThreadSummary;
  api: Api;
  onOpen: () => void;
  onChanged: () => void;
}

/** One list entry: title (opens the transcript), preview, last-updated, rename and delete. */
function ThreadRow({ thread, api, onOpen, onChanged }: ThreadRowProps) {
  const queryClient = useQueryClient();
  const renameMutation = useMutation({ mutationFn: (title: string) => api.renameThread(thread.id, title) });
  const deleteMutation = useMutation({ mutationFn: () => api.deleteThread(thread.id) });
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [title, setTitle] = useState(thread.title);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function rename() {
    const next = title.trim();
    if (!next || saving) return;
    setSaving(true);
    setError(null);
    try {
      await renameMutation.mutateAsync(next);
      setRenameOpen(false);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't rename this conversation.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      stopThreadStream(thread.id);
      await deleteMutation.mutateAsync();
      queryClient.removeQueries({ queryKey: ["getThread", thread.id] });
      setDeleteOpen(false);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete this conversation.");
      setSaving(false);
    }
  }

  return (
    <li className="group flex items-start gap-3 rounded-xl border p-5">
      <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpen}
          className="rounded-sm text-left text-sm font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {thread.title}
        </button>
        {thread.lastPreview ? (
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{thread.lastPreview}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-xs text-muted-foreground">Updated {formatUpdatedAt(thread.updatedAt)}</p>
          <ProviderLabel provider={thread.provider} model={thread.model} />
        </div>
        {error ? (
          <p role="alert" className="mt-1 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Rename ${thread.title}`}
          onClick={() => {
            setTitle(thread.title);
            setError(null);
            setRenameOpen(true);
          }}
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${thread.title}`}
          onClick={() => {
            setError(null);
            setDeleteOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename conversation</DialogTitle>
            <DialogDescription>Give this thread a clearer title.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="thread-title">Title</Label>
            <Input
              id="thread-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  rename();
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Button onClick={rename} disabled={saving || !title.trim()}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>
              This permanently removes &ldquo;{thread.title}&rdquo; and its messages.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={remove} disabled={saving}>
              {saving ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

interface ThreadTranscriptProps {
  api: Api;
  threadId: string;
  onBack: () => void;
}

/** A thread's full transcript, reached by opening a row. */
function ThreadTranscript({ api, threadId, onBack }: ThreadTranscriptProps) {

  const thread = useQuery({
    queryKey: ["getThread", threadId], queryFn: ({ signal }) => api.getThread(threadId, { signal }),
    refetchOnMount: "always", staleTime: 0, gcTime: 0, retry: false,
    refetchInterval: query => query.state.error ? false : 10000,
  });

  if (thread.isError) {
    if (thread.error.code === "NOT_PERMITTED") return (
      <div className="flex flex-col gap-6">
        <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back
        </Button>
        <PermissionDenied subject="this conversation" message="Historical access cannot be verified. Start a new conversation." />
      </div>
    );
    return (
      <ErrorState
        title="Couldn't load this conversation"
        message={thread.error.message}
        correlationId={thread.error.correlationId}
        onRetry={thread.refetch}
      />
    );
  }
  if (!thread.isFetchedAfterMount || thread.isPending) return <LoadingState rows={3} />;

  const doc = thread.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Button>
        <h2 className="truncate text-lg font-semibold">{doc?.title}</h2>
      </div>

      {!doc || doc.messages.length === 0 ? (
        <EmptyState title="No messages" description="This conversation has no messages yet." />
      ) : (
        <ol className="flex flex-col gap-3">
          {doc.messages.map((m) => (
            <MessageBlock key={m.id} message={m} />
          ))}
        </ol>
      )}
    </div>
  );
}

/** One message in the transcript: role, content, and any tool trace attached to it. */
function MessageBlock({ message }: { message: ConversationMessage }) {
  const isUser = message.role === "user";
  return (
    <li className={`flex flex-col gap-1 rounded-lg border p-4 ${isUser ? "bg-muted/40" : ""}`}>
      <div className="flex items-center gap-2">
        <Badge variant={isUser ? "secondary" : "outline"}>{isUser ? "You" : "Goldy's"}</Badge>
        {!isUser ? <ProviderLabel provider={message.provider} model={message.model} /> : null}
        <span className="text-xs tabular-nums text-muted-foreground">{formatDateTime(message.createdAt)}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm">{message.content}</p>
      {message.toolTrace.length ? (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer underline">How I got this</summary>
          <ul className="mt-1 space-y-1 border-l pl-3">
            {message.toolTrace.map((t, i) => (
              <li key={i}>
                {t.tool}
                {t.description ? ` — ${t.description}` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}
