import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  action?: { label: string; href: string } | { label: string; onClick: () => void; selected?: boolean };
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

export function StatCard({ label, value, hint, icon: Icon, help, delta, spark, footer, qualifications, action }: StatCardProps) {
  return (
    <Card className={cn("relative flex h-full min-w-0 flex-col gap-3 p-4", action && "transition-colors hover:bg-muted/40 focus-within:ring-2 focus-within:ring-ring", action && "selected" in action && action.selected && "border-primary bg-muted/40")}>
      <div className="flex items-center gap-2 text-ui text-muted-foreground">
        {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
        <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
        {help ? <span className="relative z-10"><InformationHint label={`What is ${label}?`}>{help}</InformationHint></span> : null}
      </div>
      <DataQualifications label={label} {...qualifications}>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="break-words text-kpi tabular-nums">{value}</p>
          {delta || hint ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {delta ? <DeltaPill delta={delta} /> : null}
              {hint ? <span>{hint}</span> : null}
            </div>
          ) : null}
          {spark ? <Sparkline values={spark} className="mt-1 h-9 w-full" /> : null}
          {footer ? <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 pt-1.5">{footer}</div> : null}
        </div>
      </DataQualifications>
      {action ? <Button variant="link" className="h-auto self-start whitespace-normal p-0 text-left after:absolute after:inset-0 after:rounded-xl" asChild={"href" in action} onClick={"onClick" in action ? action.onClick : undefined} aria-pressed={"selected" in action ? action.selected : undefined}>
        {"href" in action ? <Link href={action.href}>{action.label}</Link> : action.label}
      </Button> : null}
    </Card>
  );
}

const DELTA_VARIANT = { good: "success", bad: "failed", neutral: "neutral" } as const;

export function DeltaPill({ delta }: { delta: StatDelta }) {
  const Arrow = delta.direction === "up" ? ArrowUpRight : delta.direction === "down" ? ArrowDownRight : null;
  return (
    <Badge variant={DELTA_VARIANT[delta.tone]} className="max-w-full gap-0.5 whitespace-normal px-1.5 py-px tabular-nums">
      {Arrow ? <Arrow aria-hidden="true" /> : null}
      {delta.label}
    </Badge>
  );
}
