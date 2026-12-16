"use client";

import { RiArrowDownSLine, RiMoreLine, type RemixiconComponentType } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface MenuAction {
  label: string;
  icon?: RemixiconComponentType;
  onSelect: () => void;
  destructive?: boolean;
}

export function ActionMenu({ label, actions, display = "icon" }: {
  label: string;
  actions: MenuAction[];
  display?: "icon" | "button";
}) {
  const safe = actions.filter(action => !action.destructive);
  const destructive = actions.filter(action => action.destructive);
  const item = (action: MenuAction) => {
    const Icon = action.icon;
    return (
      <DropdownMenuItem key={action.label} variant={action.destructive ? "destructive" : "default"} onClick={action.onSelect}>
        {Icon ? <Icon /> : null}
        {action.label}
      </DropdownMenuItem>
    );
  };
  return (
    <DropdownMenu>
      {display === "icon" ? (
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={label} />}>
          <RiMoreLine />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
          {label}
          <RiArrowDownSLine data-icon="inline-end" />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent align="end" className="min-w-44">
        {safe.map(item)}
        {safe.length && destructive.length ? <DropdownMenuSeparator /> : null}
        {destructive.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
