import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { DataQualifications } from "./data-qualifications";
import { InformationHint } from "./information-hint";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Sparkline } from "./sparkline";

export interface StatDelta {
  label: string;
  direction: "up" | "down" | "flat";

  tone: "good" | "bad" | "neutral";
}

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;

  help?: string;
  delta?: StatDelta;
  spark?: (number | null)[];

  footer?: ReactNode;

  qualifications?: {
    notices?: string[];
    scope?: string;
    recovery?: { href: string; label: string };
  };
}

export function StatCard({ label, value, hint, icon: Icon, help, delta, spark, footer, qualifications }: StatCardProps) {
  return (
    <Card className="@container flex h-full min-w-0 flex-col gap-4 p-6">
      <div className="flex items-center gap-2 text-body-medium text-text-secondary">
        {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
        <span className="min-w-0 wrap-anywhere">{label}</span>
        {help ? <InformationHint label={`What is ${label}?`}>{help}</InformationHint> : null}
      </div>
      <DataQualifications label={label} {...qualifications}>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="wrap-break-word text-kpi tabular-nums text-text-primary @max-[15rem]:text-[min(2.25rem,13cqi)]">{value}</p>
          {delta || hint ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {delta ? <DeltaPill delta={delta} /> : null}
              {hint ? <span>{hint}</span> : null}
            </div>
          ) : null}
          {spark ? <Sparkline values={spark} className="mt-2 h-9 w-full" /> : null}
          {footer ? <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">{footer}</div> : null}
        </div>
      </DataQualifications>
    </Card>
  );
}

const DELTA_VARIANT = { good: "success", bad: "failed", neutral: "neutral" } as const;

export function DeltaPill({ delta }: { delta: StatDelta }) {
  const Arrow = delta.direction === "up" ? ArrowUpRight : delta.direction === "down" ? ArrowDownRight : null;
  return (
    <Badge variant={DELTA_VARIANT[delta.tone]} className="max-w-full gap-0.5 whitespace-normal px-2 py-px tabular-nums">
      {Arrow ? <Arrow aria-hidden="true" /> : null}
      {delta.label}
    </Badge>
  );
}
