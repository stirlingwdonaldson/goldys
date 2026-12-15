"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail, useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { IconTile } from "@/components/ui/icon-tile";
import { Kbd } from "@/components/ui/kbd";
import { StatusDot } from "@/components/ui/status-dot";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavEntry, type NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { isFailing, useShellStatus } from "./shell-status";
import { useCommandPalette } from "./command-palette";
import { UserMenu } from "./user-menu";
import { SIDEBAR_STYLES, useSidebarStyle, type SidebarStyle } from "./sidebar-styles";

const NO_SCROLLBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export function AppSidebar() {
  const pathname = usePathname();
  const { openConflicts, connectors } = useShellStatus();
  const { setOpen: openPalette } = useCommandPalette();
  const failing = connectors?.filter(isFailing).length ?? 0;
  const { open, setOpen, state } = useSidebar();
  const collapsed = state === "collapsed";
  const [style, selectStyle] = useSidebarStyle();

  // Auto-collapse to icons below 1024px and restore when the window widens again.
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

  function badgeFor(href: string): ReactNode {
    if (href === "/reconciliation" && openConflicts) {
      return (
        <span aria-label={`${openConflicts} open`} className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-status-conflict-soft px-2 text-caption-1-medium tabular-nums text-status-conflict">
          {openConflicts}
        </span>
      );
    }
    if (href === "/data-health" && failing > 0) {
      return (
        <span aria-label={`${failing} source${failing === 1 ? "" : "s"} failing`} className="ml-auto flex">
          <StatusDot tone="failed" halo={false} />
        </span>
      );
    }
    return null;
  }

  return (
    <>
    <Sidebar variant="floating" collapsible="icon" surfaceClassName={style.surface}>
      <SidebarHeader className="gap-4 p-4 group-data-[collapsible=icon]:px-2">
        <Link href="/dashboard" aria-label="Goldy's Data Platform, Today" className="flex items-center gap-2 rounded-2lg">
          <IconTile tone="brand" className="text-base font-bold">G</IconTile>
          <span className={cn("grid leading-tight group-data-[collapsible=icon]:hidden")}>
            <span className={cn("truncate text-body-medium", style.key === "ink" ? "text-stone" : "text-text-primary")}>Goldy&apos;s</span>
            <span className={cn("truncate text-caption-1-regular", style.key === "ink" ? "text-stone/55" : "text-text-secondary")}>Data platform</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => openPalette(true)}
          aria-label="Search or jump to a page (⌘K)"
          className={cn(
            "flex h-9 items-center gap-2 whitespace-nowrap rounded-2lg px-2 text-body-regular text-text-secondary transition-colors hover:text-text-primary group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0",
            style.search,
          )}
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate group-data-[collapsible=icon]:hidden">Search…</span>
          <Kbd className="ml-auto group-data-[collapsible=icon]:hidden">⌘K</Kbd>
        </button>
      </SidebarHeader>

      <SidebarContent className={cn("gap-6 px-4 pb-4 group-data-[collapsible=icon]:px-2", NO_SCROLLBAR)}>
        {NAV_GROUPS.map((group) => (
          <NavSection key={group.label} group={group} pathname={pathname} style={style} collapsed={collapsed} badgeFor={badgeFor} />
        ))}
      </SidebarContent>

      <SidebarFooter className={cn("gap-2 border-t p-4 group-data-[collapsible=icon]:px-2", style.footer, style.key === "ink" && "text-stone [&_.text-muted-foreground]:text-stone/55 [&_button]:text-stone [&_button:hover]:bg-white/8")}>
        <NavLink entry={SETTINGS_ITEM} pathname={pathname} style={style} collapsed={collapsed} />
        <UserMenu />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
    {process.env.NODE_ENV !== "production" ? <StyleSwitcher current={style.key} onSelect={selectStyle} /> : null}
    </>
  );
}

