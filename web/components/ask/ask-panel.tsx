"use client";

import { RiCloseLine, RiExpandDiagonalLine } from "@remixicon/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { ASK_HREF } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";
import { AskEmptyState } from "./ask-empty-state";
import { useAskPanel } from "./ask-panel-provider";

const DOCKED_QUERY = "(min-width: 1280px)";

function AskPanelBody({ title }: { title: React.ReactNode }) {
  const { setOpen } = useAskPanel();
  const pathname = usePathname();
  const { hrefWithState } = useUrlState();
  const expandHref = hrefWithState(`${ASK_HREF}?${new URLSearchParams({ from: pathname })}`);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        {title}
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
    </>
  );
}

export function AskPanel() {
  const { open, setOpen } = useAskPanel();
  const docked = useMediaQuery(DOCKED_QUERY);
  if (!docked) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" showCloseButton={false} className="p-4 data-[side=right]:w-full">
          <AskPanelBody title={<SheetTitle>Ask Goldy&apos;s</SheetTitle>} />
        </SheetContent>
      </Sheet>
    );
  }
  if (!open) return null;
  return (
    <aside aria-label="Ask Goldy's" className="sticky top-0 flex h-svh w-96 shrink-0 flex-col gap-4 glass border-l border-sidebar-border bg-sidebar p-4">
      <AskPanelBody title={<h2 className="font-medium">Ask Goldy&apos;s</h2>} />
    </aside>
  );
}
