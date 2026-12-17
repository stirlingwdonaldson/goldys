"use client";

import { RiArrowUpDownLine, RiLockPasswordLine, RiLogoutBoxLine } from "@remixicon/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { changePasswordHref } from "@/lib/account/password";
import type { CurrentUser } from "@/lib/api";

const ROLE_LABELS: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager" };

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]!.toUpperCase()).join("");
}

function UserSummary({ user }: { user: CurrentUser }) {
  return (
    <>
      <Avatar>
        <AvatarFallback>{initials(user.displayName)}</AvatarFallback>
      </Avatar>
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{user.displayName}</span>
        <span className="truncate text-xs">{ROLE_LABELS[user.seniority] ?? user.seniority}</span>
      </div>
    </>
  );
}

export function NavUser({ user }: { user: CurrentUser }) {
  const { isMobile } = useSidebar();
  const signOut = useRef<HTMLFormElement>(null);
  const pathname = usePathname();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <form ref={signOut} method="post" action="/auth/logout" hidden />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" className="aria-expanded:bg-muted aria-expanded:text-foreground" />}
          >
            <UserSummary user={user} />
            <RiArrowUpDownLine className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? "bottom" : "right"} align="end" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <UserSummary user={user} />
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href={changePasswordHref(pathname)} />}>
                <RiLockPasswordLine />
                Change password
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => signOut.current?.requestSubmit()}>
                <RiLogoutBoxLine />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
