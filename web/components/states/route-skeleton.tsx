"use client";

import { usePathname } from "next/navigation";
import { navItemFor } from "@/lib/nav";
import { PageSkeleton } from "./section-skeleton";

export function RouteSkeleton() {
  const pathname = usePathname();
  const item = navItemFor(pathname);
  return <PageSkeleton title={item?.href === pathname ? item.label : undefined} />;
}
