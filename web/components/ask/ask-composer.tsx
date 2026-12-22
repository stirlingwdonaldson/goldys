"use client";

import { RiArrowUpLine, RiStopFill } from "@remixicon/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_QUESTION_LENGTH } from "./ask-request";

export function AskComposer({ working, followUp, about, autoFocus, onAsk, onStop }: {
  working: boolean;
  followUp: boolean;
  about?: string | null;
  autoFocus?: boolean;
  onAsk: (question: string) => void;
  onStop: () => void;
}) {
  const [question, setQuestion] = useState("");
  function submit() {
    if (working || !question.trim()) return;
    onAsk(question);
    setQuestion("");
  }
  return (
    <form className="flex flex-col gap-2 rounded-2xl border bg-card p-3 shadow-sm focus-within:border-ring" onSubmit={event => { event.preventDefault(); submit(); }}>
      <Textarea
        aria-label={followUp ? "Follow-up question" : "Question"}
        placeholder={followUp ? "Ask a follow-up" : "Ask a question"}
        value={question}
        maxLength={MAX_QUESTION_LENGTH}
        autoFocus={autoFocus}
        rows={1}
        className="max-h-40 min-h-14 resize-none border-0 bg-transparent px-2 py-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
        onChange={event => setQuestion(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="flex items-center justify-between gap-2 pl-2">
        <p className="min-w-0 truncate text-xs text-muted-foreground">{about ? `About ${about}` : null}</p>
        {working ? (
          <Button type="button" size="icon-lg" className="rounded-full" aria-label="Stop answering" onClick={onStop}><RiStopFill /></Button>
        ) : (
          <Button type="submit" size="icon-lg" className="rounded-full" aria-label="Ask" disabled={!question.trim()}><RiArrowUpLine /></Button>
        )}
      </div>
    </form>
  );
}
