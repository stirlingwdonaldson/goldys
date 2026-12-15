import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { WorkspaceJob } from "@/lib/api/workspace";
import { WorkspaceUsage } from "./workspace-usage";

const job: WorkspaceJob = { id: "job", threadId: "thread", state: "RUNNING", prompt: "Sales", revision: 1, messages: [] };

describe("context usage", () => {
  it("distinguishes cumulative tokens from a nearly full context window", () => {
    render(<WorkspaceUsage job={{ ...job, usage: { sessionTokens: 50000, contextTokens: 8500, contextWindow: 10000 } }} />);
    expect(screen.getByText("50,000")).toBeInTheDocument();
    expect(screen.getByText("Context 85% used")).toHaveClass("text-status-conflict");
    expect(screen.getByText("8,500 / 10,000 context tokens")).toBeInTheDocument();
  });
  it("keeps the known capacity visible when context is unknown after compaction", () => {
    render(<WorkspaceUsage job={{ ...job, usage: { sessionTokens: 50000, contextTokens: null, contextWindow: 10000 } }} />);
    expect(screen.getByText("Context Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Unknown / 10,000 context tokens")).toBeInTheDocument();
    expect(screen.queryByText(/0.0%/)).not.toBeInTheDocument();
  });
});
