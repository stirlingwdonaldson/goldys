import { RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

export function ForecastUpdate({ returnPath, pending }: { returnPath: string; pending: boolean }) {
  return (
    <form method="post" action="/plan/forecast/run">
      <input type="hidden" name="return" value={returnPath} />
      <Button type="submit" variant="outline" disabled={pending}>
        <RiRefreshLine aria-hidden data-icon="inline-start" />
        {pending ? "Updating forecast" : "Update forecast"}
      </Button>
    </form>
  );
}
