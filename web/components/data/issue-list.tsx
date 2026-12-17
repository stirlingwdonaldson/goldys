import { RiAlertLine, RiArrowRightLine, RiErrorWarningLine, RiInformationLine, type RemixiconComponentType } from "@remixicon/react";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type IssueTone = "bad" | "caution" | "info";

export interface Issue {
  id: string;
  tone: IssueTone;
  title: string;
  detail?: string;
  context?: string;
  href: string;
  action?: string;
}

const TONES: Record<IssueTone, { icon: RemixiconComponentType; className: string; label: string }> = {
  bad: { icon: RiErrorWarningLine, className: "text-bad", label: "Blocks figures" },
  caution: { icon: RiAlertLine, className: "text-caution", label: "Needs a check" },
  info: { icon: RiInformationLine, className: "text-muted-foreground", label: "For information" },
};

export function IssueList({ items, empty, label }: { items: readonly Issue[]; empty: string; label: string }) {
  if (!items.length) return <EmptyState message={empty} className="p-3" />;
  return (
    <ul aria-label={label} className="flex flex-col divide-y">
      {items.map(item => {
        const tone = TONES[item.tone];
        return (
          <li key={item.id} className="@container py-3 first:pt-0 last:pb-0">
            <div className="flex flex-col gap-2 @lg:flex-row @lg:items-center @lg:justify-between">
              <div className="flex min-w-0 gap-2">
                <tone.icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone.className)} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="font-medium"><span className="sr-only">{tone.label}: </span>{item.title}</p>
                  {item.detail ? <p className="text-sm text-muted-foreground">{item.detail}</p> : null}
                  {item.context ? <p className="text-xs text-muted-foreground">{item.context}</p> : null}
                </div>
              </div>
              <Link href={item.href} scroll={false} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0 self-start @lg:self-center")}>
                {item.action ?? "Open"}
                <RiArrowRightLine data-icon="inline-end" />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
