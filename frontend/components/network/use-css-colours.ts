"use client";

import { useEffect, useState } from "react";
import { readCssColour } from "@/lib/css-colour";

export function useCssColours<K extends string>(variables: Record<K, string>): Partial<Record<K, string>> {
  const [colours, setColours] = useState<Partial<Record<K, string>>>({});
  const key = JSON.stringify(variables);
  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const parsed = JSON.parse(key) as Record<K, string>;
    const resolved: Partial<Record<K, string>> = {};
    for (const [name, variable] of Object.entries(parsed) as [K, string][]) {
      resolved[name] = readCssColour(style, variable);
    }
    setColours(resolved);
  }, [key]);
  return colours;
}
