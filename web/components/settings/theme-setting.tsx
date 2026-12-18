"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

const subscribeNothing = () => () => {};

export function ThemeSetting() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  return (
    <FieldSet>
      <FieldLegend className="sr-only">Theme</FieldLegend>
      <RadioGroup className="flex flex-wrap gap-6" value={mounted ? (theme ?? "system") : null} onValueChange={value => setTheme(String(value))}>
        {THEMES.map(option => (
          <Field key={option.value} orientation="horizontal">
            <RadioGroupItem id={`theme-${option.value}`} value={option.value} />
            <FieldLabel htmlFor={`theme-${option.value}`} className="font-normal">{option.label}</FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
