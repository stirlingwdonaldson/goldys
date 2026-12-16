"use client";

import { RiCloseLine, RiExpandDiagonalLine } from "@remixicon/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { ASK_HREF } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";
import { AskEmptyState } from "./ask-empty-state";
import { useAskPanel } from "./ask-panel-provider";

export function AskPanel() {
  const { open, setOpen } = useAskPanel();
  const pathname = usePathname();
  const { hrefWithState } = useUrlState();
  if (!open) return null;
  const expandHref = hrefWithState(`${ASK_HREF}?${new URLSearchParams({ from: pathname })}`);
  return (
    <aside aria-label="Ask Goldy's" className="sticky top-(--header-height) flex h-[calc(100svh-var(--header-height))] w-96 shrink-0 flex-col gap-4 border-l bg-background p-4 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:w-full">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">Ask Goldy&apos;s</h2>
        <div className="flex gap-1">
          <Link href={expandHref} onClick={() => setOpen(false)} aria-label="Open Ask Goldy's full page"
            className={buttonVariants({ variant: "ghost", size: "icon" })}>
            <RiExpandDiagonalLine />
          </Link>
          <Button variant="ghost" size="icon" aria-label="Close Ask Goldy's" onClick={() => setOpen(false)}>
            <RiCloseLine />
          </Button>
        </div>
      </div>
      <AskEmptyState />
    </aside>
  );
}
