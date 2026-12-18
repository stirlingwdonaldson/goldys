import { PageHeader } from "@/components/templates/page-header";
import { ComponentGallery } from "./_gallery/component-gallery";

export default function ComponentsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Components" />
      <ComponentGallery />
    </div>
  );
}
