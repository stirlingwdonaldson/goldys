"use client";

import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { Qualifications } from "@/components/states/qualifications";
import { SectionStatusView } from "@/components/states/section-status";
import { StatusBadge } from "@/components/states/status-badge";
import { RecordSheet, type RecordField } from "@/components/tables/record-sheet";
import type { InvoiceIngestFlag } from "@/lib/api/types";
import type { Loaded } from "@/lib/sales/sales";
import { invoiceFlagDetail, invoiceFlagLabel, needsChecking } from "@/lib/stock/invoice-flags";
import { formatValue } from "@/lib/format";
import type { ItemChange, StockSheet as Sheet } from "@/lib/stock/stock";
import { useServerRecord } from "@/lib/url-state/hooks";
import { dayLabel, venueToday } from "@/lib/url-state/period";
import { figure } from "./stock-tables";
import { DocumentList, type DocumentListState } from "@/components/tables/document-list";

function Lines({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col divide-y text-sm">{children}</ul>
    </section>
  );
}

function Line({ label, detail, value }: { label: React.ReactNode; detail?: React.ReactNode; value: React.ReactNode }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-2">
      <span className="min-w-0">{label}{detail ? <span className="block text-xs text-muted-foreground">{detail}</span> : null}</span>
      <span className="shrink-0 font-medium tabular-nums">{value}</span>
    </li>
  );
}

function FlagLines({ title, flags }: { title: string; flags: readonly InvoiceIngestFlag[] }) {
  return (
    <Lines title={title}>
      {flags.map((flag, index) => (
        <Line key={`${flag.flagType}-${flag.stockCode ?? ""}-${index}`} label={invoiceFlagLabel(flag.flagType)}
          detail={[invoiceFlagDetail(flag) ?? "No detail given", flag.stockCode ? `Stock code ${flag.stockCode}` : null, flag.pdfFilename].filter(Boolean).join(" · ")}
          value={dayLabel(venueToday(new Date(flag.occurredAt)))} />
      ))}
    </Lines>
  );
}

function failed<T>(loaded: Loaded<T>, what: string) {
  if (loaded.kind === "ok") return null;
  return <SectionStatusView status={loaded.kind === "denied" ? { kind: "denied", what } : { kind: "error", what }} />;
}

function signedMoney(value: number | null) {
  if (value === null) return <MissingValue reason="Needs a value on both counts" />;
  return `${value >= 0 ? "+" : "−"}${formatValue(Math.abs(value), "currency")}`;
}

const amountOf = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 2 });

function quantity(value: number | null, unit: string | null) {
  return value === null ? "—" : `${amountOf.format(value)}${unit ? `\u00a0${unit}` : ""}`;
}

const CHANGE_DETAIL: Record<ItemChange["status"], (change: ItemChange) => string> = {
  changed: change => `${quantity(change.before, change.unit)} → ${quantity(change.now, change.unit)}`,
  same: change => `${quantity(change.now, change.unit)}, unchanged`,
  new: change => `${quantity(change.now, change.unit)}, not in the previous count`,
  gone: change => `${quantity(change.before, change.unit)} before, not counted this time`,
  unit: () => "Counted in a different unit, so not compared",
};

const CHANGES_SHOWN = 15;

function pdfField(pdfs: DocumentListState | undefined, hasPdf: boolean): React.ReactNode {
  if (!pdfs) return hasPdf ? "Linked" : <MissingValue reason="No PDF linked yet" />;
  if (pdfs.kind === "ok") return pdfs.documents.length === 1 ? "1 linked" : `${pdfs.documents.length} linked, choose below`;
  if (pdfs.kind === "denied") return "No access";
  if (pdfs.kind === "error") return "Couldn't load";
  return <MissingValue reason={pdfs.reason} />;
}

