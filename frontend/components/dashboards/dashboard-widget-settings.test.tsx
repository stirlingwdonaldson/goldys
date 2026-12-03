import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DashboardChoice } from "./dashboard-widget-settings";

it("keeps visibility choices enabled and forwards a changed visibility", async () => {
  const onChange = vi.fn();
  render(<DashboardChoice label="Visibility" value="PRIVATE" onChange={onChange}
    options={[{value:"PRIVATE",label:"Private"},{value:"SHARED",label:"Shared"},{value:"ORG_WIDE",label:"Everyone"}]} />);
  fireEvent.keyDown(screen.getByRole("combobox", {name:"Visibility"}), {key:"Enter"});
  const shared = await screen.findByRole("option", {name:"Shared"});
  expect(shared).not.toHaveAttribute("aria-disabled", "true");
  fireEvent.click(shared);
  expect(onChange).toHaveBeenCalledWith("SHARED");
});
