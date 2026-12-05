import { CalendarDays, Scale, TrendingUp, Trophy, Utensils } from "lucide-react";
import { LabourCard, type DashboardLabourState } from "./labour-card";
import { Badge } from "@/components/ui/badge";
import { AwaitingData } from "@/components/states/awaiting-data";
import { OwnerOnlyTile } from "@/components/states/owner-only";
import { StatCard, type StatDelta } from "@/components/data-display/stat-card";
import { formatCurrency, formatDay, formatNumber, toNumber } from "@/lib/format";
import { isOwner } from "@/lib/roles";
import type { CoversToday, FoodCost, SalesTrendPoint, TopSeller } from "@/lib/api";

interface BusinessKpiGridProps {

  seniority?: string;

  latestSales?: { date: string | null; total: number | null } | null;

  salesTrend?: SalesTrendPoint[];

  coversToday?: CoversToday;

  foodCost?: FoodCost;

  topSellers?: TopSeller[];
  topSellerNotices?: string[];
  labour?: DashboardLabourState;
  topSellerScope?: string;
}

const NET_SALES_HELP =
  "Resolved net sales excluding GST: the reconciled daily total, after any conflicting sources have been decided.";

export function weekOnWeek(latest: { date: string | null; total: number | null }, trend: SalesTrendPoint[]): StatDelta | undefined {
  if (!latest.date || latest.total == null) return undefined;
  const d = new Date(`${latest.date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  const prior = d.toISOString().slice(0, 10);
  const prev = toNumber(trend.find((p) => p.date === prior)?.total ?? null);
  if (prev == null || prev === 0) return undefined;
  const pct = ((latest.total - prev) / prev) * 100;
  const direction = Math.abs(pct) < 0.05 ? "flat" : pct > 0 ? "up" : "down";
  return {
    label: `${Math.abs(pct).toFixed(0)}% vs ${formatDay(prior)}`,
    direction,
    tone: direction === "flat" ? "neutral" : direction === "up" ? "good" : "bad",
  };
}

export function BusinessKpiGrid({
  seniority,
  latestSales,
  salesTrend = [],
  coversToday,
  foodCost,
  topSellers = [],
  topSellerNotices,
  labour,
  topSellerScope,
}: BusinessKpiGridProps) {
  const isOwnerRole = isOwner(seniority) || seniority?.trim().toUpperCase() === "MANAGER";
  const unavailableDays = salesTrend.filter((p) => p.total == null).length;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {latestSales == null ? (
        <AwaitingData
          label="Sales"
          description="Net sales excluding GST today and this week vs. last week."
          reason="Awaiting sales-reporting endpoint."
          icon={TrendingUp}
        />
      ) : latestSales.total == null ? (
        <AwaitingData
          label="Sales"
          description="The latest day's sales have missing or disputed inputs."
          reason="Needs review in Data health or Reconciliation."
          icon={Scale}
        />
      ) : (
        <StatCard
          label="Sales"
          value={formatCurrency(latestSales.total)}
          hint={latestSales.date ? `Ex GST, ${formatDay(latestSales.date)}` : undefined}
          help={NET_SALES_HELP}
          delta={weekOnWeek(latestSales, salesTrend)}
          spark={salesTrend.length > 1 ? salesTrend.map((p) => toNumber(p.total)) : undefined}
          footer={

            unavailableDays > 0 ? (
              <Badge variant="conflict" className="max-w-full whitespace-normal">
                {unavailableDays} {unavailableDays === 1 ? "day" : "days"} unavailable
              </Badge>
            ) : salesTrend.length > 0 ? (
              <Badge variant="outline" className="max-w-full whitespace-normal">Coverage unverified</Badge>
            ) : null
          }
        />
      )}
      {isOwnerRole ? (
        <LabourCard state={labour} />
      ) : (
        <OwnerOnlyTile label="Recorded wages" />
      )}
      {coversToday?.covers == null ? (
        <AwaitingData
          label="Attendance proxy today"
          description="Today's booking-size attendance proxy, bookings and declared no-shows."
          reason="No resolved attendance proxy yet."
          icon={CalendarDays}
        />
      ) : (
        <StatCard
          label="Attendance proxy today"
          value={formatNumber(coversToday.covers)}
          hint={`${formatNumber(coversToday.bookings)} bookings · ${formatNumber(coversToday.noShows)} declared no-shows`}
          icon={CalendarDays}
          help="Booking-size attendance proxy for today, summed across service periods; not observed actual covers. A dash means unavailable."
        />
      )}
      {topSellers.length === 0 ? (
        <AwaitingData
          label="Top sellers"
          description="Best-selling items and revenue mix."
          reason="No resolved product sales yet."
          icon={Trophy}
        />
      ) : (
        <StatCard
          qualifications={{ scope: topSellerScope ?? "Last 30 completed days", notices: topSellerNotices }}
          label="Top sellers"
          value={formatCurrency(topSellers[0].amount)}
          hint={topSellers[0].name}
          icon={Trophy}
          help={`The highest known-revenue product for ${topSellerScope ?? "the last 30 completed days"}; see coverage for ranking limits.`}
        />
      )}
      {foodCost == null || (foodCost.purchases == null && foodCost.notices.length === 0) ? (
        <AwaitingData
          label="Invoice purchases"
          description="Invoiced stock purchases, not cost of goods consumed."
          reason="No resolved inventory data yet."
          icon={Utensils}
        />
      ) : (
        <StatCard
          label="Invoice purchases"
          value={formatCurrency(foodCost.purchases)}
          hint={`Recorded waste ${formatCurrency(foodCost.wastage)} · ${formatDay(foodCost.from)} – ${formatDay(foodCost.to)}`}
          qualifications={{ scope: `${formatDay(foodCost.from)} – ${formatDay(foodCost.to)}`, notices: foodCost.notices }}
          icon={Utensils}
          help="Invoice purchases are not COGS. Food cost % is unavailable until consumed cost and valuation are evidenced."
        />
      )}
    </div>
  );
}
