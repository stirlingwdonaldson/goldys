import { AreaPage } from "@/components/templates/area-page";
import { navItemFor } from "@/lib/nav";

export default function StockPage() {
  return <AreaPage title={navItemFor("/stock")!.label} />;
}
