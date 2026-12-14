"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const HISTORY_LIMIT = 100;

export function useUndoHistory<T>(value: T, apply: (value: T) => void, coalesceMs = 700) {
  const serialized = JSON.stringify(value);
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const current = useRef(serialized);
  const lastChange = useRef(0);
  const applying = useRef<string | null>(null);
  const [, setVersion] = useState(0);
  const bump = () => setVersion(v => v + 1);

  useEffect(() => {
    if (serialized === current.current) return;
    if (applying.current === serialized) {
      applying.current = null;
      current.current = serialized;
      return;
    }
    const now = Date.now();
    const continuingBurst = now - lastChange.current < coalesceMs && past.current.length > 0 && future.current.length === 0;
    if (!continuingBurst) {
      past.current = [...past.current, current.current].slice(-HISTORY_LIMIT);
      future.current = [];
      bump();
    }
    lastChange.current = now;
    current.current = serialized;
  }, [serialized, coalesceMs]);

  const step = useCallback((from: { current: string[] }, to: { current: string[] }) => {
    const next = from.current.at(-1);
    if (next === undefined) return;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, current.current];
    applying.current = next;
    current.current = next;
    lastChange.current = 0;
    apply(JSON.parse(next) as T);
    bump();
  }, [apply]);

  const reset = useCallback((baseline: T) => {
    past.current = [];
    future.current = [];
    current.current = JSON.stringify(baseline);
    lastChange.current = 0;
    bump();
  }, []);

  return {
    undo: () => step(past, future),
    redo: () => step(future, past),
    reset,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}
