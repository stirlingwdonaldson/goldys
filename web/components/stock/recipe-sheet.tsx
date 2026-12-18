"use client";

import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { SectionStatusView } from "@/components/states/section-status";
import { StatusBadge } from "@/components/states/status-badge";
import { RecordSection, RecordList, RecordListItem, RecordTags } from "@/components/tables/record-section";
import { RecordSheet, type RecordField } from "@/components/tables/record-sheet";
import type { RecipeDetails, RecipeReference, RecipeSection } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import type { Loaded } from "@/lib/sales/sales";
import {
  capturedLabel, choicesOf, costSourceLabel, fieldLabel, fieldValue, issueText, sectionLabel, sectionsNamed, sellingPrice, type Choices,
} from "@/lib/stock/recipes";
import type { StockSheet } from "@/lib/stock/stock";
import { useServerRecord } from "@/lib/url-state/hooks";
import { dayLabel } from "@/lib/url-state/period";
import { figure } from "./stock-tables";

type RecipeSheetModel = Extract<NonNullable<StockSheet>, { kind: "recipe" }>;

const amountOf = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 3 });

function quantity(value: number | null, unit: string | null) {
  return value === null ? "—" : `${amountOf.format(value)}${unit ? ` ${unit}` : ""}`;
}

function failed<T>(loaded: Loaded<T>, what: string) {
  if (loaded.kind === "ok") return null;
  return <SectionStatusView status={loaded.kind === "denied" ? { kind: "denied", what } : { kind: "error", what }} />;
}

function RecipeLink({ reference }: { reference: Pick<RecipeReference, "recipeId" | "name" | "available"> }) {
  const { openRecord } = useServerRecord();
  const name = reference.name ?? `Recipe #${reference.recipeId}`;
  if (!reference.available) return <>{name} <span className="text-xs text-muted-foreground">(details not received)</span></>;
  return (
    <button type="button" className="text-left underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
      onClick={() => openRecord(`r:${reference.recipeId}`)}>{name}</button>
  );
}

const CHOICE_EMPTY: Record<Exclude<Choices["kind"], "selected">, (choices: Choices) => string> = {
  noneSelected: () => "None ticked in Cooking the Books. That doesn't mean there are none.",
  failed: choices => choices.kind === "failed" && choices.notice ? `Couldn't collect: ${choices.notice}` : "The latest collection failed.",
  notReceived: () => "Not received from Cooking the Books.",
};

function ChoiceTags({ choices }: { choices: Choices }) {
  return <RecordTags names={choices.kind === "selected" ? choices.names : []} empty={choices.kind === "selected" ? "" : CHOICE_EMPTY[choices.kind](choices)} />;
}

function fieldDisplay(path: string, value: string | null) {
  if (value === null || value === "") return <MissingValue reason="Not supplied" />;
  if (/date/i.test(path)) return /^\d{4}-\d{2}-\d{2}$/.test(value) ? dayLabel(value) : value;
  const amount = Number(value);
  return Number.isFinite(amount) ? formatValue(amount, "currency", { cents: true }) : value;
}

function ObservedFigures({ sections, skipEmpty = false }: { sections: RecipeSection[]; skipEmpty?: boolean }) {
  return (
    <RecordList>
      {sections.flatMap((section, index) => section.fields.filter(field => !skipEmpty || field.value !== null).map(field => (
        <RecordListItem key={`${index}:${field.path}`} label={fieldLabel(field)}
          detail={`Captured ${capturedLabel(section.evidence.capturedAt)}`} value={fieldDisplay(field.path, field.value)} />
      )))}
    </RecordList>
  );
}

