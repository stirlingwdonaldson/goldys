"use client";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export function SelectControl<T extends string>({ id, label, description, options, value, onValueChange, placeholder, size = "default", hideLabel = false }: {
  id: string;
  label: string;
  description?: string;
  options: readonly SelectOption<T>[];
  value: T | null;
  onValueChange: (value: T) => void;
  placeholder?: string;
  size?: "sm" | "default";
  hideLabel?: boolean;
}) {
  return (
    <Field className="w-fit">
      <FieldLabel htmlFor={id} className={hideLabel ? "sr-only" : undefined}>{label}</FieldLabel>
      <Select items={options} value={value}
        onValueChange={next => {
          const option = options.find(candidate => candidate.value === next);
          if (option) onValueChange(option.value);
        }}>
        <SelectTrigger id={id} size={size} className="min-w-40">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}
