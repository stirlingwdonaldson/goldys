import { UnderDevelopment } from "@/components/states/under-development";
import { AreaPage } from "@/components/templates/area-page";
import { navItemFor } from "@/lib/nav";

export default function SalesPage() {
  return (
    <AreaPage
      title={navItemFor("/sales")!.label}
      underDevelopment={
        <UnderDevelopment title="Menu mix and specials" description="Category mix and special-night counts, such as parmas and steaks." />
      }
    />
  );
}
