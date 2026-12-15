"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Sidebar looks under review (see docs/design/ideation-loop.md). Same grouping and
// behaviour in each; only the surface and item treatment differ. Chosen with
// `?sidebar=<key>` and remembered across pages while comparing.

export interface SidebarStyle {
  key: string;
  name: string;
  /** The panel itself. */
  surface: string;
  /** Group labels ("Read", "Act"…). */
  label: string;
  item: string;
  itemActive: string;
  icon: string;
  /** The hairline that runs beside a folder's pages. */
  rail: string;
  subItem: string;
  subActive: string;
  search: string;
  footer: string;
}

const ITEM = "flex h-9 w-full items-center gap-2 rounded-2lg px-2 text-body-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500";
const SUB = "flex h-8 w-full items-center rounded-lg px-2 text-body-regular transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500";

export const SIDEBAR_STYLES: SidebarStyle[] = [
  {
    key: "ground",
    name: "On the page",
    surface: "bg-transparent! shadow-none! ring-0!",
    label: "text-caption-1-medium text-text-tertiary",
    item: `${ITEM} text-text-secondary hover:bg-ink/4 hover:text-text-primary`,
    itemActive: `${ITEM} bg-card text-text-primary shadow-xs ring-1 ring-ink/8`,
    icon: "text-text-secondary",
    rail: "border-ink/12",
    subItem: `${SUB} text-text-secondary hover:text-text-primary`,
    subActive: `${SUB} bg-card text-body-medium text-text-primary shadow-xs ring-1 ring-ink/8`,
    search: "bg-card/70 ring-1 ring-ink/8",
    footer: "border-ink/8",
  },
  {
    key: "panel",
    name: "White panel",
    surface: "bg-card!",
    label: "text-caption-1-medium text-text-tertiary",
    item: `${ITEM} text-text-secondary hover:bg-background-primary-hover hover:text-text-primary`,
    itemActive: `${ITEM} bg-background-tertiary-default text-text-primary`,
    icon: "text-text-secondary",
    rail: "border-ink/10",
    subItem: `${SUB} text-text-secondary hover:text-text-primary`,
    subActive: `${SUB} text-body-medium text-text-primary`,
    search: "bg-background-tertiary-default",
    footer: "border-ink/8",
  },
  {
    key: "glass",
    name: "Frosted",
    surface: "bg-white/55! backdrop-blur-xl ring-white/70!",
    label: "text-caption-1-medium text-text-tertiary",
    item: `${ITEM} text-text-secondary hover:bg-white/60 hover:text-text-primary`,
    itemActive: `${ITEM} bg-white text-text-primary shadow-xs`,
    icon: "text-text-secondary",
    rail: "border-ink/10",
    subItem: `${SUB} text-text-secondary hover:text-text-primary`,
    subActive: `${SUB} bg-white/80 text-body-medium text-text-primary`,
    search: "bg-white/70",
    footer: "border-white/70",
  },
  {
    key: "ink",
    name: "Ink",
    surface: "bg-ink! ring-0!",
    label: "text-caption-1-medium text-stone/45",
    item: `${ITEM} text-stone/70 hover:bg-white/8 hover:text-stone`,
    itemActive: `${ITEM} bg-white/12 text-stone`,
    icon: "text-stone/60",
    rail: "border-white/12",
    subItem: `${SUB} text-stone/65 hover:text-stone`,
    subActive: `${SUB} text-body-medium text-brand`,
    search: "bg-white/8 text-stone/70",
    footer: "border-white/10",
  },
];

const STORAGE_KEY = "goldys-sidebar-style";

export function useSidebarStyle(): [SidebarStyle, (key: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = params.get("sidebar");
  const [stored, setStored] = useState<string | null>(null);
  useEffect(() => {
    if (requested) window.localStorage.setItem(STORAGE_KEY, requested);
    setStored(requested ?? window.localStorage.getItem(STORAGE_KEY));
  }, [requested]);
  const style = SIDEBAR_STYLES.find((s) => s.key === (requested ?? stored)) ?? SIDEBAR_STYLES[0];
  const select = useCallback(
    (key: string) => {
      const next = new URLSearchParams(params.toString());
      next.set("sidebar", key);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );
  return [style, select];
}
