import { RiDownloadLine } from "@remixicon/react";
import { Hint } from "@/components/controls/hint";
import { Button } from "@/components/ui/button";

export const DOWNLOAD_ACTION = "/reports/download";

export function DownloadReport({ from, weeks = 1, label = "Download report", variant = "default", unavailable }: {
  from?: string;
  weeks?: number;
  label?: string;
  variant?: "default" | "outline";
  unavailable?: string;
}) {
  if (!from || unavailable) {
    return (
      <Hint content={unavailable ?? "Nothing to download for this period"}>
        <span tabIndex={0} className="inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Button variant={variant} disabled aria-label={`${label}: ${unavailable ?? "unavailable"}`}>
            <RiDownloadLine data-icon="inline-start" />
            {label}
          </Button>
        </span>
      </Hint>
    );
  }
  return (
    <form method="post" action={DOWNLOAD_ACTION}>
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="weeks" value={weeks} />
      <Button type="submit" variant={variant}>
        <RiDownloadLine data-icon="inline-start" />
        {label}
      </Button>
    </form>
  );
}
