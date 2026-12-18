"use client";

import Link from "next/link";
import { LoadError } from "@/components/states/load-error";
import { NotYetAvailable } from "@/components/states/not-yet-available";
import { Notice } from "@/components/states/notice";
import { PermissionDenied } from "@/components/states/permission-denied";
import { Button } from "@/components/ui/button";
import { AnswerSources, AnswerTrust } from "./answer-trust";
import { AnswerText } from "./answer-text";
import { AnswerWidget } from "./answer-widget";
import type { AskTurn } from "./ask-session";

function TurnFailure({ turn, onRetry }: { turn: AskTurn; onRetry?: () => void }) {
  switch (turn.failure) {
    case "denied":
      return <PermissionDenied what="Ask Goldy's" className="items-start p-0 text-left" />;
    case "signedOut":
      return (
        <Notice tone="bad">
          You&apos;ve been signed out. <Link href="/login" className="underline underline-offset-2">Sign in</Link> and ask again.
        </Notice>
      );
    case "unconfigured":
      return <NotYetAvailable needs="Ask Goldy's needs an AI provider set up on the server." />;
    case "failed":
      return <LoadError what="an answer" onRetry={onRetry} className="items-start p-0 text-left" />;
    default:
      return null;
  }
}

export function AskTurnView({ turn, askedOn, onRetry }: { turn: AskTurn; askedOn: string[]; onRetry?: () => void }) {
  const answer = turn.answer;
  return (
    <article className="flex flex-col gap-3" aria-label={turn.question}>
      <div className="flex flex-col items-end gap-1">
        {askedOn.length ? <p className="text-xs text-muted-foreground">Asked on {askedOn.join(" · ")}</p> : null}
        <p className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-wrap">{turn.question}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-3" aria-live={turn.status === "working" ? "polite" : undefined}>
        {turn.text ? <AnswerText text={turn.text} /> : null}
        {turn.status === "working" && !turn.text ? (
          <p role="status" className="animate-pulse text-sm text-muted-foreground">Working on it…</p>
        ) : null}
        {answer ? <AnswerTrust trace={answer.trace} /> : null}
        {answer?.widgets.map((widget, index) => <AnswerWidget key={index} value={widget} />)}
        {answer?.notices.map(notice => <Notice key={notice} tone="info">{notice}</Notice>)}
        {answer?.draft ? (
          <Notice tone="info">Goldy&apos;s drafted a saved view, “{answer.draft.title}”. Saving views is under development.</Notice>
        ) : null}
        {turn.streamError ? <Notice tone="bad">{turn.streamError}</Notice> : null}
        <TurnFailure turn={turn} onRetry={onRetry} />
        {turn.status === "stopped" ? <Notice tone="info">Stopped.</Notice> : null}
        {(turn.status === "stopped" || turn.streamError) && onRetry ? (
          <Button variant="outline" size="sm" className="self-start" onClick={onRetry}>Ask again</Button>
        ) : null}
        {answer && turn.status === "done" ? <AnswerSources trace={answer.trace} asOf={answer.asOf} /> : null}
      </div>
    </article>
  );
}
