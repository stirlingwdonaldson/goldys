import Link from "next/link";
import { ArrowUpRight, MessagesSquare } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";

/** Front-page entry to Ask Goldy's. Each question opens Ask with the composer prefilled, not sent. */
export function AskPrompt({ questions }: { questions: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/ask-goldys"
        className="flex h-12 items-center gap-3 rounded-2xl border border-white/80 bg-white/70 px-4 text-sm text-muted-foreground shadow-sm transition-colors hover:bg-white hover:text-foreground"
      >
        <MessagesSquare className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Ask a question about the pub…</span>
        <Kbd className="ml-auto">⌘J</Kbd>
      </Link>
      <ul className="flex flex-col divide-y divide-foreground/5">
        {questions.map((q) => (
          <li key={q}>
            <Link href={`/ask-goldys?q=${encodeURIComponent(q)}`} className="group flex items-center gap-2 py-2.5 text-sm">
              <span className="transition-colors group-hover:text-status-info">{q}</span>
              <ArrowUpRight className="ml-auto size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
