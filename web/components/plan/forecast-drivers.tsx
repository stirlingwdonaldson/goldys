import { MissingValue } from "@/components/states/missing-value";
import { Badge } from "@/components/ui/badge";

export function ForecastDrivers({ drivers }: { drivers: readonly string[] | null }) {
  if (drivers === null) return <MissingValue reason="Drivers weren't recorded for this day" />;
  if (!drivers.length) return <span className="text-muted-foreground">None</span>;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Drivers">
      {drivers.map(driver => <li key={driver}><Badge variant="secondary">{driver}</Badge></li>)}
    </ul>
  );
}
