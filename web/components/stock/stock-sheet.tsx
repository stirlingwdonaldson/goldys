"use client";

import { SelectControl } from "@/components/controls/select-control";
import { PeriodComparison } from "@/components/metrics/period-comparison";
import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { Qualifications } from "@/components/states/qualifications";
import { SectionStatusView } from "@/components/states/section-status";
import { StatusBadge } from "@/components/states/status-badge";
import { RecordSheet, type RecordField } from "@/components/tables/record-sheet";
import type { InvoiceIngestFlag } from "@/lib/api/types";
import { RecipeSheet } from "./recipe-sheet";
import type { Loaded } from "@/lib/sales/sales";
import { invoiceFlagDetail, invoiceFlagLabel, needsChecking } from "@/lib/stock/invoice-flags";
import { formatValue } from "@/lib/format";
import { changeCounts, filterChanges, previousLabel, previousWastageFigure, wastageFigure, type StockSheet as Sheet } from "@/lib/stock/stock";
import { useStockSheet } from "@/lib/url-state/hooks";
import type { StocktakeChangeFilter } from "@/lib/url-state/parsers";
import { dayLabel, venueToday } from "@/lib/url-state/period";
import { figure, StocktakeChangesTable, StocktakeLinesTable, WastageLinesTable } from "./stock-tables";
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

const amountOf = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 2 });

function quantity(value: number | null, unit: string | null) {
  return value === null ? "—" : `${amountOf.format(value)}${unit ? `\u00a0${unit}` : ""}`;
}

const FILTER_LABEL: Record<StocktakeChangeFilter, string> = {
  changes: "All changes", changed: "Changed", new: "New this count", gone: "Not counted", unit: "Different unit", all: "Every item",
};

function yesNo(value: boolean | null, yes: string, no: string, reason: string) {
  return value === null ? <MissingValue reason={reason} /> : value ? yes : no;
}

function pdfField(pdfs: DocumentListState | undefined, hasPdf: boolean): React.ReactNode {
  if (!pdfs) return hasPdf ? "Linked" : <MissingValue reason="No PDF linked yet" />;
  if (pdfs.kind === "ok") return pdfs.documents.length === 1 ? "1 linked" : `${pdfs.documents.length} linked, choose below`;
  if (pdfs.kind === "denied") return "No access";
  if (pdfs.kind === "error") return "Couldn't load";
  return <MissingValue reason={pdfs.reason} />;
}

