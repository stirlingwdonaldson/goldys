import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { useUndoHistory } from "./use-undo-history";

function useCounter(coalesceMs: number) {
  const [value, setValue] = useState({ n: 0 });
  const history = useUndoHistory(value, setValue, coalesceMs);
  return { value, setValue, history };
}

describe("useUndoHistory", () => {
  it("undoes and redoes discrete changes in order", () => {
    const { result } = renderHook(() => useCounter(0));
    act(() => result.current.setValue({ n: 1 }));
    act(() => result.current.setValue({ n: 2 }));
    act(() => result.current.history.undo());
    expect(result.current.value).toEqual({ n: 1 });
    act(() => result.current.history.undo());
    expect(result.current.value).toEqual({ n: 0 });
    expect(result.current.history.canUndo).toBe(false);
    act(() => result.current.history.redo());
    act(() => result.current.history.redo());
    expect(result.current.value).toEqual({ n: 2 });
    expect(result.current.history.canRedo).toBe(false);
  });

  it("groups a burst of quick changes, such as typing, into one step", () => {
    const { result } = renderHook(() => useCounter(60_000));
    act(() => result.current.setValue({ n: 1 }));
    act(() => result.current.setValue({ n: 2 }));
    act(() => result.current.setValue({ n: 3 }));
    act(() => result.current.history.undo());
    expect(result.current.value).toEqual({ n: 0 });
  });

  it("drops redo once a new change is made and forgets everything on reset", () => {
    const { result } = renderHook(() => useCounter(0));
    act(() => result.current.setValue({ n: 1 }));
    act(() => result.current.history.undo());
    act(() => result.current.setValue({ n: 5 }));
    expect(result.current.history.canRedo).toBe(false);
    act(() => result.current.history.reset({ n: 5 }));
    expect(result.current.history.canUndo).toBe(false);
  });
});
