import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { VenueSettings } from "@/lib/api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { VenueSettingsForm, VenueSettingsPanel } from "./venue-settings";

const { panelApi } = vi.hoisted(() => ({ panelApi: { getVenueSettings: vi.fn(), saveVenueSettings: vi.fn() } }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => panelApi }));

const initial: VenueSettings = { address: "66 Goldys Street", revision: 2, hours: [{ day: "MONDAY", opensAt: "15:00", closesAt: "01:30", closesNextDay: true, closed: false }] };

describe("Venue settings", () => {
  it("saves overnight times and the original revision, then announces success", async () => {
    const saveVenueSettings = vi.fn(async (value: VenueSettings) => ({ ...value, revision: 3 }));
    render(<VenueSettingsForm initial={initial} api={{ saveVenueSettings }} onSaved={vi.fn()} />);
    expect(screen.getByLabelText("Closes next day")).toBeChecked();
    fireEvent.change(screen.getByLabelText("Address"), { target: { value: "Updated address" } });
    fireEvent.click(screen.getByRole("button", { name: "Save venue details" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Venue details saved"));
    expect(saveVenueSettings).toHaveBeenCalledWith({ ...initial, address: "Updated address" });
  });
  it("clears times on closed days and preserves the edit when saving fails", async () => {
    const saveVenueSettings = vi.fn().mockRejectedValue(new Error("Reload before saving."));
    render(<VenueSettingsForm initial={initial} api={{ saveVenueSettings }} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Closed", { exact: true }));
    expect(screen.queryByLabelText("Monday opens")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save venue details" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Reload before saving"));
    expect(saveVenueSettings.mock.calls[0][0].hours[0]).toEqual({ day: "MONDAY", opensAt: null, closesAt: null, closesNextDay: false, closed: true });
    expect(screen.getByLabelText("Closed", { exact: true })).toBeChecked();
  });
});

it("retains the dirty form when a background refresh fails", async () => {
  panelApi.getVenueSettings.mockResolvedValueOnce(initial).mockRejectedValue(new Error("Offline"));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><VenueSettingsPanel /></QueryClientProvider>);
  await screen.findByLabelText("Address");
  fireEvent.change(screen.getByLabelText("Address"), { target: { value: "Unsaved address" } });
  await act(async () => { await client.invalidateQueries({ queryKey: ["venueSettings"] }); });
  expect(screen.getByLabelText("Address")).toHaveValue("Unsaved address");
});