function CaptureHistory({ details, checkedAt }: { details: RecipeDetails; checkedAt: number }) {
  const limit = (details.freshnessLimitSeconds ?? 36 * 60 * 60) * 1000;
  return (
    <RecordSection title="Capture history" collapsible defaultOpen={false} description={details.costSelection}>
      <RecordList>
        {details.collection ? (
          <RecordListItem label="Latest Cooking the Books run"
            detail={details.collection.status.toLowerCase().replace(/_/g, " ")}
            value={details.collection.lastRunAt ? capturedLabel(details.collection.lastRunAt) : <MissingValue reason="Not recorded" />} />
        ) : null}
        {details.latestAttempts.filter(attempt => !attempt.successful).map(attempt => (
          <RecordListItem key={`attempt:${attempt.section}`} label={`${sectionLabel(attempt.section)}: last attempt failed`}
            detail={attempt.notice ?? "Earlier values kept where there are any"} value={capturedLabel(attempt.evidence.capturedAt)} />
        ))}
        {details.sections.map((section, index) => {
          const overdue = checkedAt - new Date(section.evidence.capturedAt).getTime() > limit;
          return (
            <RecordListItem key={`${section.section}:${index}`}
              label={<span className="inline-flex flex-wrap items-center gap-2">{sectionLabel(section.section)}{overdue ? <StatusBadge status="partial" label="Refresh overdue" /> : null}</span>}
              detail={`${section.evidence.sourceSystem} · ${section.evidence.endpoint}`}
              value={capturedLabel(section.evidence.capturedAt)} />
          );
        })}
      </RecordList>
    </RecordSection>
  );
}

function Method({ details, description, hints }: { details: RecipeDetails | null; description: string | null; hints: string | null }) {
  const header = details ? sectionsNamed(details, "HEADER").at(-1) : undefined;
  const method = description?.trim() || fieldValue(header, "recipeDesc")?.trim() || null;
  const tips = hints?.trim() || fieldValue(header, "recipeHandyHints")?.trim() || null;
  return (
    <RecordSection title="Method">
      {method ? <p className="text-sm whitespace-pre-wrap">{method}</p>
        : <p className="text-sm text-muted-foreground">{header || description !== null ? "No method recorded in Cooking the Books." : "Not received from Cooking the Books."}</p>}
      {tips ? <p className="text-xs whitespace-pre-wrap text-muted-foreground">Hints: {tips}</p> : null}
    </RecordSection>
  );
}

