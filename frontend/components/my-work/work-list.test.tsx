import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { PrioritisedWorkList } from "./work-list";
import type { WorkItem } from "@/lib/work-queue";

const item = (id: string, severity: WorkItem["severity"], category: WorkItem["category"]): WorkItem => ({
  id, severity, category, title: `Item ${id}`, detail: "Detail", href: `/x/${id}`, at: null, focus: ["business"],
});

it("groups items by how soon they need doing, each with why it matters and one action", () => {
  render(<PrioritisedWorkList items={[item("a", "high", "source"), item("b", "low", "decision")]} />);
  const now = screen.getByRole("list", { name: "Do now" });
  expect(within(now).getByRole("link")).toHaveTextContent("Check the feed");
  expect(within(now).getByText(/may be incomplete until it delivers again/)).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "When you can" })).toHaveTextContent("Choose the right figure");
  expect(screen.queryByRole("heading", { name: /Do soon/ })).not.toBeInTheDocument();
});
