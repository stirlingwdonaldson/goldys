import { AreaPage } from "@/components/templates/area-page";
import { navItemFor } from "@/lib/nav";

export default function CashPage() {
  return <AreaPage title={navItemFor("/cash")!.label} />;
}
