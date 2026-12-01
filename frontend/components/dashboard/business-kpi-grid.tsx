import { CalendarDays, Scale, TrendingUp, Trophy, Utensils } from "lucide-react";
import { LabourCard, type DashboardLabourState } from "./labour-card";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { Badge } from "@/components/ui/badge";
import { AwaitingData } from "@/components/states/awaiting-data";
import { OwnerOnlyTile } from "@/components/states/owner-only";
import { StatCard, type StatDelta } from "@/components/data-display/stat-card";
import { formatCurrency, formatDay, formatNumber, toNumber } from "@/lib/format";
import { isOwner } from "@/lib/roles";
import type { CoversToday, FoodCost, SalesTrendPoint, TopSeller } from "@/lib/api";

interface BusinessKpiGridProps {
  /** Current user's seniority; gates the Owner-only labour tile. */
  seniority?: string;
  /**
   * The latest resolved daily-sales total, or null when there is no data yet. When present but
   * with a null `total`, the latest date is still unresolved and needs a decision.
   */
  latestSales?: { date: string | null; total: number | null } | null;
  /** Recent resolved daily totals, for the Sales tile's sparkline and week-on-week delta. */
  salesTrend?: SalesTrendPoint[];
  /** Today's resolved reservation figures (nulls when OpenTable has no data yet). */
  coversToday?: CoversToday;
  /** Food-cost over the trailing window (nulls when inventory has no data yet). */
  foodCost?: FoodCost;
  /** The recent top sellers, used for the top-seller tile. */
  topSellers?: TopSeller[];
  topSellerNotices?: string[];
  labour?: DashboardLabourState;
  topSellerScope?: string;
}

// Definition from docs/metrics/catalog.md (`sales.net`).
const NET_SALES_HELP =
  "Resolved net sales excluding GST: the reconciled daily total, after any conflicting sources have been decided.";

/**
 * Compares the latest day against the same weekday a week earlier, when both are
 * resolved. Pubs trade very differently across the week, so day-on-day would mislead.
 */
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

/**
 * The dashboard's five business KPI tiles. The Sales tile shows the latest resolved daily total
 * once data lands; the rest show resolved figures once their reporting data lands, or a
 * placeholder until then. Wages use the separately authorised Tanda summary.
 */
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
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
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
            // Missing receipts and unresolved amounts both remain unavailable, never zero.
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
        <div><DataQualifications label="Leading product" scope={topSellerScope ?? "Last 30 completed days"} notices={topSellerNotices}><StatCard
          label="Top sellers"
          value={formatCurrency(topSellers[0].amount)}
          hint={topSellers[0].name}
          icon={Trophy}
          help={`The highest known-revenue product for ${topSellerScope ?? "the last 30 completed days"}; see coverage for ranking limits.`}
        /></DataQualifications></div>
      )}
      {foodCost?.purchases == null ? (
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
          hint={`Recorded waste ${formatCurrency(foodCost.wastage)} · last 30 completed days`}
          icon={Utensils}
          help="Invoice purchases are not COGS. Food cost % is unavailable until consumed cost and valuation are evidenced."
        />
      )}
    </div>
  );
}
