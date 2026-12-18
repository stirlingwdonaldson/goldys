import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { venueSettingsFromForm, venueSettingsProblem } from "@/lib/settings/venue";
import type { VenueResult } from "@/lib/url-state/settings";

const back = (result: VenueResult) => seeOther(`/settings?venue=${result}`);

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const settings = venueSettingsFromForm(await request.formData());
  if (!settings || venueSettingsProblem(settings)) return back("invalid");
  try {
    await (await getApi()).saveVenueSettings(settings);
    return back("saved");
  } catch (error) {
    if (isApiError(error) && error.status === 403) return back("denied");
    if (isApiError(error) && error.status === 400) return back("invalid");
    return back("failed");
  }
}
