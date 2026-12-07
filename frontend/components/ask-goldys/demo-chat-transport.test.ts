import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { chatTransportFor, streamDemoChat } from "./chat-transport";
import { useAskGoldys } from "./use-ask-goldys";

const mode = vi.hoisted(() => ({ demo: true }));
vi.mock("@/lib/demo-mode", () => ({ useDemoMode: () => mode }));
beforeEach(() => { mode.demo = true; });
afterEach(() => vi.unstubAllGlobals());

it("answers a demo question synthetically without any network request or persisted conversation", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { result } = renderHook(() => useAskGoldys());
  await act(async () => result.current.ask("Private venue sales?"));
  await waitFor(() => expect(result.current.working).toBe(false));
  expect(result.current.summary).toContain("synthetic demo answer");
  expect(result.current.answer).toMatchObject({ widgets: [], trace: [], notices: [expect.stringContaining("not been sent to the server")] });
  expect(fetch).not.toHaveBeenCalled();
  expect(chatTransportFor(true)).toBe(streamDemoChat);
});

it("honours cancellation before starting and between demo callbacks", async () => {
  const controller = new AbortController();
  const handlers = { signal: controller.signal, onText: vi.fn(() => controller.abort()), onAnswer: vi.fn(), onError: vi.fn() };
  await expect(streamDemoChat("local", "question", handlers)).rejects.toMatchObject({ name: "AbortError" });
  expect(handlers.onText).toHaveBeenCalledOnce();
  expect(handlers.onAnswer).not.toHaveBeenCalled();
  handlers.onText.mockClear();
  await expect(streamDemoChat("local", "question", handlers)).rejects.toMatchObject({ name: "AbortError" });
  expect(handlers.onText).not.toHaveBeenCalled();
});

it("aborts an active live request on a mode switch and ignores its late response", async () => {
  mode.demo = false;
  let finish!: (response: Response) => void;
  let signal: AbortSignal | undefined;
  const fetch = vi.fn((_url: unknown, init?: RequestInit) => {
    signal = init?.signal ?? undefined;
    return new Promise<Response>(resolve => { finish = resolve; });
  });
  vi.stubGlobal("fetch", fetch);
  const { result, rerender } = renderHook(() => useAskGoldys());
  act(() => result.current.ask("Live question"));
  expect(fetch).toHaveBeenCalledOnce();
  mode.demo = true;
  rerender();
  expect(signal?.aborted).toBe(true);
  expect(result.current.turns).toEqual([]);
  await act(async () => {
    finish(new Response('event: text\ndata: {"delta":"Private live response"}\n\n', { headers: { "Content-Type": "text/event-stream" } }));
  });
  expect(result.current.turns).toEqual([]);
  await act(async () => result.current.ask("Demo question"));
  expect(result.current.summary).toContain("synthetic demo answer");
  expect(fetch).toHaveBeenCalledOnce();
});

it("clears synthetic history when switching to live and starts a fresh live conversation", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response('event: text\ndata: {"delta":"Live answer"}\n\n', { headers: { "Content-Type": "text/event-stream" } }));
  vi.stubGlobal("fetch", fetch);
  const { result, rerender } = renderHook(() => useAskGoldys());
  await act(async () => result.current.ask("Demo question"));
  expect(fetch).not.toHaveBeenCalled();
  mode.demo = false;
  rerender();
  expect(result.current.turns).toEqual([]);
  await act(async () => result.current.ask("Live question"));
  expect(result.current.summary).toBe("Live answer");
  expect(result.current.turns).toHaveLength(1);
  expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({ message: "Live question" });
});
