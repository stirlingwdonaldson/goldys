import { toNumber } from "@/lib/format";
import type { PaymentMix } from "@/lib/api/types";
import type { BarChartWidget, SeriesPoint } from "@/components/widgets/types";

export function buildPaymentMixWidget(mix: PaymentMix[]): BarChartWidget {
  const order: string[] = [];
  const pointsByType = new Map<string, SeriesPoint[]>();

  for (const entry of mix) {
    const name = entry.paymentTypeName;
    let points = pointsByType.get(name);
    if (!points) {
      points = [];
      pointsByType.set(name, points);
      order.push(name);
    }
    points.push({ x: entry.tradingDate, y: toNumber(entry.amount) });
  }

  return {
    schemaVersion: 2,
    id: "payment-mix",
    type: "bar-chart",
    title: "Payment mix",
    description: "Resolved tender amounts per day.",
    series: order.map((name) => ({ key: name, label: name, points: pointsByType.get(name) ?? [] })),
    stacked: true,
    yFormat: "currency",
  };
}
