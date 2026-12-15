"use client";

import { invalidateBusinessReads } from "@/lib/query/invalidation";

import { useState } from "react";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { buildKnownFields, buildRuleRows, entityLabel, fieldLabel, summarizeRule } from "@/lib/rule-logic";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { ListChecks, Plus, Scale } from "lucide-react";
import { StatCard } from "@/components/data-display/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RecomputeBanner } from "@/components/rules/recompute-banner";
import { RuleList } from "@/components/rules/rule-list";
import { RuleEditor } from "@/components/rules/rule-editor";
import { RuleAudit } from "@/components/rules/rule-audit";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import type { ResolutionRule } from "@/lib/api";
import { QueryRegion } from "@/components/states/query-region";
import { PageHeader } from "@/components/layout/page-header";

const ENTITIES = ["daily_sales", "product_sales"];

export function ResolutionRulesContent() {
  const queryApi = useApi();
  const api = useApi();
  const queryClient = useQueryClient();
  const saveRule = useMutation({ mutationFn: api.saveResolutionRule });
  const deleteRule = useMutation({ mutationFn: api.deleteResolutionRule });
  const { demo } = useDemoMode();
  const { data: rules, isPending: loading, error, refetch: reload } = useQuery({ queryKey: ["listResolutionRules"], queryFn: ({ signal }) => queryApi.listResolutionRules({ signal }) });
  const statusQuery = useQuery({ queryKey: ["getRecomputeStatus"], queryFn: ({ signal }) => queryApi.getRecomputeStatus({ signal }) });
  const auditQuery = useQuery({ queryKey: ["listRuleAudit"], queryFn: ({ signal }) => queryApi.listRuleAudit({ signal }) });
  const productsQuery = useQuery({ queryKey: ["listProducts"], queryFn: ({ signal }) => queryApi.listProducts({ signal }) });

  const status = statusQuery.data;
  const audit = auditQuery.data;
  const products = productsQuery.data;

  const [editing, setEditing] = useState<ResolutionRule | null>(null);
  const [creating, setCreating] = useState(false);

  const [deleting, setDeleting] = useState<ResolutionRule | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const { toast } = useToast();

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteRule.mutateAsync(deleting.id);
      toast({
        title: "Rule deleted",
        description: `${entityLabel(deleting.entityType)}, ${fieldLabel(deleting.entityType, deleting.fieldKey)}`,
        tone: "success",
      });
      setDeleting(null);
      await invalidateBusinessReads(queryClient);
    } catch (e) {
      toast({
        title: "Couldn't delete the rule",
        description: e instanceof Error ? e.message : "Try again in a moment.",
        tone: "error",
      });
    } finally {
      setDeleteBusy(false);
    }
  }

  if (loading) return <LoadingState rows={4} />;
  if (error && !rules) {
    return (
      <ErrorState
        title="Couldn't load resolution rules"
        message={error.message}
        correlationId={error.correlationId}
        onRetry={reload}
      />
    );
  }

  const knownFields = buildKnownFields(products ?? []);
  const rows = buildRuleRows(rules ?? [], knownFields);

  const withRule = rows.filter((r) => r.rule).length;
  const withoutRule = rows.length - withRule;
  const blocking = status && (status.state === "recomputing" || status.state === "failed");

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Resolution rules"
        description="Which source wins when your sources disagree, field by field. A saved rule updates every report straight away."
        help={<p>Saving a rule recomputes the resolved views straight away, so every screen reflects the new decision without a separate apply step. Fields without a rule need a manual decision in Reconciliation each time the sources disagree.</p>}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            New rule
          </Button>
        }
      />

      <QueryRegion query={statusQuery} subject="Recompute status">{blocking ? <RecomputeBanner status={status} /> : null}</QueryRegion>
      <QueryRegion query={productsQuery} subject="Product options">{null}</QueryRegion>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="Rule coverage">
        <StatCard
          label="Fields without a rule"
          value={String(withoutRule)}
          hint={withoutRule > 0 ? "Each disagreement on these needs a decision in Reconciliation" : "Every known field has a rule"}
          icon={Scale}
        />
        <StatCard label="Fields with a rule" value={`${withRule} of ${rows.length}`} hint="Decided automatically when sources disagree" icon={ListChecks} />
      </section>

      <Tabs defaultValue="rules">
        <TabsList aria-label="Resolution rules detail">
          <TabsTrigger value="rules">Rules</TabsTrigger>
          <TabsTrigger value="history">Change history</TabsTrigger>
        </TabsList>
        <TabsContent value="rules">
          <RuleList
            rows={rows}
            onEdit={(id) => setEditing(rules?.find((r) => r.id === id) ?? null)}
            onDelete={(id) => setDeleting(rules?.find((r) => r.id === id) ?? null)}
          />
        </TabsContent>
        <TabsContent value="history">
          <QueryRegion query={auditQuery} subject="Change history"><RuleAudit entries={audit ?? []} /></QueryRegion>
        </TabsContent>
      </Tabs>

      {status && !blocking ? <RecomputeBanner status={status} /> : null}

      <Dialog open={deleting !== null} onOpenChange={(o) => !o && !deleteBusy && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this rule?</DialogTitle>
            <DialogDescription>
              {deleting
                ? `${entityLabel(deleting.entityType)}, ${fieldLabel(deleting.entityType, deleting.fieldKey)}: ${summarizeRule(deleting)}. `
                : null}
              Figures it currently decides will need a manual decision in Reconciliation again. The
              deletion is kept in the change history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)} disabled={deleteBusy}>
              Keep rule
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteBusy}>
              {deleteBusy ? "Deleting…" : "Delete rule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RuleEditor
        open={creating || editing !== null}
        initial={editing}
        entities={ENTITIES}
        fieldsByEntity={knownFields}
        demo={demo}
        onSave={async (input) => {
          await saveRule.mutateAsync(input);
          setCreating(false);
          setEditing(null);
          await invalidateBusinessReads(queryClient);
        }}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
