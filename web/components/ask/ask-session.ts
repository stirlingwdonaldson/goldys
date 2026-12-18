"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { AskAnswer, AskThread } from "@/lib/api/types";
import type { AskFailureKind } from "./ask-client";
import type { AskContext } from "./ask-request";

export type AskTurnStatus = "working" | "done" | "stopped";

export interface AskTurn {
  id: string;
  question: string;
  context: AskContext | null;
  text: string;
  answer: AskAnswer | null;
  failure: AskFailureKind | null;
  streamError: string | null;
  status: AskTurnStatus;
}

export interface AskSession {
  threadId: string | null;
  turns: AskTurn[];
  working: boolean;
  ask: (question: string, context: AskContext) => void;
  stop: () => void;
  reset: () => void;
  resume: (thread: AskThread) => void;
}

export function turnsFromThread(thread: AskThread): AskTurn[] {
  const turns: AskTurn[] = [];
  for (const message of thread.messages) {
    if (message.role === "user") {
      turns.push({ id: message.id, question: message.content, context: null, text: "", answer: null, failure: null, streamError: null, status: "done" });
      continue;
    }
    const turn = turns.at(-1);
    if (!turn || turn.text) continue;
    turn.text = message.content;
    turn.answer = { widgets: [], trace: message.toolTrace, asOf: message.createdAt, notices: [] };
  }
  return turns;
}

export function useAskSession(): AskSession {
  const [threadId, setThreadId] = useState<string | null>(null);
  const [turns, setTurns] = useState<AskTurn[]>([]);
  const active = useRef<AbortController | null>(null);
  const thread = useRef<string | null>(null);

  const stop = useCallback(() => {
    active.current?.abort();
    active.current = null;
  }, []);

  const ask = useCallback((question: string, context: AskContext) => {
    const message = question.trim();
    if (!message || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const id = thread.current ?? crypto.randomUUID();
    thread.current = id;
    setThreadId(id);
    const turnId = crypto.randomUUID();
    setTurns(previous => [...previous, { id: turnId, question: message, context, text: "", answer: null, failure: null, streamError: null, status: "working" }]);
    const update = (patch: Partial<AskTurn> | ((turn: AskTurn) => Partial<AskTurn>)) =>
      setTurns(previous => previous.map(turn => turn.id === turnId ? { ...turn, ...(typeof patch === "function" ? patch(turn) : patch) } : turn));

    void (async () => {
      let client: typeof import("./ask-client") | null = null;
      try {
        client = await import("./ask-client");
        for await (const event of client.streamAnswer({ threadId: id, message, context }, controller.signal)) {
          if (event.type === "text") update(turn => ({ text: turn.text + event.delta }));
          else if (event.type === "answer") update({ answer: event.answer });
          else update({ streamError: event.message });
        }
        update({ status: "done" });
      } catch (error) {
        if (controller.signal.aborted) update({ status: "stopped" });
        else update({ status: "done", failure: client && error instanceof client.AskFailure ? error.kind : "failed" });
      } finally {
        if (active.current === controller) active.current = null;
      }
    })();
  }, []);

  const reset = useCallback(() => {
    stop();
    thread.current = null;
    setThreadId(null);
    setTurns([]);
  }, [stop]);

  const resume = useCallback((saved: AskThread) => {
    stop();
    thread.current = saved.id;
    setThreadId(saved.id);
    setTurns(turnsFromThread(saved));
  }, [stop]);

  const working = turns.at(-1)?.status === "working";
  return useMemo(() => ({ threadId, turns, working, ask, stop, reset, resume }), [threadId, turns, working, ask, stop, reset, resume]);
}
