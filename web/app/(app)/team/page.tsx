import { UnderDevelopment } from "@/components/states/under-development";
import { PageHeader } from "@/components/templates/page-header";

export default function TeamPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Team" />
      <UnderDevelopment title="Staff happiness" description="How the team is feeling, week by week." />
    </div>
  );
}
