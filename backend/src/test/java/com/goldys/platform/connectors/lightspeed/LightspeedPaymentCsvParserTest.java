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

class LightspeedPaymentCsvParserTest {

  @Test
  void parsesRowsByHeaderName() throws Exception {
    byte[] csv =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));

    List<LightspeedPayment> payments = new LightspeedPaymentCsvParser().parse(csv);

    assertThat(payments).hasSize(3);
    LightspeedPayment first = payments.get(0);
    assertThat(first.createdDate()).isEqualTo(LocalDate.parse("2026-09-19"));
    assertThat(first.saleNumber()).isEqualTo("SP-100 0919000001");
    assertThat(first.paymentTypeName()).isEqualTo("Tyro");
    assertThat(first.amount()).isEqualByComparingTo("222");
    assertThat(first.tendered()).isEqualByComparingTo("222");
    assertThat(first.paymentCount()).isEqualTo(4);

    assertThat(payments.get(1).saleNumber()).isEqualTo("SP-100 0919000001");
    assertThat(payments.get(1).paymentTypeName()).isEqualTo("Cash");

    LightspeedPayment third = payments.get(2);
    assertThat(third.surcharge()).isEqualByComparingTo("0.10");
    assertThat(third.tip()).isEqualByComparingTo("1.00");
    assertThat(third.customerName()).isEqualTo("Example Customer");
  }

  @Test
  void rejectsNonblankPaymentWithoutSaleIdentity() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    String missingIdentity = report.replace("SP-101 0920000002", " ");

    assertThatThrownBy(
            () ->
                new LightspeedPaymentCsvParser()
                    .parse(missingIdentity.getBytes(StandardCharsets.UTF_8)))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessage("Payment report contains quarantined rows");
  }

  @Test
  void quarantinesMissingIdentityButPreservesValidFixtureRowsAndDate() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    var parsed =
        new LightspeedPaymentCsvParser()
            .parseReport(report.replace("SP-101 0920000002", "").getBytes(StandardCharsets.UTF_8));

    assertThat(parsed.payments()).hasSize(2);
    assertThat(parsed.rejectedRows())
        .containsExactly(
            new LightspeedPaymentCsvParser.RejectedRow(
                4, "MISSING_SALE_NUMBER", LocalDate.parse("2026-09-20")));
  }

  @Test
  void quarantinesInvalidDateWithUnknownCoverage() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    var parsed =
        new LightspeedPaymentCsvParser()
            .parseReport(
                report
                    .replace(",2026-09-19,,4,", ",invalid-date,,4,")
                    .getBytes(StandardCharsets.UTF_8));

    assertThat(parsed.payments()).hasSize(2);
    assertThat(parsed.rejectedRows())
        .containsExactly(
            new LightspeedPaymentCsvParser.RejectedRow(2, "INVALID_PAYMENT_DATE", null));
  }

  @Test
  void quarantinesMalformedAmountWithoutExposingSourceValue() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    var parsed =
        new LightspeedPaymentCsvParser()
            .parseReport(
                report
                    .replace(",222,55.5,", ",private-bad-value,55.5,")
                    .getBytes(StandardCharsets.UTF_8));

    assertThat(parsed.payments()).hasSize(2);
    assertThat(parsed.rejectedRows())
        .containsExactly(
            new LightspeedPaymentCsvParser.RejectedRow(
                2, "INVALID_PAYMENT_AMOUNT", LocalDate.parse("2026-09-19")));
    assertThat(parsed.rejectedRows().toString()).doesNotContain("private-bad-value");
  }

  @Test
  void holdsWholeReportWhenMalformedAmountSharesIdentityWithValidRow() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    String duplicate =
        report.lines().skip(1).findFirst().orElseThrow().replace(",222,55.5,", ",bad-amount,55.5,");

    assertThatThrownBy(
            () ->
                new LightspeedPaymentCsvParser()
                    .parseReport(
                        (report + "\n" + duplicate + "\n").getBytes(StandardCharsets.UTF_8)))
        .hasFieldOrPropertyWithValue("failureType", "UNSAFE_PAYMENT_GRAIN");
  }

  @Test
  void quarantinesShortRowsRatherThanTreatingMissingColumnsAsZero() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    var parsed =
        new LightspeedPaymentCsvParser()
            .parseReport((report + "\nExample Staff\n").getBytes(StandardCharsets.UTF_8));

    assertThat(parsed.payments()).hasSize(3);
    assertThat(parsed.rejectedRows())
        .containsExactly(new LightspeedPaymentCsvParser.RejectedRow(5, "ROW_WIDTH_MISMATCH", null));
  }

  @Test
  void quarantinesAmountsThatWouldOverflowOrRoundInCanonicalStorage() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    for (String invalid : List.of("10000000000", "0.00001", "1E+2147483647")) {
      var parsed =
          new LightspeedPaymentCsvParser()
              .parseReport(
                  report
                      .replace(",222,55.5,", "," + invalid + ",55.5,")
                      .getBytes(StandardCharsets.UTF_8));
      assertThat(parsed.payments()).hasSize(2);
      assertThat(parsed.rejectedRows())
          .containsExactly(
              new LightspeedPaymentCsvParser.RejectedRow(
                  2, "PAYMENT_AMOUNT_OUT_OF_RANGE", LocalDate.parse("2026-09-19")));
    }
  }

  @Test
  void ignoresBlankRowsWithoutDroppingPayments() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));

    assertThat(
            new LightspeedPaymentCsvParser()
                .parse((report + "\n , , \n").getBytes(StandardCharsets.UTF_8)))
        .hasSize(3);
  }

  @Test
  void failsOnMissingRequiredColumn() {
    String csv =
        "Staff Sale Closed Staff Name,Payment Data Created Date\n" + "Example Staff,2026-09-19\n";

    assertThatThrownBy(
            () -> new LightspeedPaymentCsvParser().parse(csv.getBytes(StandardCharsets.UTF_8)))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("Payments Sale Number");
  }

  @Test
  void rejectsAmbiguousDuplicateHeaders() throws Exception {
    String report =
        Files.readString(Path.of("src/test/resources/fixtures/lightspeed/payments_sample.csv"));
    String duplicateHeader = report.replace("Payment Data Tip,", "Payment Data Amount,");
    assertThatThrownBy(
            () ->
                new LightspeedPaymentCsvParser()
                    .parse(duplicateHeader.getBytes(StandardCharsets.UTF_8)))
        .hasMessage("Duplicate Lightspeed payments CSV header");
  }
}
