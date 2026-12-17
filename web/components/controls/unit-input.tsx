"use client";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { parseEntered } from "@/lib/format";
import { cn } from "@/lib/utils";

export type InputUnit = "currency" | "percent" | "count";

export function UnitInput({ id, name, label, unit, defaultValue, description, required = true, onValueChange, className }: {
  id: string;
  name?: string;
  label: string;
  unit: InputUnit;
  defaultValue?: number | null;
  description?: string;
  required?: boolean;
  onValueChange?: (value: number | null) => void;
  className?: string;
}) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        {unit === "currency" ? <span aria-hidden className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">$</span> : null}
        <Input id={id} name={name} inputMode="decimal" required={required} autoComplete="off"
          defaultValue={defaultValue === null || defaultValue === undefined ? "" : String(defaultValue)}
          onChange={onValueChange ? event => onValueChange(parseEntered(event.target.value)) : undefined}
          className={cn("tabular-nums", unit === "currency" && "pl-6", unit === "percent" && "pr-7")} />
        {unit === "percent" ? <span aria-hidden className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground">%</span> : null}
      </div>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}