export function RecipeSheet({ sheet }: { sheet: RecipeSheetModel }) {
  const { closeRecord } = useServerRecord();
  const { recipe, composition, details } = sheet;
  const price = sellingPrice(recipe);
  const value = composition.kind === "ok" ? composition.value : null;
  const info = details.kind === "ok" ? details.value : null;
  const fields: RecordField[] = [
    { label: "Cost a portion", value: figure(recipe.costPerPortion, "currency", "Not costed", true) },
    { label: "Cost source", value: costSourceLabel(recipe) ?? <MissingValue reason="Not recorded" /> },
    { label: "Portion", value: recipe.portionSize ?? <MissingValue reason="Not recorded in Cooking the Books" /> },
    price.kind === "menu" ? { label: "Menu price", value: formatValue(price.price, "currency", { cents: true }) }
      : price.kind === "lastSold" ? { label: "Last sold price", value: (
        <span className="inline-flex flex-col items-end">
          {formatValue(price.price, "currency", { cents: true })}
          <span className="text-xs font-normal text-muted-foreground">{price.date ? `Last sold ${dayLabel(price.date)}` : "Last sold date not recorded"}</span>
        </span>
      ) }
      : { label: "Selling price", value: <StatusBadge status="missing" label="No price matched" /> },
    { label: "GP %", value: figure(recipe.gpPercent, "percent", "Needs a cost and a price") },
    { label: "Costed", value: recipe.capturedAt ? <span className="inline-flex items-center gap-2">{dayLabel(recipe.capturedAt.slice(0, 10))}{recipe.stale ? <StatusBadge status="partial" label="Overdue" /> : null}</span> : <MissingValue /> },
  ];
  const failedAttempts = info?.latestAttempts.filter(attempt => !attempt.successful) ?? [];
  const usages = value?.definition.usages ?? [];
  const pos = info ? sectionsNamed(info, "POS_PRICE_INPUT") : [];
  const legacy = info ? sectionsNamed(info, "LEGACY_COST") : [];
  return (
    <RecordSheet open onClose={closeRecord} title={recipe.name ?? "Unnamed recipe"} description={recipe.folder ?? undefined} fields={fields}>
      {info?.collectionEnabled === false ? <Notice tone="caution">Recipe updates from Cooking the Books are paused, so this may be out of date.</Notice> : null}
      {failedAttempts.length ? (
        <Notice tone="caution">
          {failedAttempts.length === 1 ? `The latest ${sectionLabel(failedAttempts[0].section).toLowerCase()} refresh failed` : `${failedAttempts.length} section refreshes failed`}; earlier values are kept where there are any.
        </Notice>
      ) : null}
      {failed(details, "this recipe's details")}
      {details.kind === "ok" && !info ? <p className="text-sm text-muted-foreground">Cooking the Books hasn&apos;t sent this recipe&apos;s details.</p> : null}
      {info || value ? <Method details={info} description={value?.definition.header.description ?? null} hints={value?.definition.header.hints ?? null} /> : null}

      {failed(composition, "this recipe's ingredients") ?? (value ? (
        <>
          {value.difference !== null && Math.abs(value.difference) >= 0.01 ? (
            <Notice tone="caution">Ingredients add up to {formatValue(value.calculatedTotal ?? 0, "currency", { cents: true })}, not the {formatValue(value.sourceComponentTotal ?? 0, "currency", { cents: true })} Cooking the Books shows.</Notice>
          ) : null}
          <RecordSection title="Ingredients">
            {value.definition.stocks.length ? (
              <RecordList>
                {value.definition.stocks.map(stock => (
                  <RecordListItem key={stock.lineId} label={stock.description ?? stock.stockCode ?? "Unnamed item"}
                    detail={`${quantity(stock.quantity, stock.unit)}${stock.supplierName ? ` · ${stock.supplierName}` : ""}${stock.brokenLink ? " · Link to stock item broken" : ""}`}
                    value={figure(stock.cost, "currency", "Not costed", true)} />
                ))}
              </RecordList>
            ) : <p className="text-sm text-muted-foreground">No stock items, only sub-recipes.</p>}
          </RecordSection>
        </>
      ) : <p className="text-sm text-muted-foreground">Cooking the Books hasn&apos;t sent this recipe&apos;s ingredients.</p>)}

      {usages.length ? (
        <RecordSection title="Sub-recipes">
          <RecordList>
            {usages.map(usage => (
              <RecordListItem key={usage.lineId} label={<RecipeLink reference={{ recipeId: usage.recipeId, name: usage.name, available: true }} />}
                detail={`${quantity(usage.quantity, usage.unit)}${usage.brokenLink ? " · Link to sub-recipe broken" : ""}`}
                value={figure(usage.cost, "currency", "Not costed", true)} />
            ))}
          </RecordList>
        </RecordSection>
      ) : info?.uses.length ? (
        <RecordSection title="Sub-recipes" description="From the recorded recipe; quantities weren't received.">
          <RecordList>{info.uses.map(use => <RecordListItem key={use.recipeId} label={<RecipeLink reference={use} />} />)}</RecordList>
        </RecordSection>
      ) : null}

      {value?.issues.length ? (
        <RecordSection title="Costing checks">
          <ul className="flex flex-col gap-1">
            {value.issues.map((issue, index) => <li key={`${issue}:${index}`}><Notice tone="caution">{issueText(issue)}</Notice></li>)}
          </ul>
        </RecordSection>
      ) : null}

      {info?.usedIn.length ? (
        <RecordSection title="Used in">
          <RecordList>{info.usedIn.map(parent => <RecordListItem key={parent.recipeId} label={<RecipeLink reference={parent} />} />)}</RecordList>
        </RecordSection>
      ) : null}

      {info ? (
        <RecordSection title="Allergens and dietary" description="As ticked in Cooking the Books. An unticked allergen doesn't mean it's absent.">
          <p className="text-xs font-medium">Allergens</p>
          <ChoiceTags choices={choicesOf(info, "ALLERGENS")} />
          <p className="text-xs font-medium">Dietary</p>
          <ChoiceTags choices={choicesOf(info, "DIETARY")} />
        </RecordSection>
      ) : null}

      {pos.length ? (
        <RecordSection title="POS price observations" description="Prices this recipe sold at, matched by name. Not a confirmed current menu price.">
          <ObservedFigures sections={pos} skipEmpty />
        </RecordSection>
      ) : null}

      {legacy.length ? (
        <RecordSection title="Recorded Cooking the Books costs">
          <ObservedFigures sections={legacy} />
        </RecordSection>
      ) : null}

      {info ? <CaptureHistory details={info} checkedAt={sheet.checkedAt} /> : null}
    </RecordSheet>
  );
}
