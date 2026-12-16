import { AreaPage } from "@/components/templates/area-page";
import { navItemFor } from "@/lib/nav";

export default function LabourPage() {
  return <AreaPage title={navItemFor("/labour")!.label} />;
}
