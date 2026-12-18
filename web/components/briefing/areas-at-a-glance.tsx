import { RiArrowRightSLine, type RemixiconComponentType } from "@remixicon/react";
import Link from "next/link";
import { StatusBadge, type StatusKind } from "@/components/states/status-badge";
import { cn } from "@/lib/utils";

export interface AreaGlance {
  label: string;
  href: string;
  icon?: RemixiconComponentType;
  figure?: { label: string; value: React.ReactNode };
  status?: StatusKind;
}

export function AreasAtAGlance({ areas, density = "comfortable" }: { areas: AreaGlance[]; density?: "comfortable" | "compact" }) {
  return (
    <ul className="@container flex flex-col divide-y">
      {areas.map(area => {
        const Icon = area.icon;
        return (
          <li key={area.href}>
            <Link href={area.href} className={cn("group grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring @lg:grid-cols-[12rem_1fr_auto_auto]",
              density === "compact" ? "py-1.5 text-xs" : "py-2.5 text-sm")}>
              <span className="col-start-1 row-start-1 flex items-center gap-2 font-medium">
                {Icon ? <Icon aria-hidden className="size-4 text-muted-foreground" /> : null}
                {area.label}
              </span>
              <span className="col-span-2 col-start-1 row-start-2 text-muted-foreground @lg:col-span-1 @lg:col-start-2 @lg:row-start-1">
                {area.figure ? <>{area.figure.label} <span className="font-medium text-foreground">{area.figure.value}</span></> : null}
              </span>
              {area.status ? <StatusBadge status={area.status} className="col-start-2 row-start-1 justify-self-end @lg:col-start-3" /> : <span className="col-start-2 row-start-1 @lg:col-start-3" />}
              <RiArrowRightSLine aria-hidden className="hidden size-4 text-muted-foreground group-hover:text-foreground @lg:col-start-4 @lg:row-start-1 @lg:block" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
