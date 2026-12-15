import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { RecentChats } from "./recent-chats";

function renderWith(listThreads: () => Promise<unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RecentChats api={{ listThreads: listThreads as never }} /></QueryClientProvider>);
}

it("links the latest conversations straight to their transcript", async () => {
  renderWith(vi.fn().mockResolvedValue([
    { id: "a", title: "Old one", updatedAt: "2026-10-01T10:00:00Z" },
    { id: "b", title: "Newest", updatedAt: "2026-10-05T10:00:00Z" },
  ]));
  const newest = await screen.findByRole("link", { name: /Newest/ });
  expect(newest).toHaveAttribute("href", "/conversations?thread=b");
  expect(screen.getAllByRole("link", { name: /Newest|Old one/ })[0]).toBe(newest);
});

it("shows nothing when history can't be read", async () => {
  const { container } = renderWith(vi.fn().mockRejectedValue(new Error("Not permitted")));
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(container).toBeEmptyDOMElement();
});
