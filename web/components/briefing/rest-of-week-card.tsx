import Link from "next/link";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState } from "@/components/states/empty-state";
import { Notice } from "@/components/states/notice";
import { NotYetAvailable } from "@/components/states/not-yet-available";
import type { RestOfWeekModel } from "@/lib/home/briefing";
import { RestOfWeek } from "./rest-of-week";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dayName(iso: string): string {
  return DAY_NAMES[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];
}

function joinNames(names: string[]): string {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function RestOfWeekCard({ model, stockCoverHref, forecastHref }: { model: RestOfWeekModel; stockCoverHref: string; forecastHref: string }) {
  return (
    <SectionCard title="Rest of the week" flush
      action={<Link href={forecastHref} className="text-sm text-primary underline-offset-4 hover:underline">Forecast by day</Link>}>
      <div className="flex flex-col gap-4">
        {model.days.length
          ? <RestOfWeek days={model.days.map(day => ({ day: dayName(day.date), bookings: day.booked, bookingsLastYear: day.bookedLastYear }))} />
          : <EmptyState message="No days left this week" className="px-6" />}
        <div className="flex flex-col gap-3 px-6">
          <NotYetAvailable needs="Rostered labour against forecast sales needs a validated forecast and labour targets" />
          {model.mayRunOut.length ? (
            <p className="text-sm">
              {joinNames(model.mayRunOut)} may run out before the next delivery.{" "}
              <Link href={stockCoverHref} className="text-primary underline-offset-4 hover:underline">See stock cover</Link>
            </p>
          ) : null}
          {model.stockCaveat ? (
            <Notice tone="caution">
              {model.stockCaveat}.
              {model.mayRunOut.length ? null : <>{" "}<Link href={stockCoverHref} className="text-primary underline-offset-4 hover:underline">See stock cover</Link></>}
            </Notice>
          ) : null}
        </div>
      </div>
    </SectionCard>
  );
}
