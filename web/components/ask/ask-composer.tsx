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
    <form className="flex flex-col gap-1.5" onSubmit={event => { event.preventDefault(); submit(); }}>
      {about ? <p className="text-xs text-muted-foreground">About {about}</p> : null}
      <div className="flex items-end gap-2 rounded-lg border bg-card p-2 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
        <Textarea
          aria-label={followUp ? "Follow-up question" : "Question"}
          placeholder={followUp ? "Ask a follow-up" : "Ask a question"}
          value={question}
          maxLength={MAX_QUESTION_LENGTH}
          autoFocus={autoFocus}
          rows={1}
          className="max-h-40 min-h-9 resize-none border-0 bg-transparent px-1 py-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
          onChange={event => setQuestion(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        {working ? (
          <Button type="button" size="icon" variant="outline" aria-label="Stop answering" onClick={onStop}><RiStopFill /></Button>
        ) : (
          <Button type="submit" size="icon" aria-label="Ask" disabled={!question.trim()}><RiArrowUpLine /></Button>
        )}
      </div>
    </form>
  );
}
