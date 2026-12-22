"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useUrlState } from "@/lib/url-state/hooks";
import { AskComposer } from "./ask-composer";
import { contextDifference, pageLabel, useAskContext } from "./ask-context";
import { useAskSessionContext } from "./ask-panel-provider";
import { AskTurnView } from "./ask-turn";

export function AskConversation({ variant, className }: { variant: "panel" | "page"; className?: string }) {
  const session = useAskSessionContext();
  const context = useAskContext();
  const { today } = useUrlState();
  const end = useRef<HTMLDivElement>(null);
  const last = session.turns.at(-1);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [session.turns.length, last?.text, last?.answer, last?.status]);

  const ask = (question: string) => session.ask(question, context);
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto" role="log" aria-label="Conversation">
        <div className={cn("flex flex-col gap-8", variant === "panel" ? "p-4" : "mx-auto w-full max-w-3xl px-3 pb-6")}>
          {session.turns.map(turn => (
            <AskTurnView key={turn.id} turn={turn}
              askedOn={turn.context ? contextDifference(turn.context, context, today) : []}
              onRetry={session.working ? undefined : () => session.ask(turn.question, turn.context ?? context)} />
          ))}
          <div ref={end} />
        </div>
      </div>
      <div className={variant === "panel" ? "p-4 pt-2" : "mx-auto w-full max-w-3xl pt-2"}>
        <AskComposer working={session.working} followUp={session.turns.length > 0}
          about={variant === "page" ? pageLabel(context.page) : null} autoFocus={variant === "panel"}
          onAsk={ask} onStop={session.stop} />
      </div>
    </div>
  );
}
