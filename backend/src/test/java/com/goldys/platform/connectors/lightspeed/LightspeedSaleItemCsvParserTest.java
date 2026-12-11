package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class LightspeedSaleItemCsvParserTest {

  @Test
  void all657RealHistoricalLinesRetainTenMinuteTiming() throws Exception {
    var items =
        new LightspeedSaleItemCsvParser()
            .parse(
                Files.readAllBytes(
                    Path.of(
                        "src/test/resources/fixtures/lightspeed/historical-repair/goldys-look-9501-2025-12-01-unformatted.csv")));
    assertThat(items).hasSize(657);
    assertThat(items).allSatisfy(item -> assertThat(item.saleClosedTenMinuteTime()).isNotNull());
    assertThat(items.getFirst().saleClosedTenMinuteTime())
        .isEqualTo(java.time.LocalTime.of(19, 10));
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(strings = {"17:30", "1730", "00:00", "0"})
  void readsSourceLocalTenMinuteBucket(String value) {
    String csv =
        "Sales Data Receipt Line ID,Sales Data Sale Closed Date,Sales Data Sale Closed Minute 10\nL1,2026-11-02,"
            + value
            + "\n";
    var item =
        new LightspeedSaleItemCsvParser().parse(csv.getBytes(StandardCharsets.UTF_8)).getFirst();
    assertThat(item.saleClosedTenMinuteTime())
        .isEqualTo(
            value.equals("0") || value.equals("00:00")
                ? java.time.LocalTime.MIDNIGHT
                : java.time.LocalTime.of(17, 30));
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"24:00", "2400", "17:35", "17:30:01", "nonsense"})
  void rejectsMalformedOrNonBucketTimes(String value) {
    String csv =
        "Sales Data Receipt Line ID,Sales Data Sale Closed Date,Sales Data Sale Closed Minute 10\nL1,2026-11-02,"
            + value
            + "\n";
    assertThatThrownBy(
            () -> new LightspeedSaleItemCsvParser().parse(csv.getBytes(StandardCharsets.UTF_8)))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH");
  }

  @Test
  void verifiedThirteenLinesRetainSourceAmountsAndSeparateSameNameComponents() throws Exception {
    var parser = new LightspeedSaleItemCsvParser();
    byte[] csv =
        Files.readAllBytes(
            Path.of("src/test/resources/fixtures/lightspeed/sale-items-verified-thirteen.csv"));
    parser.requireReceiptLineGrain(csv);
    var items = parser.parse(csv);
    assertThat(items).hasSize(13);
    assertThat(items.stream().map(LightspeedSaleItem::receiptLineId).distinct()).hasSize(13);
    assertThat(items).allSatisfy(v -> assertThat(v.saleNumber()).isNull());
    assertThat(
            items.stream()
                .map(LightspeedSaleItem::amount)
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add))
        .isEqualByComparingTo("406");
    assertThat(items).filteredOn(v -> v.itemName().equals("Peppercorn Sauce")).hasSize(2);
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "Saleline Payments Sale Number",
        "Payments Sale Number",
        "Payment Data Payment Type Code",
        "Product Salelines Product ID"
      })
  void unsafeJoinColumnsAreRejectedEvenWithOnlyOneUniqueLine(String field) {
    byte[] csv =
        ("Sales Data Receipt Line ID,Sales Data Sale Closed Date," + field + "\nL1,2025-07-25,X\n")
            .getBytes(StandardCharsets.UTF_8);
    assertThatThrownBy(() -> new LightspeedSaleItemCsvParser().requireReceiptLineGrain(csv))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_REPORT_GRAIN");
  }

  @Test
  void parsesRowsByHeaderName() throws Exception {
    byte[] csv =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/lightspeed/sale_items_sample.csv"));

    List<LightspeedSaleItem> items = new LightspeedSaleItemCsvParser().parse(csv);

    assertThat(items).hasSize(3);
    LightspeedSaleItem first = items.get(0);
    assertThat(first.receiptLineId()).isEqualTo("LI-1");
    assertThat(first.saleDate()).isEqualTo(LocalDate.parse("2026-09-19"));
    assertThat(first.itemName()).isEqualTo("Burger");
    assertThat(first.quantity()).isEqualByComparingTo("1");
    assertThat(first.amount()).isEqualByComparingTo("22.00");
    assertThat(first.soldPriceIncTax()).isEqualByComparingTo("22.00");
    assertThat(first.totalTax()).isEqualByComparingTo("2.00");
    assertThat(first.registerName()).isEqualTo("Goldy's Main Bar");

    LightspeedSaleItem third = items.get(2);
    assertThat(third.sku()).isNull();
    assertThat(third.costIncTax()).isNull();
    assertThat(third.saleType()).isEqualTo("Refund");
  }

  @Test
  void failsOnMissingRequiredColumn() {
    String csv = "Sales Data Receipt Line ID,Sales Data Sale Type\n" + "LI-1,Sale\n";

    assertThatThrownBy(
            () -> new LightspeedSaleItemCsvParser().parse(csv.getBytes(StandardCharsets.UTF_8)))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("Sales Data Sale Closed Date");
  }

  @Test
  void parsesFractionalQuantity() {
    String csv =
        "Sales Data Receipt Line ID,Sales Data Sale Closed Date,Sales Data Product Quantity\n"
            + "LI-1,2026-09-19,0.5\n";

    List<LightspeedSaleItem> items =
        new LightspeedSaleItemCsvParser().parse(csv.getBytes(StandardCharsets.UTF_8));

    assertThat(items.get(0).quantity()).isEqualByComparingTo("0.5");
  }

  @Test
  void retainsRealAdjustmentsAndTenderJoinEvidence() throws Exception {
    var items =
        new LightspeedSaleItemCsvParser()
            .parse(
                Files.readAllBytes(
                    Path.of("src/test/resources/fixtures/lightspeed/sale_costing_real.csv")));
    assertThat(items).hasSize(9);
    assertThat(items.stream().map(LightspeedSaleItem::receiptLineId).distinct()).hasSize(7);
    var steak =
        items.stream()
            .filter(i -> i.receiptLineId().equals("31036767650001"))
            .findFirst()
            .orElseThrow();
    assertThat(steak.itemName()).isEqualTo("$28 Steak Frites");
    assertThat(steak.adjustment().amountIncTax()).isZero();
    assertThat(steak.costIncTax()).isZero();
    var comp =
        items.stream()
            .filter(i -> i.receiptLineId().equals("31036049020002"))
            .findFirst()
            .orElseThrow();
    assertThat(comp.amount()).isZero();
    assertThat(comp.adjustment().grossIncTax()).isEqualByComparingTo("10");
    assertThat(comp.adjustment().amountIncTax()).isEqualByComparingTo("-10");
    assertThat(comp.adjustment().reason()).isEqualTo("Testing/Manager photos");
    var spritz =
        items.stream()
            .filter(i -> i.receiptLineId().equals("31036797080003"))
            .findFirst()
            .orElseThrow();
    assertThat(spritz.quantity()).isEqualByComparingTo("2");
    assertThat(spritz.soldPriceIncTax()).isEqualByComparingTo("36");
    assertThat(spritz.amount()).isEqualByComparingTo("36");
  }

  @Test
  @org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(
      named = "LIGHTSPEED_EVIDENCE_CSV",
      matches = ".+")
  void measuresRetainedReportCoverage() throws Exception {
    byte[] bytes = Files.readAllBytes(Path.of(System.getenv("LIGHTSPEED_EVIDENCE_CSV")));
    var rows =
        org.apache.commons.csv.CSVFormat.DEFAULT
            .builder()
            .setHeader()
            .setSkipHeaderRecord(true)
            .build()
            .parse(new java.io.StringReader(new String(bytes, StandardCharsets.UTF_8)))
            .getRecords();
    long distinct = rows.stream().map(r -> r.get("Sales Data Receipt Line ID")).distinct().count();
    var parsed = new LightspeedSaleItemCsvParser().parse(bytes);
    assertThat(parsed).hasSize(rows.size());
    assertThat(parsed.stream().map(LightspeedSaleItem::receiptLineId).distinct())
        .hasSize((int) distinct);
    assertThat(parsed).allSatisfy(i -> assertThat(i.adjustment()).isNotNull());
    System.out.println(
        "Real-report coverage: "
            + rows.size()
            + " rows -> "
            + distinct
            + " distinct receipt lines; zero failures");
  }

  @Test
  void liveReportMissingAMoneyOrQuantityColumnIsRejectedByName() {
    byte[] csv =
        "Sales Data Receipt Line ID,Sales Data Sale Closed Date,Sales Data Product Quantity,Sales Data Total Tax\nL1,2026-12-10,1,1\n"
            .getBytes(StandardCharsets.UTF_8);

    assertThatThrownBy(() -> new LightspeedSaleItemCsvParser().requireLiveReportColumns(csv))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
        .hasMessageContaining("Sales Data Total Inc Tax");
  }

  @Test
  void currentSafeReportHeaderObservesEveryReviewedColumn() {
    var header = new java.util.ArrayList<>(LightspeedSaleItemCsvParser.REQUIRED_LIVE_COLUMNS);
    header.addAll(LightspeedSaleItemCsvParser.REVIEWED_LIVE_COLUMNS);
    header.add("Products Product Number");
    byte[] csv = (String.join(",", header) + "\n").getBytes(StandardCharsets.UTF_8);

    assertThat(new LightspeedSaleItemCsvParser().requireLiveReportColumns(csv)).isEmpty();
  }

  @Test
  void absentReviewedColumnsAreNamedInsteadOfSilentlyNulled() {
    byte[] csv =
        "Sales Data Receipt Line ID,Sales Data Sale Closed Date,Sales Data Product Quantity,Sales Data Total Inc Tax,Sales Data Total Tax\nL1,2026-12-10,1,10,1\n"
            .getBytes(StandardCharsets.UTF_8);

    assertThat(new LightspeedSaleItemCsvParser().requireLiveReportColumns(csv))
        .contains("Products POS Category Name", "Register Closed Register Name")
        .doesNotContain("Saleline Payments Sale Number");
  }
}
