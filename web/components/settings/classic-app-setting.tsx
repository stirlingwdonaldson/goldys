import { buttonVariants } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";

export function ClassicAppSetting() {
  return (
    <FieldSet>
      <FieldLegend>Classic app</FieldLegend>
      <FieldDescription>The previous version of Goldy&apos;s, kept while the new one is finished.</FieldDescription>
      <a href="/classic" className={buttonVariants({ variant: "outline", className: "self-start" })}>
        Open classic app
      </a>
    </FieldSet>
  );
}
