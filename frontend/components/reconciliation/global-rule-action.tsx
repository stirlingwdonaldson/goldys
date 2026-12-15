"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { invalidateBusinessReads } from "@/lib/query/invalidation";
import { matchingRule, summarizeRule } from "@/lib/rule-logic";
import { sourceIdentity } from "@/lib/sources";
import type { ResolutionRule, SaveResolutionRuleInput } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/components/feedback/toast";

// Historical demo records use display names; live records already use source codes.
function sourceCode(source: string) {
  if (source === "Lightspeed") return "LIGHTSPEED";
  if (source === "Cooking the Books") return "CTB";
  return source;
}

export function GlobalRuleAction({ entityType, fieldKey, source, sources, rules, disabled }: {
  entityType: string;
  fieldKey: string;
  source: string;
  sources: string[];
  rules: ResolutionRule[];
  disabled: boolean;
}) {
  const api = useApi();
  const client = useQueryClient();
  const { toast } = useToast();
  const [allProducts, setAllProducts] = useState(false);
  const save = useMutation({ mutationFn: (input: SaveResolutionRuleInput) => api.saveResolutionRule(input) });
  const key = allProducts ? "*" : fieldKey;
  const current = matchingRule(rules, entityType, key);
  const scope = entityType === "daily_sales" ? "all daily sales" : allProducts ? "all products" : `“${fieldKey}”`;

  async function submit() {
    if (!source || disabled || save.isPending) return;
    const preferred = sourceCode(source);
    // Retain known fallbacks, including sources absent from this particular conflict.
    const priority = [...new Set([preferred, ...(current?.sourcePriority ?? []), ...sources.map(sourceCode)])];
    try {
      await save.mutateAsync({
        ...(current?.fieldKey === key ? { id: current.id } : {}),
        entityType, fieldKey: key, strategy: "priority", sourcePriority: priority,
      });
    } catch {
      return; // The mutation error remains visible beside the action.
    }
    toast({ title: "Global rule saved", description: `${sourceIdentity(source).label} first for ${scope}.`, tone: "success" });
    await invalidateBusinessReads(client);
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <h4 className="text-sm font-semibold">Resolve similar conflicts automatically</h4>
      {entityType === "product_sales" ? (
        <RadioGroup value={allProducts ? "all" : "same"} onValueChange={(value) => setAllProducts(value === "all")} aria-label="Global rule scope" disabled={save.isPending}>
          <div className="flex items-center gap-2">
            <RadioGroupItem id={`rule-same-${fieldKey}`} value="same" />
            <Label htmlFor={`rule-same-${fieldKey}`}>This product, across all dates</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id={`rule-all-${fieldKey}`} value="all" />
            <Label htmlFor={`rule-all-${fieldKey}`}>All products, across all dates</Label>
          </div>
        </RadioGroup>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {source ? `Prefer ${sourceIdentity(source).label} for ${scope}, across past and future dates. Other sources are fallbacks when it has no data.` : "Choose a source above to create a global rule."}
        {" "}Existing manual overrides keep their choices.
        {allProducts ? " Product-specific rules take precedence." : ""}
      </p>
      {current ? <p className="text-xs text-muted-foreground">Current rule: {summarizeRule(current)}. Saving replaces the rule for this scope.</p> : null}
      {save.error ? <p role="alert" className="text-sm text-destructive">Couldn&apos;t save the global rule: {save.error.message}</p> : null}
      <Button variant="outline" className="self-start" disabled={!source || disabled || save.isPending} onClick={() => void submit()}>
        {save.isPending ? "Saving global rule…" : "Save global rule"}
      </Button>
    </div>
  );
}