export function StockSheet({ sheet }: { sheet: Sheet }) {
  const { close: closeRecord, filter, search, setComparison, setFilter, setSearch } = useStockSheet();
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
              detail={`${quantity(line.quantity, line.unit)} · ${line.reason ?? "No reason recorded"}${line.supplierName ? ` · ${line.supplierName}` : ""}`}
              value={figure(line.lineValue, "currency", "Not costed", true)} />
          ))}
        </Lines>
      </RecordSheet>
    );
  }

  if (sheet.kind === "wastageGroup") {
    const { group, range } = sheet;
    const times = group.lines.length;
    const fields: RecordField[] = [
      { label: "Times wasted", value: `${times} ${times === 1 ? "time" : "times"}${group.uncosted ? `, ${group.uncosted} not costed` : ""}` },
      group.kind === "item"
        ? { label: "Total quantity", value: group.quantities.map(row => quantity(row.quantity, row.unit)).join(", ") }
        : { label: "Items", value: new Set(group.lines.map(line => line.productName)).size },
    ];
    return (
      <RecordSheet open onClose={closeRecord} size="wide" title={group.name}
        description={group.kind === "item" ? "Every time this item was recorded as waste in this period, in Cooking the Books' units." : "Every waste line recorded with this reason in this period."}
        fields={fields}>
        <PeriodComparison label="Value at cost" unit="currency" polarity="lowerIsBetter" against={previousLabel(range)}
          figure={wastageFigure(group.value, group.uncosted)} previous={previousWastageFigure(group.previous)} />
        <section aria-label="Wastage lines" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Lines</h3>
          <WastageLinesTable rows={group.lines} kind={group.kind} />
        </section>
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
    const { stocktake, previous, options } = sheet;
    const fields: RecordField[] = [
      { label: "Counted value", value: figure(stocktake.knownLineValue, "currency", "No line has a value") },
      { label: "Cooking the Books total", value: figure(stocktake.sourceTotalValue, "currency", "Cooking the Books sent no total") },
      { label: "Lines", value: stocktake.linesWithoutValue ? `${stocktake.lineCount}, ${stocktake.linesWithoutValue} without a value` : stocktake.lineCount },
      { label: "Complete count", value: stocktake.complete ? "Yes" : <StatusBadge status="partial" label="No, too few lines or too little value" /> },
      { label: "Cooking the Books count", value: yesNo(stocktake.partial, "Partial", "Full", "Not marked full or partial") },
      { label: "Locked", value: yesNo(stocktake.locked, "Locked", "Not locked", "Lock status not sent") },
    ];
    const lines = sheet.lines.kind === "ok" ? sheet.lines.value : [];
    const areas = [...new Set(lines.map(line => line.area ?? "No area"))].map(area => {
      const own = lines.filter(line => (line.area ?? "No area") === area);
      const known = own.flatMap(line => line.lineValue === null ? [] : [line.lineValue]);
      return { area, lines: own.length, unvalued: own.length - known.length, value: known.length ? known.reduce((sum, value) => sum + value, 0) : null };
    }).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    const changes = sheet.changes.kind === "ok" ? sheet.changes.value : [];
    const counts = changeCounts(changes);
    const needle = search.trim().toLowerCase();
    const countLines = (
      <section aria-label="Count lines" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Count lines</h3>
        <StocktakeLinesTable rows={needle ? lines.filter(line => line.productName.toLowerCase().includes(needle)) : lines} search={search} onSearch={setSearch} />
      </section>
    );
    return (
      <RecordSheet open onClose={closeRecord} size="wide" title={stocktake.description ?? "Stocktake"} description={dayLabel(stocktake.date)} fields={fields}>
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
        {!stocktake.complete ? (
          <>
            <p className="text-sm text-muted-foreground">Only complete counts are compared, so this count&apos;s lines are listed as counted.</p>
            {sheet.lines.kind === "ok" ? countLines : null}
          </>
        ) : !previous ? (
          <>
            <p className="text-sm text-muted-foreground">No earlier complete count in the last 12 weeks to compare with.</p>
            {sheet.lines.kind === "ok" ? countLines : null}
          </>
        ) : (
          <section aria-label="Changes between counts" className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Changes vs {dayLabel(previous.date)}</h3>
            <div className="flex flex-wrap items-end gap-3">
              <SelectControl id="stocktake-compare" label="Compare with" size="sm" value={String(previous.stocktakeId)}
                options={options.map(option => ({ value: String(option.stocktakeId), label: `${dayLabel(option.date)} · ${option.description ?? "Stocktake"}` }))}
                onValueChange={value => setComparison(Number(value) === options[0]?.stocktakeId ? null : Number(value))} />
              <SelectControl id="stocktake-filter" label="Show" size="sm" value={filter}
                options={(Object.keys(FILTER_LABEL) as StocktakeChangeFilter[]).map(value => ({ value, label: `${FILTER_LABEL[value]} (${counts[value]})` }))}
                onValueChange={setFilter} />
            </div>
            {failed(sheet.changes, "the count to compare with") ?? (
              <>
                <p className="text-xs text-muted-foreground">Matched by stock item and unit, largest value changes first. A count in a different unit is listed, not compared.</p>
                <StocktakeChangesTable rows={filterChanges(changes, filter, search)} search={search} onSearch={setSearch} />
              </>
            )}
          </section>
        )}
      </RecordSheet>
    );
  }

  return <RecipeSheet sheet={sheet} />;
}
