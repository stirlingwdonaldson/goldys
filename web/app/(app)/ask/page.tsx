import { AskEmptyState } from "@/components/ask/ask-empty-state";
import { PageHeader } from "@/components/templates/page-header";

export default function AskPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Ask Goldy's" />
      <AskEmptyState />
    </div>
  );
}
