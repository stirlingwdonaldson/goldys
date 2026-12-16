import { UnderDevelopment } from "@/components/states/under-development";
import { AreaPage } from "@/components/templates/area-page";
import { navItemFor } from "@/lib/nav";

export default function GuestsPage() {
  return (
    <AreaPage
      title={navItemFor("/guests")!.label}
      underDevelopment={
        <>
          <UnderDevelopment title="Functions and events" description="The pipeline of enquiries, holds and confirmed functions." />
          <UnderDevelopment title="Marketing" description="Campaigns and what they brought in." />
        </>
      }
    />
  );
}
