import { SectionCard } from "@/components/layout/section-card";
import { buttonVariants } from "@/components/ui/button";

export function ClassicAppSetting() {
  return (
    <SectionCard
      title="Classic app"
      action={<a href="/classic" className={buttonVariants({ variant: "outline", size: "sm" })}>Open classic app</a>}>
      <p className="text-sm text-muted-foreground">For pages the new app doesn&apos;t have yet, such as the weekly report and recipes.</p>
    </SectionCard>
  );
}