function NavSection({ group, pathname, style, collapsed, badgeFor }: {
  group: NavGroup;
  pathname: string;
  style: SidebarStyle;
  collapsed: boolean;
  badgeFor: (href: string) => ReactNode;
}) {
  const hasActive = group.items.some((e) => isActive(pathname, e.href) || e.children?.some((c) => isActive(pathname, c.href)));
  const hasBadge = group.items.some((e) => badgeFor(e.href) !== null);
  const [open, setOpen] = useState(!group.collapsible || hasActive || hasBadge);
  const id = `nav-${group.label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <nav aria-labelledby={id} className="flex flex-col gap-0.5">
      {group.collapsible ? (
        <button type="button" id={id} aria-expanded={open} onClick={() => setOpen(!open)} className={cn("mb-2 flex h-6 items-center justify-between px-2 group-data-[collapsible=icon]:hidden", style.label)}>
          {group.label}
          <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-90")} aria-hidden="true" />
        </button>
      ) : (
        <h2 id={id} className={cn("mb-2 flex h-6 items-center px-2 group-data-[collapsible=icon]:hidden", style.label)}>{group.label}</h2>
      )}
      {open || collapsed
        ? group.items.map((entry) =>
            entry.children && !collapsed ? (
              <NavFolder key={entry.title} entry={entry} pathname={pathname} style={style} />
            ) : (
              <NavLink key={entry.href} entry={entry} pathname={pathname} style={style} collapsed={collapsed} badge={badgeFor(entry.href)} />
            ),
          )
        : null}
    </nav>
  );
}

function NavLink({ entry, pathname, style, collapsed, badge }: { entry: NavEntry; pathname: string; style: SidebarStyle; collapsed: boolean; badge?: ReactNode }) {
  const active = isActive(pathname, entry.href) || !!entry.children?.some((c) => isActive(pathname, c.href));
  const link = (
    <Link href={entry.href} aria-current={active ? "page" : undefined} className={cn(active ? style.itemActive : style.item, collapsed && "size-9 justify-center px-0")}>
      <entry.icon className={cn("size-4 shrink-0", !active && style.icon)} aria-hidden="true" />
      <span className="truncate group-data-[collapsible=icon]:sr-only">{entry.title}</span>
      {collapsed ? null : badge}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{entry.title}</TooltipContent>
    </Tooltip>
  );
}

function NavFolder({ entry, pathname, style }: { entry: NavEntry; pathname: string; style: SidebarStyle }) {
  const containsActive = !!entry.children?.some((c) => isActive(pathname, c.href));
  const [open, setOpen] = useState(containsActive);
  useEffect(() => {
    if (containsActive) setOpen(true);
  }, [containsActive]);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={style.item}>
        <entry.icon className={cn("size-4 shrink-0", style.icon)} aria-hidden="true" />
        <span className="truncate">{entry.title}</span>
        {open ? <ChevronDown className="ml-auto size-4 opacity-60" aria-hidden="true" /> : <ChevronRight className="ml-auto size-4 opacity-60" aria-hidden="true" />}
      </button>
      {open ? (
        <ul className={cn("my-0.5 ml-4 flex flex-col gap-0.5 border-l pl-2", style.rail)}>
          {entry.children!.map((child) => {
            const active = isActive(pathname, child.href);
            return (
              <li key={child.href}>
                <Link href={child.href} aria-current={active ? "page" : undefined} className={active ? style.subActive : style.subItem}>
                  <span className="truncate">{child.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/** Prototype-only: flip between sidebar looks while comparing them. */
function StyleSwitcher({ current, onSelect }: { current: string; onSelect: (key: string) => void }) {
  return (
    <div role="group" aria-label="Sidebar style" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-0.5 rounded-full bg-ink p-0.5 text-caption-1-medium text-stone shadow-panel">
      {SIDEBAR_STYLES.map((s, i) => (
        <button key={s.key} type="button" aria-pressed={s.key === current} onClick={() => onSelect(s.key)} className="rounded-full px-4 py-2 aria-pressed:bg-brand aria-pressed:text-white">
          {String.fromCharCode(65 + i)} · {s.name}
        </button>
      ))}
    </div>
  );
}
