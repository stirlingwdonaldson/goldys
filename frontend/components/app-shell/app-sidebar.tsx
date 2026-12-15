"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Search } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { IconTile } from "@/components/ui/icon-tile";
import { Kbd } from "@/components/ui/kbd";
import { StatusDot } from "@/components/ui/status-dot";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { isFailing, useShellStatus } from "./shell-status";
import { useCommandPalette } from "./command-palette";
import { UserMenu } from "./user-menu";

function NavLink({ item, pathname, badge }: { item: NavItem; pathname: string; badge?: React.ReactNode }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive(pathname, item.href)} tooltip={item.title}>
        <Link href={item.href}>
          <item.icon />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
      {badge}
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const { openConflicts, connectors } = useShellStatus();
  const { setOpen: openPalette } = useCommandPalette();
  const failing = connectors?.filter(isFailing).length ?? 0;
  const { open, setOpen } = useSidebar();

  const setOpenRef = useRef(setOpen);
  setOpenRef.current = setOpen;

  const openRef = useRef(open);
  openRef.current = open;
  const autoCollapsed = useRef(false);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1023px)");
    const apply = () => {
      if (narrow.matches && openRef.current) {
        autoCollapsed.current = true;
        setOpenRef.current(false);

        document.cookie = "sidebar_state=true; path=/; max-age=604800";
      } else if (!narrow.matches && autoCollapsed.current) {
        autoCollapsed.current = false;
        setOpenRef.current(true);
      }
    };
    apply();
    narrow.addEventListener("change", apply);
    return () => narrow.removeEventListener("change", apply);
  }, []);

  function badgeFor(href: string) {
    if (href === "/reconciliation" && openConflicts) {
      return (
        <SidebarMenuBadge
          aria-label={`${openConflicts} open`}
          className="rounded-full bg-status-conflict-soft px-2 text-status-conflict peer-data-[active=true]/menu-button:bg-white/15 peer-data-[active=true]/menu-button:text-white"
        >
          {openConflicts}
        </SidebarMenuBadge>
      );
    }
    if (href === "/data-health" && failing > 0) {
      return (
        <SidebarMenuBadge aria-label={`${failing} source${failing === 1 ? "" : "s"} failing`}>
          <StatusDot tone="failed" halo={false} />
        </SidebarMenuBadge>
      );
    }
    return null;
  }

  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="gap-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-transparent">
              <Link href="/dashboard" aria-label="Goldy's Data Platform, Home">
                <IconTile tone="brand" className="text-base font-bold">
                  G
                </IconTile>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-sm font-semibold text-foreground">Goldy&apos;s</span>
                  <span className="truncate text-xs text-muted-foreground">Data platform</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <SidebarMenu className="hidden group-data-[collapsible=icon]:flex">
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Search or jump to… (⌘K)" onClick={() => openPalette(true)}>
              <Search />
              <span>Search</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <button
          type="button"
          onClick={() => openPalette(true)}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-2lg bg-background-tertiary-default px-4 text-body-regular text-text-secondary transition-colors hover:text-text-primary group-data-[collapsible=icon]:hidden"
        >
          <Search className="size-4" aria-hidden="true" />
          <span className="truncate">Search…</span>
          <Kbd className="ml-auto">⌘K</Kbd>
        </button>
      </SidebarHeader>

      <SidebarContent>
        {NAV_GROUPS.map((group) =>
          group.collapsible ? (
            <Collapsible
              key={group.label}
              className="group/collapsible"
              defaultOpen={group.items.some((i) => isActive(pathname, i.href) || badgeFor(i.href) !== null)}
            >
              <SidebarGroup>
                <SidebarGroupLabel asChild>
                  <CollapsibleTrigger className="w-full">
                    {group.label}
                    <ChevronRight className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90" />
                  </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => (
                        <NavLink key={item.href} item={item} pathname={pathname} badge={badgeFor(item.href)} />
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          ) : (
            <SidebarGroup key={group.label || "start"}>
              {group.label ? <SidebarGroupLabel>{group.label}</SidebarGroupLabel> : null}
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <NavLink key={item.href} item={item} pathname={pathname} badge={badgeFor(item.href)} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ),
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-ink/8">
        <SidebarMenu>
          <NavLink item={SETTINGS_ITEM} pathname={pathname} />
          <SidebarMenuItem>
            <UserMenu />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
