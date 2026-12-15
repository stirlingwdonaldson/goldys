"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { AskGoldysLink } from "@/components/ask-goldys/ask-goldys-link";
import { findNav } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "./current-user-provider";
import { FreshnessChip } from "./freshness-chip";

export function AppHeader() {
  const { user } = useCurrentUser();
  const pathname = usePathname();
  const here = findNav(pathname);

  const crumbs = [here?.group, here?.item.title].filter((c): c is string => Boolean(c));

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 bg-stone/80 px-4 backdrop-blur-md md:px-10">
      <SidebarTrigger className="-ml-2 md:hidden" />
      <Separator orientation="vertical" className="mr-2 h-4 md:hidden" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap whitespace-nowrap">
          {crumbs.length === 0 ? (
            <BreadcrumbItem>
              <BreadcrumbPage>
                <Link href="/dashboard">Goldy&apos;s</Link>
              </BreadcrumbPage>
            </BreadcrumbItem>
          ) : (
            crumbs.map((c, i) => (
              <Fragment key={c}>

                {i > 0 ? <BreadcrumbSeparator className="hidden md:block" /> : null}
                <BreadcrumbItem className={cn("min-w-0", i < crumbs.length - 1 && "hidden md:inline-flex")}>
                  {i === crumbs.length - 1 ? (
                    <BreadcrumbPage className="truncate">{c}</BreadcrumbPage>
                  ) : (
                    <span>{c}</span>
                  )}
                </BreadcrumbItem>
              </Fragment>
            ))
          )}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <FreshnessChip />
        <AskGoldysLink seniority={user?.seniority} />
      </div>
    </header>
  );
}
