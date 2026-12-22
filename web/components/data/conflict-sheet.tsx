"use client";

import { Notice } from "@/components/states/notice";
import { SectionStatusView } from "@/components/states/section-status";
import { RecordSheet } from "@/components/tables/record-sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type { SourceFigure } from "@/lib/data/conflicts";
import { useServerRecord } from "@/lib/url-state/hooks";
import { SourceFigureText } from "./conflict-table";

export interface ConflictSheetView {
  title: string;
  description: string;
  kind: "daily" | "product";
  status: { kind: "ok" } | { kind: "denied" } | { kind: "error" };
  figures: SourceFigure[];
  decided: { name: string; by: string | null; when: string | null; reason: string | null } | null;
  form: { action: string; returnTo: string; date: string; product: string | null; field: string };
}

export function ConflictSheet({ view }: { view: ConflictSheetView | null }) {
  const { closeRecord } = useServerRecord();
  if (!view) return <RecordSheet open={false} onClose={closeRecord} title="" fields={[]} />;
  if (view.status.kind !== "ok") {
    return (
      <RecordSheet open onClose={closeRecord} title={view.title} fields={[]}>
        <SectionStatusView status={view.status.kind === "denied" ? { kind: "denied", what: "this record" } : { kind: "error", what: "this record" }} />
      </RecordSheet>
    );
  }
  const choices = view.figures.filter(figure => figure.present);
  return (
    <RecordSheet open onClose={closeRecord} title={view.title} description={view.description}
      fields={view.figures.map(figure => ({ label: figure.name, value: <SourceFigureText figure={figure} kind={view.kind} /> }))}>
      {view.decided ? (
        <Notice tone="good">
          Using {view.decided.name}{view.decided.by ? `, chosen by ${view.decided.by}` : ""}{view.decided.when ? ` ${view.decided.when}` : ""}.
          {view.decided.reason ? ` “${view.decided.reason}”` : ""}
        </Notice>
      ) : null}
      {choices.length ? (
        <form method="post" action={view.form.action} className="flex flex-col gap-4">
          <input type="hidden" name="kind" value={view.kind} />
          <input type="hidden" name="date" value={view.form.date} />
          <input type="hidden" name="field" value={view.form.field} />
          {view.form.product ? <input type="hidden" name="product" value={view.form.product} /> : null}
          <input type="hidden" name="return" value={view.form.returnTo} />
          <FieldSet>
            <FieldLegend variant="label">{view.decided ? "Use a different figure" : "Which figure should Goldy's use?"}</FieldLegend>
            <FieldDescription>Only Goldy&apos;s reports change. The source systems stay as they are.</FieldDescription>
            <RadioGroup name="source" required defaultValue={choices.length === 1 ? choices[0].source : undefined}>
              {choices.map(figure => (
                <Field key={figure.source} orientation="horizontal">
                  <RadioGroupItem id={`source-${figure.source}`} value={figure.source} aria-labelledby={`source-${figure.source}-label`} />
                  <FieldLabel id={`source-${figure.source}-label`} htmlFor={`source-${figure.source}`} className="font-normal">
                    {figure.name}: <SourceFigureText figure={figure} kind={view.kind} />
                  </FieldLabel>
                </Field>
              ))}
            </RadioGroup>
          </FieldSet>
          <Field>
            <FieldLabel htmlFor="decision-reason">Why (optional)</FieldLabel>
            <Textarea id="decision-reason" name="reason" maxLength={500} placeholder="e.g. Till count matched the bank deposit" />
          </Field>
          <Field orientation="horizontal">
            <Checkbox id="decision-global" name="global" aria-describedby="decision-global-detail" />
            <FieldContent>
              <FieldLabel htmlFor="decision-global" className="font-normal">Make this a global rule</FieldLabel>
              <FieldDescription id="decision-global-detail">
                Use this source for {view.kind === "daily" ? "every day's sales" : "every item, every day"} and stop flagging differences. If it has no figure, the next source is used. Figures already chosen by hand stay.
              </FieldDescription>
            </FieldContent>
          </Field>
          <Button type="submit" className="self-start">Use this figure</Button>
        </form>
      ) : <Notice tone="caution">No source has a figure, so there&apos;s nothing to choose yet.</Notice>}
    </RecordSheet>
  );
}
