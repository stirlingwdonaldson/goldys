"use client";

import { RiArrowRightSLine, RiLogoutBoxRLine } from "@remixicon/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/api";
import { AREAS, DATA, isActive, JOBS, SETTINGS, type NavItem } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";

function NavLink({ item, pathname, href }: { item: NavItem; pathname: string; href: string }) {
  const Icon = item.icon;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={isActive(pathname, item.href)} tooltip={item.label} render={<Link href={href} />}>
        {Icon ? <Icon /> : null}
        <span>{item.label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const { hrefWithState } = useUrlState();
  const [dataOpen, setDataOpen] = useState(() => isActive(pathname, DATA.href));
  const DataIcon = DATA.icon!;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href={hrefWithState("/")} />}>
              <span className="font-semibold">Goldy&apos;s</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {JOBS.map(item => <NavLink key={item.href} item={item} pathname={pathname} href={hrefWithState(item.href)} />)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Areas</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {AREAS.map(item => <NavLink key={item.href} item={item} pathname={pathname} href={hrefWithState(item.href)} />)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={dataOpen} onOpenChange={setDataOpen} render={<SidebarMenuItem />} className="group/data">
                <CollapsibleTrigger render={<SidebarMenuButton tooltip={DATA.label} />}>
                  <DataIcon />
                  <span>{DATA.label}</span>
                  <RiArrowRightSLine className="ml-auto transition-transform group-data-[open]/data:rotate-90" />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {DATA.children.map(item => (
                      <SidebarMenuSubItem key={item.href}>
                        <SidebarMenuSubButton isActive={isActive(pathname, item.href)} render={<Link href={hrefWithState(item.href)} />}>
                          <span>{item.label}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <NavLink item={SETTINGS} pathname={pathname} href={hrefWithState(SETTINGS.href)} />
          <SidebarMenuItem>
            <form method="post" action="/auth/logout">
              <SidebarMenuButton type="submit" tooltip={`Sign out ${user.displayName}`}>
                <RiLogoutBoxRLine />
                <span className="truncate">Sign out</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
