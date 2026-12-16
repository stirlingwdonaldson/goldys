"use client";

import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/api";
import { AREAS, DATA, JOBS, SETTINGS } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";
import { NavMain } from "./nav-main";
import { NavSecondary } from "./nav-secondary";
import { NavUser } from "./nav-user";

export function AppSidebar({ user }: { user: CurrentUser }) {
  const { hrefWithState } = useUrlState();
  return (
    <Sidebar className="top-(--header-height) h-[calc(100svh-var(--header-height))]!">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href={hrefWithState("/")} />}>
              <span className="truncate font-semibold">Goldy&apos;s</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={JOBS} />
        <NavMain label="Areas" items={AREAS} />
        <NavMain items={[DATA]} />
        <NavSecondary items={[SETTINGS]} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
