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
import { AREAS, COMPONENTS, DATA, JOBS, SETTINGS } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";
import { NavMain } from "./nav-main";
import { NavSecondary } from "./nav-secondary";
import { NavUser } from "./nav-user";

export function AppSidebar({ user }: { user: CurrentUser }) {
  const { hrefWithState } = useUrlState();
  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="Home" render={<Link href={hrefWithState("/")} />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
                G
              </div>
              <span className="truncate font-semibold">Goldy&apos;s</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={JOBS} />
        <NavMain label="Areas" items={AREAS} />
        <NavMain items={[DATA]} />
        <NavSecondary items={[SETTINGS, COMPONENTS]} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
