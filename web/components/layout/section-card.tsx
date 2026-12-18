import { Qualifications } from "@/components/states/qualifications";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function SectionCard({ title, description, action, status, flush = false, minHeight, notices, children }: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  status?: SectionStatus;
  flush?: boolean;
  minHeight?: string;
  notices?: readonly string[];
  children: React.ReactNode;
}) {
  const ready = !status || status.kind === "ready";
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-semibold">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent className={cn(flush && ready && "px-0 [&_[data-slot=table-container]]:px-1", minHeight)}>
        {ready ? children : <SectionStatusView status={status} />}
        <Qualifications notices={notices} className={cn("mt-4", flush && ready && "px-(--card-spacing)")} />
      </CardContent>
    </Card>
  );
}
