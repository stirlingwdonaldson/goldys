"use client";

import { RiAddLine } from "@remixicon/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { buttonVariants } from "@/components/ui/button";
import type { AskThread } from "@/lib/api/types";
import { useAskSessionContext } from "./ask-panel-provider";

export function NewConversationLink({ href }: { href: string }) {
  const session = useAskSessionContext();
  if (!session.turns.length) return null;
  return (
    <Link href={href} onClick={session.reset} className={buttonVariants({ variant: "outline" })}>
      <RiAddLine data-icon="inline-start" />New conversation
    </Link>
  );
}

export function ResumeThread({ thread }: { thread: AskThread }) {
  const { threadId, resume } = useAskSessionContext();
  const resumed = useRef<string | null>(null);
  useEffect(() => {
    if (resumed.current === thread.id) return;
    resumed.current = thread.id;
    if (threadId !== thread.id) resume(thread);
  }, [thread, threadId, resume]);
  return null;
}
