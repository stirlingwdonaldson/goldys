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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Kbd } from "@/components/ui/kbd";
import { StatusDot } from "@/components/ui/status-dot";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { isFailing, useShellStatus } from "./shell-status";
import { useCommandPalette } from "./command-palette";
import { UserMenu } from "./user-menu";

function NavLink({ item, pathname, badge }: { item: NavItem; pathname: string; badge?: React.ReactNode }) {
  if (item.children) return <DeskLink item={item} pathname={pathname} />;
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

/** A desk (Sales, Floor, Kitchen): opens to its pages, and is open while you're on one of them. */
function DeskLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const children = item.children ?? [];
  const here = children.some((c) => isActive(pathname, c.href));
  return (
    <Collapsible asChild defaultOpen={here} className="group/desk">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton tooltip={item.title} isActive={here} className="data-[active=true]:shadow-none">
            <item.icon />
            <span>{item.title}</span>
            <ChevronRight className="ml-auto !size-3.5 transition-transform group-data-[state=open]/desk:rotate-90" aria-hidden="true" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {children.map((child) => (
              <SidebarMenuSubItem key={child.href}>
                <SidebarMenuSubButton asChild isActive={isActive(pathname, child.href)}>
                  <Link href={child.href}>
                    <span>{child.title}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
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
          className="rounded-sm bg-status-conflict-soft px-1.5 text-status-conflict"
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
      <SidebarHeader className="gap-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-transparent">
              <Link href="/dashboard" aria-label="Goldy's, Today">
                <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-deep text-base font-bold text-brand-foreground shadow-sm">
                  G
                </span>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-base font-semibold tracking-tight text-foreground">Goldy&apos;s</span>
                  <span className="truncate text-xs text-muted-foreground">The pub ledger</span>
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
          className="flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-foreground/10 bg-white/60 px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground group-data-[collapsible=icon]:hidden"
        >
          <Search className="size-4" aria-hidden="true" />
          <span className="truncate">Search…</span>
          <Kbd className="ml-auto bg-sidebar">⌘K</Kbd>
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
                  <CollapsibleTrigger className="w-full text-kicker">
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
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel className="text-kicker">{group.label}</SidebarGroupLabel>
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

      <SidebarFooter className="border-t border-sidebar-border">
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
