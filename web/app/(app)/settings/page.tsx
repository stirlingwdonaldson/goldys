import { PageHeader } from "@/components/templates/page-header";
import { TemplateSlot } from "@/components/templates/template-slot";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" />
      <TemplateSlot name="Settings" />
    </div>
  );
}
