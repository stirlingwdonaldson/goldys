"use client";

import { RiArrowRightSLine } from "@remixicon/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { isActive, type NavItem } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";

type NavEntry = NavItem & { children?: NavItem[] };

function NavMainItem({ item }: { item: NavEntry }) {
  const pathname = usePathname();
  const { hrefWithState } = useUrlState();
  const [open, setOpen] = useState(() => isActive(pathname, item.href));
  const Icon = item.icon;
  return (
    <Collapsible open={open} onOpenChange={setOpen} render={<SidebarMenuItem />}>
      <SidebarMenuButton tooltip={item.label} isActive={isActive(pathname, item.href) && !item.children}
        render={<Link href={hrefWithState(item.href)} />}>
        {Icon ? <Icon /> : null}
        <span>{item.label}</span>
      </SidebarMenuButton>
      {item.children?.length ? (
        <>
          <SidebarMenuAction render={<CollapsibleTrigger />} className="aria-expanded:rotate-90">
            <RiArrowRightSLine />
            <span className="sr-only">Show {item.label} pages</span>
          </SidebarMenuAction>
          <CollapsibleContent>
            <SidebarMenuSub>
              {item.children.map(child => (
                <SidebarMenuSubItem key={child.href}>
                  <SidebarMenuSubButton isActive={isActive(pathname, child.href)}
                    render={<Link href={hrefWithState(child.href)} />}>
                    <span>{child.label}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </>
      ) : null}
    </Collapsible>
  );
}

export function NavMain({ label, items }: { label?: string; items: NavEntry[] }) {
  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {items.map(item => <NavMainItem key={item.href} item={item} />)}
      </SidebarMenu>
    </SidebarGroup>
  );
}
