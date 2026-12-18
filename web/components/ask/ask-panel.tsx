"use client";

import { RiAddLine, RiCloseLine, RiExpandDiagonalLine } from "@remixicon/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Hint } from "@/components/controls/hint";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { ASK_HREF } from "@/lib/nav";
import { useUrlState } from "@/lib/url-state/hooks";
import { useAskPanel, useAskSessionContext } from "./ask-panel-provider";

const AskConversation = dynamic(() => import("./ask-conversation").then(module => module.AskConversation), { ssr: false });

const DOCKED_QUERY = "(min-width: 1280px)";

function AskPanelBody({ title }: { title: React.ReactNode }) {
  const { setOpen } = useAskPanel();
  const session = useAskSessionContext();
  const pathname = usePathname();
  const { hrefWithState } = useUrlState();
  const expandHref = hrefWithState(`${ASK_HREF}?${new URLSearchParams({ from: pathname })}`);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
        {title}
        <div className="flex gap-1">
          {session.turns.length ? (
            <Hint content="New conversation">
              <Button variant="ghost" size="icon" aria-label="New conversation" onClick={session.reset}><RiAddLine /></Button>
            </Hint>
          ) : null}
          <Hint content="Full page and history">
            <Link href={expandHref} onClick={() => setOpen(false)} aria-label="Open Ask Goldy's full page and history"
              className={buttonVariants({ variant: "ghost", size: "icon" })}>
              <RiExpandDiagonalLine />
            </Link>
          </Hint>
          <Button variant="ghost" size="icon" aria-label="Close Ask Goldy's" onClick={() => setOpen(false)}>
            <RiCloseLine />
          </Button>
        </div>
      </div>
      <AskConversation variant="panel" className="flex-1" />
    </div>
  );
}

export function AskPanel() {
  const { open, setOpen } = useAskPanel();
  const docked = useMediaQuery(DOCKED_QUERY);
  if (!docked) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" showCloseButton={false} className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <AskPanelBody title={<SheetTitle>Ask Goldy&apos;s</SheetTitle>} />
        </SheetContent>
      </Sheet>
    );
  }
  if (!open) return null;
  return (
    <aside aria-label="Ask Goldy's" className="sticky top-0 flex h-svh w-96 shrink-0 flex-col glass border-l border-sidebar-border bg-sidebar">
      <AskPanelBody title={<h2 className="font-medium">Ask Goldy&apos;s</h2>} />
    </aside>
  );
}
