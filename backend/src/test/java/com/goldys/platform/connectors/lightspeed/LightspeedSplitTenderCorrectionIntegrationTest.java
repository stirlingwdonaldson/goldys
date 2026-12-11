package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.PaymentInput;
import com.goldys.platform.canonical.SaleItemInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.semantic.SaleAdjustment;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class LightspeedSplitTenderCorrectionIntegrationTest {
  private static final LocalDate DAY = LocalDate.of(2026, 10, 22);

  @Autowired LightspeedSplitTenderCorrection correction;
  @Autowired CanonicalSaleItemIngest saleItems;
  @Autowired CanonicalPaymentIngest payments;
  @Autowired IngestionService ingestion;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table canonical_payment");
  }

  @Test
  void multipliedSplitTenderLinesAreDividedOnceWithHistoryAndEvidence() {
    UUID joined =
        raw("Sales Data Receipt Line ID,Saleline Payments Sale Number,Payment Data Created Date");
    String sale = "SP-9 " + UUID.randomUUID();
    String line = line(sale, "25", "125", "25", "5", joined);
    payment(sale, "25", 5);
    String correct = "SP-10 " + UUID.randomUUID();
    line(correct, "1", "30", "30", "1", joined);
    payment(correct, "30", 1);
    String unverified = "SP-11 " + UUID.randomUUID();
    line(unverified, "4", "40", "40", "2", joined);
    payment(unverified, "20", 2);

    var preview = correction.preview();
    assertThat(preview.plan().sales()).isEqualTo(1);
    assertThat(preview.plan().lines()).isEqualTo(1);
    assertThat(preview.plan().amountBefore()).isEqualByComparingTo("125");
    assertThat(preview.plan().amountAfter()).isEqualByComparingTo("25");
    assertThatThrownBy(() -> correction.apply("0".repeat(64)))
        .hasMessageContaining("Preview changed");

    var result = correction.apply(preview.sha256());

    assertThat(result.correctedLines()).isEqualTo(1);
    assertThat(result.remaining()).isZero();
    assertThat(result.failure()).isNull();
    var current =
        jdbc.queryForMap(
            "select quantity_sold, amount, total_tax, sold_price_inc_tax, adjustment::text as adjustment, raw_record_id from canonical_sale_item where source_record_ref=? and superseded_at is null",
            line);
    assertThat((BigDecimal) current.get("quantity_sold")).isEqualByComparingTo("5");
    assertThat((BigDecimal) current.get("amount")).isEqualByComparingTo("25");
    assertThat((BigDecimal) current.get("total_tax")).isEqualByComparingTo("1");
    assertThat((BigDecimal) current.get("sold_price_inc_tax")).isEqualByComparingTo("25");
    assertThat((String) current.get("adjustment")).contains("\"grossIncTax\": 25");
    assertThat(current.get("raw_record_id")).isEqualTo(result.planRawId());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_item where source_record_ref=?",
                Long.class,
                line))
        .isEqualTo(2);
    assertThat(correction.preview().plan().lines()).isZero();
  }

  @Test
  void linesFromSafeReportsAreNeverDivided() {
    UUID safe = raw("Sales Data Receipt Line ID,Sales Data Sale Closed Date");
    String sale = "SP-12 " + UUID.randomUUID();
    line(sale, "4", "40", "20", "4", safe);
    payment(sale, "20", 2);

    assertThat(correction.preview().plan().lines()).isZero();
  }

  private String line(
      String sale, String quantity, String amount, String soldPrice, String tax, UUID raw) {
    String ref = "split-" + UUID.randomUUID();
    saleItems.record(
        new SaleItemInput(
            "LIGHTSPEED",
            ref,
            DAY,
            sale,
            "Raffle ticket",
            null,
            null,
            "RAFFLE TIX",
            new BigDecimal(quantity),
            new BigDecimal(amount),
            new BigDecimal(soldPrice),
            new BigDecimal(tax),
            null,
            null,
            null,
            null,
            null,
            null,
            raw,
            new SaleAdjustment(
                new BigDecimal(amount),
                new BigDecimal(amount),
                new BigDecimal(amount),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                "None",
                null,
                null,
                null),
            96181L));
    return ref;
  }

  private void payment(String sale, String amount, int count) {
    payments.record(
        new PaymentInput(
            "LIGHTSPEED",
            DAY,
            sale,
            "Lightspeed Payments",
            "Lightspeed Payments",
            "70000",
            null,
            null,
            new BigDecimal(amount),
            BigDecimal.ZERO,
            new BigDecimal(amount),
            BigDecimal.ZERO,
            count,
            0,
            "Reconciled",
            "Functions_POS",
            "Functions POS",
            null,
            null,
            "96181",
            null,
            raw("payments")));
  }

  private UUID raw(String header) {
    return ingestion.ingestPush(
        "LIGHTSPEED",
        "lightspeed-sale-items",
        FetchMethod.FILE_EXPORT,
        "text/csv",
        (header + "\n" + UUID.randomUUID()).getBytes(StandardCharsets.UTF_8),
        "UTF-8",
        "lightspeed-sale-items");
  }
}
