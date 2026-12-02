package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.canonical.SourceProductSaleFactIngest;
import com.goldys.platform.canonical.SourceProductSaleFactInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.semantic.SourceProductRankingQuery;
import com.goldys.platform.semantic.SourceProductRankingQuery.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

/** Exercises the migrated view against real canonical facts and selected resolved product rows. */
@SpringBootTest
@Import(PostgresContainerConfiguration.class)
@Transactional
class SourceProductRankingBasisIntegrationTest {
  @Autowired SourceProductSaleFactIngest facts;
  @Autowired IngestionService ingestion;
  @Autowired ResolvedProductSalesRepository products;
  @Autowired SourceProductRankingQuery query;
  private static final LocalDate DAY = LocalDate.of(2025, 12, 31);

  void fact(String ref, String name, String quantity, String gross, String tax) {
    var raw =
        ingestion.ingestPush(
            "CTB",
            "ranking-basis-test",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            ref.getBytes(java.nio.charset.StandardCharsets.UTF_8),
            "UTF-8",
            "test");
    facts.record(
        new SourceProductSaleFactInput(
            "CTB",
            ref,
            DAY,
            ref,
            null,
            null,
            null,
            null,
            null,
            tax == null ? null : new BigDecimal(tax),
            null,
            null,
            raw,
            new BigDecimal(quantity),
            new BigDecimal(gross),
            name,
            1));
  }

  void selected(String name, String quantity, String gross) {
    products.saveAndFlush(
        new ResolvedProductSales(
            DAY,
            name,
            new BigDecimal(quantity),
            new BigDecimal(gross),
            "RULE",
            "CTB",
            false,
            Instant.now()));
  }

  Result ranking(String name) {
    return query.rank(new Selection(Source.CTB, DAY, DAY, name, Order.REVENUE, 0, 100));
  }

  @Test
  void invalidConstituentTaxCannotBeMaskedByAnOtherwiseValidAggregate() {
    fact("bad-1", "Masking alias", "1", "11", "-1");
    fact("bad-2", "Masking alias", "1", "11", "3");
    selected("masking alias", "2", "22");
    var result = ranking("masking alias");
    assertThat(result.basis()).isEqualTo(Basis.GROSS_REVENUE);
    assertThat(result.items().getFirst().revenue()).isEqualByComparingTo("22");
  }

  @Test
  void validConstituentsIncludingSignedReturnsSupportNetOnlyAfterSelectedControlsReconcile() {
    fact("good-1", "Validated alias", "2", "22", "2");
    fact("good-2", "Validated alias", "-1", "-11", "-1");
    selected("validated alias", "1", "11");
    assertThat(ranking("validated alias").basis()).isEqualTo(Basis.NET_REVENUE);
    assertThat(ranking("validated alias").items().getFirst().revenue()).isEqualByComparingTo("10");
    selected("validated alias", "1", "12");
    assertThat(ranking("validated alias").basis()).isEqualTo(Basis.GROSS_REVENUE);
  }

  @Test
  void anyUnknownConstituentTaxHoldsWholeSourceSelectionEvenWhenAnotherAliasSupportsNet() {
    fact("known", "Supported alias", "1", "11", "1");
    selected("supported alias", "1", "11");
    fact("unknown", "Unknown alias", "1", "11", null);
    selected("unknown alias", "1", "11");
    assertThat(ranking(null).basis()).isEqualTo(Basis.GROSS_REVENUE);
    assertThat(ranking("supported alias").basis()).isEqualTo(Basis.NET_REVENUE);
  }
}
