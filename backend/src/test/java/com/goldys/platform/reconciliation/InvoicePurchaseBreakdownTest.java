package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.canonical.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.Test;

class InvoicePurchaseBreakdownTest {
  final LocalDate date = LocalDate.of(2026, 10, 1);
  final UUID supplier = UUID.randomUUID(), a = UUID.randomUUID(), b = UUID.randomUUID();

  InvoiceMetadataView header(UUID id, UUID supplierId, String label, String gross) {
    return new InvoiceMetadataView(
        label,
        "SHARED",
        date,
        null,
        new BigDecimal(gross),
        null,
        null,
        null,
        null,
        null,
        id,
        supplierId);
  }

  EnrichedInvoiceLine line(UUID parent, String total, String wet) {
    return new EnrichedInvoiceLine(
        "SHARED",
        date,
        "item",
        "sku",
        BigDecimal.ONE,
        BigDecimal.ONE,
        total == null ? null : new BigDecimal(total),
        "EACH",
        null,
        null,
        wet == null ? null : new BigDecimal(wet),
        null,
        null,
        null,
        null,
        parent);
  }

  @Test
  void unverifiedCoverageDoesNotAssertMissingPurchasesButMissingParentsStillDo() {
    var known =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "110")), List.of(line(a, "100", null)), date, date)
            .getFirst();
    assertThat(known.lineTotal()).isEqualByComparingTo("100");
    assertThat(known.notices()).noneMatch(n -> n.startsWith("Incomplete:"));
    assertThat(known.notices()).anyMatch(n -> n.contains("external source coverage is unverified"));
    var missing =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "110")), List.of(), date, date)
            .getFirst();
    assertThat(missing.lineTotal()).isNull();
    assertThat(missing.notices()).anyMatch(n -> n.startsWith("Incomplete: 1 invoices"));
    var unknown =
        InvoicePurchaseBreakdown.summarize(List.of(), List.of(line(null, "100", null)), date, date)
            .getFirst();
    assertThat(unknown.notices())
        .contains(
            "Incomplete: supplier relationship unresolved; no number-only attribution applied");
  }

  @Test
  void missingLineAmountRemainsIncompleteAlongsideKnownPurchases() {
    var result =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "110")),
                List.of(line(a, "100", null), line(a, null, null)),
                date,
                date)
            .getFirst();
    assertThat(result.lineTotal()).isEqualByComparingTo("100");
    assertThat(result.notices()).contains("Incomplete: 1 purchase lines have no recorded amount");
  }

  @Test
  void boundsDetailsWithoutTruncatingTotalsOrApplicability() {
    var lines = new ArrayList<EnrichedInvoiceLine>();
    for (int i = 0; i < 50; i++) lines.add(withCategory(line(a, "1", null), "BEER"));
    lines.add(withCategory(line(a, "5", "2"), "WINE"));
    var result =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "55")), lines, date, date)
            .getFirst();
    assertThat(result.wetLines()).hasSize(50);
    assertThat(result.wetLineCount()).isEqualTo(51);
    assertThat(result.wetApplicability()).isEqualTo("APPLICABLE");
    assertThat(result.lineTotal()).isEqualByComparingTo("55");
    assertThat(result.wetAmount()).isEqualByComparingTo("2");
  }

  @Test
  void applicabilityNeverComesFromNamesAndRecordedAmountsArePreserved() {
    var unknown = line(a, "100", null);
    assertThat(InvoicePurchaseBreakdown.wetApplicability(unknown)).isEqualTo("UNKNOWN");
    assertThat(InvoicePurchaseBreakdown.wetApplicability(withCategory(unknown, "WINE")))
        .isEqualTo("APPLICABLE");
    assertThat(InvoicePurchaseBreakdown.wetApplicability(withCategory(unknown, "BEER")))
        .isEqualTo("NOT_APPLICABLE");
    assertThat(InvoicePurchaseBreakdown.wetApplicability(withCategory(unknown, "CIDER")))
        .isEqualTo("UNKNOWN");
    assertThat(
            InvoicePurchaseBreakdown.wetApplicability(withCategory(line(a, "100", "-2"), "BEER")))
        .isEqualTo("APPLICABLE");
    var result =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "Mixed", "110")),
                List.of(withCategory(unknown, "BEER"), withCategory(unknown, "WINE"), unknown),
                date,
                date)
            .getFirst();
    assertThat(result.wetLines())
        .extracting(x -> x.applicability())
        .containsExactly("NOT_APPLICABLE", "APPLICABLE", "UNKNOWN");
    assertThat(result.wetAmount()).isNull();
    assertThat(result.notices()).anyMatch(n -> n.contains("WET incomplete"));
  }

  private EnrichedInvoiceLine withCategory(EnrichedInvoiceLine l, String category) {
    return new EnrichedInvoiceLine(
        l.invoiceNumber(),
        l.invoiceDate(),
        l.productNameKey(),
        l.stockCode(),
        l.quantity(),
        l.unitCost(),
        l.lineTotal(),
        l.uom(),
        l.unitQuantity(),
        l.packSize(),
        l.wetAmount(),
        l.lineTotalIncTax(),
        l.lineGstAmount(),
        l.lineTaxRate(),
        l.incGst(),
        l.invoiceId(),
        category);
  }

  @Test
  void mixedHeaderAvailabilityDoesNotChangePurchaseTaxBasis() {
    var result =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "110"), header(b, supplier, "A", "220")),
                List.of(line(a, "100", null)),
                date,
                date)
            .getFirst();
    assertThat(result.lineTotal()).isEqualByComparingTo("100");
    assertThat(result.invoiceCount()).isEqualTo(2);
    assertThat(result.invoicesWithoutLines()).isEqualTo(1);
    assertThat(result.wetAmount()).isNull();
    assertThat(result.notices()).anyMatch(n -> n.contains("1 invoices have no lines"));
  }

  @Test
  void sameNamedSuppliersRemainSeparateAndSignedLinesCountOnce() {
    var result =
        InvoicePurchaseBreakdown.summarize(
            List.of(
                header(a, supplier, "Same", "110"), header(b, UUID.randomUUID(), "Same", "220")),
            List.of(line(a, "100", "0"), line(a, "-10", null), line(b, "200", "2")),
            date,
            date);
    assertThat(result).hasSize(2);
    assertThat(result.stream().map(x -> x.lineTotal()).reduce(BigDecimal.ZERO, BigDecimal::add))
        .isEqualByComparingTo("290");
    assertThat(result)
        .anySatisfy(
            x -> {
              assertThat(x.lineTotal()).isEqualByComparingTo("90");
              assertThat(x.wetAmount()).isEqualByComparingTo("0");
              assertThat(x.notices()).anyMatch(n -> n.contains("applicability is unverified"));
            });
  }

  @Test
  void orphanLinesStayUnresolvedDespiteMatchingDisplayNumber() {
    var result =
        InvoicePurchaseBreakdown.summarize(
            List.of(header(a, supplier, "A", "110")), List.of(line(null, "12", null)), date, date);
    assertThat(result).hasSize(2);
    assertThat(result)
        .anySatisfy(
            x -> {
              assertThat(x.supplierId()).isNull();
              assertThat(x.supplier()).isEqualTo("Unknown");
              assertThat(x.lineTotal()).isEqualByComparingTo("12");
            });
  }

  @Test
  void headerOnlyAndKnownZeroRemainDifferentStates() {
    var result =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "110")), List.of(), date, date)
            .getFirst();
    assertThat(result.lineTotal()).isNull();
    var zero =
        InvoicePurchaseBreakdown.summarize(
                List.of(header(a, supplier, "A", "0")), List.of(line(a, "0", "0")), date, date)
            .getFirst();
    assertThat(zero.lineTotal()).isEqualByComparingTo("0");
    assertThat(zero.wetAmount()).isEqualByComparingTo("0");
  }
}
