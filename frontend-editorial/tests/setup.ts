import { beforeEach, vi } from "vitest";
import "@testing-library/jest-dom/vitest";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === "undefined") {
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }).ResizeObserver =
    ResizeObserverStub;
}

if (typeof Element !== "undefined" && typeof Element.prototype.scrollIntoView === "undefined") {
  Element.prototype.scrollIntoView = () => {};
}

vi.mock("@testing-library/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@testing-library/react")>();
  const { QueryClient, QueryClientProvider } = await vi.importActual<typeof import("@tanstack/react-query")>("@tanstack/react-query");
  const { createElement, useState } = await import("react");
  const { TestNavigation } = await import("./navigation");
  function Wrapper({ children }: { children: import("react").ReactNode }) {
    const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } }));
    return createElement(TestNavigation, null, createElement(QueryClientProvider, { client }, children));
  }
  return { ...actual,
    render: (ui: import("react").ReactNode, options?: import("@testing-library/react").RenderOptions) => actual.render(ui, { wrapper: Wrapper, ...options }),
    renderHook: (hook: (props: unknown) => unknown, options?: import("@testing-library/react").RenderHookOptions<unknown>) => actual.renderHook(hook, { wrapper: Wrapper, ...options }),
  };
});

beforeEach(() => { if (typeof window !== "undefined") window.history.replaceState(null, "", "/"); });
