import { ArrowRight, CircleCheck, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { cn } from "@/lib/utils";

interface DecisionBandProps {
  daily: number;
  product: number;
  onResolveNext: () => void;
}

export function DecisionBand({ daily, product, onResolveNext }: DecisionBandProps) {
  const total = daily + product;
  const open = total > 0;
  const Icon = open ? Scale : CircleCheck;
  const parts = [
    daily > 0 ? `${daily} daily sales ${daily === 1 ? "figure" : "figures"}` : null,
    product > 0 ? `${product} product sales ${product === 1 ? "figure" : "figures"}` : null,
  ].filter(Boolean);
  return (
    <section
      aria-label="Decisions waiting"
      className={cn(
        "flex flex-col gap-4 rounded-card p-6 ring-1 sm:flex-row sm:items-center",
        open ? "bg-status-conflict-soft ring-status-conflict/20" : "bg-status-success-soft ring-status-success/15",
      )}
    >
      <IconTile size="lg" tone="surface" className={open ? "text-status-conflict" : "text-status-success"}>
        <Icon />
      </IconTile>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-medium text-text-primary">
          {open ? `${total} ${total === 1 ? "figure needs" : "figures need"} your decision` : "No figures are waiting for a decision"}
        </p>
        <p className="mt-0.5 text-sm text-text-secondary">
          {open
            ? `${parts.join(" and ")}. They show as disputed in your reports until you pick which source to trust.`
            : "This count does not establish complete source coverage or verified figures. Data health shows what has arrived."}
        </p>
      </div>
      {open ? (
        <Button onClick={onResolveNext} className="sm:ml-auto">
          Resolve next
          <ArrowRight aria-hidden="true" />
        </Button>
      ) : null}
    </section>
  );
}
