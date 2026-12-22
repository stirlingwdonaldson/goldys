// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AskComposer } from "./ask-composer";

afterEach(cleanup);

it("turns the send button into a stop button while an answer is running", () => {
  const onAsk = vi.fn();
  const onStop = vi.fn();
  const props = { followUp: false, onAsk, onStop };
  const { rerender } = render(<AskComposer {...props} working={false} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Sales last week?" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  expect(onAsk).toHaveBeenCalledWith("Sales last week?");

  rerender(<AskComposer {...props} working />);
  expect(screen.queryByRole("button", { name: "Ask" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Stop answering" }));
  expect(onStop).toHaveBeenCalledOnce();
  expect(onAsk).toHaveBeenCalledOnce();
});