export function StockSheet({ sheet }: { sheet: Sheet }) {
  const { closeRecord } = useServerRecord();
  if (!sheet) return <RecordSheet open={false} onClose={closeRecord} title="" fields={[]} />;

  if (sheet.kind === "wastage") {
    const { record } = sheet;
    const fields: RecordField[] = [
      { label: "Value", value: figure(record.value, "currency", "No line is costed", true) },
      { label: "Lines", value: record.uncosted ? `${record.lines.length}, ${record.uncosted} not costed` : record.lines.length },
    ];
    return (
      <RecordSheet open onClose={closeRecord} title={`Wastage, ${dayLabel(record.date)}`} description="Recorded in Cooking the Books." fields={fields}>
        <Lines title="Items">
          {record.lines.map(line => (
            <Line key={line.lineId} label={line.productName}
              detail={`${quantity(line.quantity, line.unit)} · ${line.reason ?? "No reason recorded"}`}
              value={figure(line.lineValue, "currency", "Not costed", true)} />
          ))}
        </Lines>
      </RecordSheet>
    );
  }

  if (sheet.kind === "invoice") {
    const problem = failed(sheet.invoice, "this invoice");
    if (sheet.invoice.kind !== "ok") {
      return <RecordSheet open onClose={closeRecord} title="Invoice" fields={[]}>{problem}</RecordSheet>;
    }
    const invoice = sheet.invoice.value;
    const checks = sheet.flags.filter(needsChecking);
    const pdfOnly = sheet.flags.filter(flag => !needsChecking(flag));
    const fields: RecordField[] = [
      { label: "Supplier", value: invoice.supplierName },
      { label: "Total incl. GST", value: figure(invoice.totalAmount, "currency", "Total not captured", true) },
      { label: "Ex GST", value: figure(invoice.amountExTax, "currency", "Needs the invoice total", true) },
      { label: "Lines add up to", value: figure(invoice.lineSubtotal, "currency", undefined, true) },
      { label: "Due", value: invoice.dueDate ? dayLabel(invoice.dueDate) : <MissingValue /> },
      { label: "Purchase order", value: invoice.purchaseNumber ?? <MissingValue reason="None given" /> },
      { label: "PDF", value: pdfField(sheet.pdfs, invoice.hasPdf) },
    ];
    return (
      <RecordSheet open onClose={closeRecord} title={`Invoice ${invoice.invoiceNumber}`}
        description={invoice.invoiceDate ? dayLabel(invoice.invoiceDate) : undefined} fields={fields}>
        {checks.length ? (
          <Notice tone="caution">{checks.length === 1 ? "This invoice needs checking" : `This invoice has ${checks.length} checks`} against the supplier&apos;s copy. Purchases may be off until then.</Notice>
        ) : null}
        {checks.length ? <FlagLines title="To check" flags={checks} /> : null}
        {pdfOnly.length ? <FlagLines title="Lines only on the PDF, kept for comparison" flags={pdfOnly} /> : null}
        <Lines title="Lines">
          {invoice.lines.map((line, index) => (
            <Line key={`${line.stockCode ?? line.productNameKey}-${index}`} label={line.productNameKey}
              detail={<>{quantity(line.quantity, line.uom)} at {figure(line.unitCost, "currency", "No unit cost", true)}</>}
              value={formatValue(line.lineTotal, "currency", { cents: true })} />
          ))}
        </Lines>
        {sheet.pdfs ? <DocumentList title={sheet.pdfs.kind === "ok" && sheet.pdfs.documents.length > 1 ? "Supplier PDFs" : "Supplier PDF"} state={sheet.pdfs} /> : null}
        <Qualifications notices={invoice.notices} />
      </RecordSheet>
    );
  }

  if (sheet.kind === "stocktake") {
    const { stocktake, previous } = sheet;
    const fields: RecordField[] = [
      { label: "Counted value", value: figure(stocktake.knownLineValue, "currency", "No line has a value") },
      { label: "Lines", value: stocktake.linesWithoutValue ? `${stocktake.lineCount}, ${stocktake.linesWithoutValue} without a value` : stocktake.lineCount },
      { label: "Complete count", value: stocktake.complete ? "Yes" : <StatusBadge status="partial" label="No, too few lines or too little value" /> },
    ];
    const areas = sheet.lines.kind === "ok" ? [...new Set(sheet.lines.value.map(line => line.area ?? "No area"))].map(area => {
      const lines = (sheet.lines as Extract<typeof sheet.lines, { kind: "ok" }>).value.filter(line => (line.area ?? "No area") === area);
      const known = lines.flatMap(line => line.lineValue === null ? [] : [line.lineValue]);
      return { area, lines: lines.length, unvalued: lines.length - known.length, value: known.length ? known.reduce((sum, value) => sum + value, 0) : null };
    }).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)) : [];
    const changes = sheet.changes.kind === "ok" ? sheet.changes.value.filter(change => change.status !== "same") : [];
    return (
      <RecordSheet open onClose={closeRecord} title={stocktake.description ?? "Stocktake"} description={dayLabel(stocktake.date)} fields={fields}>
        {failed(sheet.lines, "this count's lines")}
        <Qualifications notices={sheet.notices} />
        {areas.length ? (
          <Lines title="By area">
            {areas.map(area => (
              <Line key={area.area} label={area.area} detail={`${area.lines} lines${area.unvalued ? `, ${area.unvalued} without a value` : ""}`}
                value={figure(area.value, "currency", "No line has a value")} />
            ))}
          </Lines>
        ) : null}
        <section aria-label="Changes vs previous complete count" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Changes vs previous complete count</h3>
          {!stocktake.complete ? <p className="text-sm text-muted-foreground">Only complete counts are compared.</p>
            : !previous ? <p className="text-sm text-muted-foreground">No earlier complete count in the last 12 weeks.</p>
            : failed(sheet.changes, "the previous count") ?? (changes.length ? (
              <>
                <p className="text-sm text-muted-foreground">Against {dayLabel(previous.date)}. Largest value changes first.</p>
                <ul className="flex flex-col divide-y text-sm">
                  {changes.slice(0, CHANGES_SHOWN).map(change => (
                    <Line key={change.key} label={change.name} detail={CHANGE_DETAIL[change.status](change)} value={signedMoney(change.valueChange)} />
                  ))}
                </ul>
                {changes.length > CHANGES_SHOWN ? <p className="text-xs text-muted-foreground">{changes.length - CHANGES_SHOWN} smaller changes not shown.</p> : null}
              </>
            ) : <p className="text-sm text-muted-foreground">Every item matches {dayLabel(previous.date)}.</p>)}
        </section>
      </RecordSheet>
    );
  }

  const { recipe, composition } = sheet;
  const fields: RecordField[] = [
    { label: "Cost a portion", value: figure(recipe.costPerPortion, "currency", "Not costed", true) },
    { label: "Menu price", value: figure(recipe.menuPrice, "currency", recipe.menuState === "NOT_ON_MENU" ? "Not on the menu" : "No price found", true) },
    { label: "GP %", value: figure(recipe.gpPercent, "percent", "Needs a cost and a price") },
    { label: "Costed", value: recipe.capturedAt ? <span className="inline-flex items-center gap-2">{dayLabel(recipe.capturedAt.slice(0, 10))}{recipe.stale ? <StatusBadge status="partial" label="Overdue" /> : null}</span> : <MissingValue /> },
  ];
  return (
    <RecordSheet open onClose={closeRecord} title={recipe.name ?? "Unnamed recipe"} description={recipe.folder ?? undefined} fields={fields}>
      {failed(composition, "this recipe's ingredients") ?? (composition.kind === "ok" && composition.value ? (
        <>
          {composition.value.difference !== null && Math.abs(composition.value.difference) >= 0.01 ? (
            <Notice tone="caution">Ingredients add up to {formatValue(composition.value.calculatedTotal ?? 0, "currency", { cents: true })}, not the {formatValue(composition.value.sourceComponentTotal ?? 0, "currency", { cents: true })} Cooking the Books shows.</Notice>
          ) : null}
          <Lines title="Ingredients">
            {composition.value.definition.stocks.map(stock => (
              <Line key={stock.lineId} label={stock.description ?? stock.stockCode ?? "Unnamed item"}
                detail={`${quantity(stock.quantity, stock.unit)}${stock.supplierName ? ` · ${stock.supplierName}` : ""}${stock.brokenLink ? " · Link to stock item broken" : ""}`}
                value={figure(stock.cost, "currency", "Not costed", true)} />
            ))}
          </Lines>
        </>
      ) : <p className="text-sm text-muted-foreground">Cooking the Books hasn&apos;t sent this recipe&apos;s ingredients.</p>)}
    </RecordSheet>
  );
}
