import type { ReactNode } from "react";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export type AttentionAction = { label: string; href: string } | { label: string; onClick: () => void };

/**
 * The page template's single "what needs attention" callout: what limits trust in the
 * figures, and one way to where it is fixed (docs/design/information-architecture.md).
 */
export function AttentionCallout({ title, children, action }: { title: string; children?: ReactNode; action?: AttentionAction | ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-wrap items-start gap-4 rounded-card bg-status-conflict-soft p-4 ring-1 ring-status-conflict/20">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-conflict" aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="text-body-medium text-text-primary">{title}</h2>
        {children ? <div className="mt-2 max-w-[72ch] text-body-regular text-text-secondary">{children}</div> : null}
      </div>
      {isAction(action) ? (
        "href" in action ? (
          <Button asChild variant="outline" size="sm"><Link href={action.href}>{action.label}</Link></Button>
        ) : (
          <Button variant="outline" size="sm" onClick={action.onClick}>{action.label}</Button>
        )
      ) : (action ?? null)}
    </section>
  );
}

function isAction(action: unknown): action is AttentionAction {
  return typeof action === "object" && action !== null && "label" in action && ("href" in action || "onClick" in action);
}
