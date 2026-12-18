import { cn } from "@/lib/utils";

export function MissingValue({ reason, className }: { reason?: string; className?: string }) {
  return (
    <span className={cn("text-muted-foreground", className)} title={reason ?? "No data"}>
      <span aria-hidden>—</span>
      <span className="sr-only">{reason ?? "No data"}</span>
    </span>
  );
}
