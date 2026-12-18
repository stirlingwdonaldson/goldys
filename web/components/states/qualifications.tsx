import { RiInformationLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

export function Qualifications({ notices, label = "About these figures", className }: {
  notices: readonly string[] | null | undefined;
  label?: string;
  className?: string;
}) {
  const shown = [...new Set((notices ?? []).map(notice => notice.trim()).filter(Boolean))];
  if (!shown.length) return null;
  return (
    <ul aria-label={label} className={cn("flex flex-col gap-1 text-xs text-muted-foreground", className)}>
      {shown.map(notice => (
        <li key={notice} className="flex items-start gap-1.5">
          <RiInformationLine aria-hidden className="mt-px size-3.5 shrink-0" />
          <span className="min-w-0">{notice}</span>
        </li>
      ))}
    </ul>
  );
}
