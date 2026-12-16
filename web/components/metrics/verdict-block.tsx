import { MetricGrid } from "./metric-grid";
import { MetricTile, type MetricTileProps } from "./metric-tile";

export function VerdictBlock({ metrics, projection, size = "lg" }: {
  metrics: Omit<MetricTileProps, "size">[];
  projection?: React.ReactNode;
  size?: MetricTileProps["size"];
}) {
  return (
    <div className="flex flex-col gap-3">
      <MetricGrid columns={3}>
        {metrics.map(metric => <MetricTile key={metric.label} {...metric} size={size} />)}
      </MetricGrid>
      {projection}
    </div>
  );
}
