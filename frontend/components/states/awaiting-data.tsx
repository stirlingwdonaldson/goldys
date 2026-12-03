import { DataQualifications } from "@/components/data-display/data-qualifications";
import type { LucideIcon } from "lucide-react";
import { Hourglass } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";
import { Card } from "@/components/ui/card";

interface AwaitingDataProps {
  label: string;
  description: string;
  reason: string;
  icon?: LucideIcon;
}

export function AwaitingData({
  label,
  description,
  reason,
  icon: Icon = Hourglass,
}: AwaitingDataProps) {
  return (
    <Card className="flex flex-col gap-3 border-dashed p-4">
      <div className="flex items-center gap-2.5 text-sm font-medium">
        <IconTile>
          <Icon />
        </IconTile>
        <span>{label}</span>
      </div>
      <DataQualifications label={label} notices={[`Incomplete: ${reason}`]}><p className="text-sm text-muted-foreground">{description}</p></DataQualifications>
    </Card>
  );
}
