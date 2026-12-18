import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DecisionBand } from "./decision-band";

describe("DecisionBand", () => {
  it("leads with the number of decisions and resolves the next one in one click", () => {
    const onResolveNext = vi.fn();
    render(<DecisionBand daily={4} product={1} onResolveNext={onResolveNext} />);
    expect(screen.getByText("5 figures need your decision")).toBeInTheDocument();
    expect(screen.getByText(/4 daily sales figures and 1 product sales figure/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resolve next" }));
    expect(onResolveNext).toHaveBeenCalledOnce();
  });

  it("does not claim complete coverage when nothing is waiting", () => {
    render(<DecisionBand daily={0} product={0} onResolveNext={() => {}} />);
    expect(screen.getByText("No figures are waiting for a decision")).toBeInTheDocument();
    expect(screen.getByText(/does not establish complete source coverage/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resolve next" })).not.toBeInTheDocument();
  });
});
