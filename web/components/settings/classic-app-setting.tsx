import { buttonVariants } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";

export function ClassicAppSetting() {
  return (
    <FieldSet>
      <FieldLegend>Classic app</FieldLegend>
      <FieldDescription>For pages the new app doesn&apos;t have yet, such as the weekly report and recipes.</FieldDescription>
      <a href="/classic" className={buttonVariants({ variant: "outline", className: "self-start" })}>
        Open classic app
      </a>
    </FieldSet>
  );
}
