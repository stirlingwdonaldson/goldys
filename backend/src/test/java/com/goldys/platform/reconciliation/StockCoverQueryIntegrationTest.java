package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalInvoiceLineIngest;
import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.CanonicalStockCountIngest;
import com.goldys.platform.canonical.CanonicalStocktakeIngest;
import com.goldys.platform.canonical.InvoiceLineInput;
import com.goldys.platform.canonical.SaleItemInput;
import com.goldys.platform.canonical.StockCountInput;
import com.goldys.platform.canonical.StocktakeInput;
import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.RecipeCosting;
import com.goldys.platform.semantic.RecipeMetricsQuery;
import com.goldys.platform.semantic.StockCoverQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class StockCoverQueryIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalSaleItemIngest sales;
  @Autowired CanonicalStockCountIngest counts;
  @Autowired CanonicalStocktakeIngest stocktakes;
  @Autowired CanonicalInvoiceLineIngest invoiceLines;
  @Autowired StockCoverQuery query;
  @MockitoBean RecipeMetricsQuery recipes;
  static final LocalDate DAY = LocalDate.of(2026, 12, 7);

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table canonical_sale_item, canonical_sale_recipe_link, resolved_recipe_definition,"
            + " inventory_observation_receipt, canonical_stock_count, canonical_stocktake,"
            + " canonical_invoice_line cascade");
  }

  @Test
  void combinesPintPotAndJugIntoKegPacksThroughRecipes() {
    keg(28, "Carlton Draught Pint", 570);
    keg(99, "Carlton Draught Pot", 285);
    keg(100, "Carlton Draught Jug", 1140);
    when(recipes.costing())
        .thenReturn(
            List.of(
                recipe(28, "Pint - Carlton Draught"),
                recipe(99, "Pot - Carlton Draught"),
                recipe(100, "Jug - Carlton Draught")));
    sale("p1", DAY, "Pint - Carlton Draught", "100");
    sale("p2", DAY, "Pot - Carlton Draught", "40");
    sale("p3", DAY, "Jug - Carlton Draught", "10");
    sale("x1", DAY.plusDays(1), "Unlinked Toastie", "3");
    batch(253, "Aioli - Batch", "22", "litres", "1", "112763", "10", "litres", "20", "l");
    batch(681, "mash potato", "1", "each", "60", "POT", "10.2", "kilograms", "10", "kg");
    when(recipes.costing())
        .thenReturn(
            List.of(
                recipe(28, "Pint - Carlton Draught"),
                recipe(99, "Pot - Carlton Draught"),
                recipe(100, "Jug - Carlton Draught"),
                recipe(253, "Garlic Aioli"),
                recipe(681, "Mash")));
    sale("a1", DAY, "Garlic Aioli", "5");
    sale("m1", DAY, "Mash", "30");

    var usage = query.usage(DAY, DAY.plusDays(1));

    assertThat(usage.tradingDates()).containsExactly(DAY, DAY.plusDays(1));
    assertThat(usage.items())
        .extracting(StockCoverQuery.StockItemUsage::stockCode)
        .containsExactlyInAnyOrder("87882", "POT");
    var mash =
        usage.items().stream().filter(i -> i.stockCode().equals("POT")).findFirst().orElseThrow();
    assertThat(mash.packsByDate().get(DAY).doubleValue()).isCloseTo(0.51, within());
    var keg =
        usage.items().stream().filter(i -> i.stockCode().equals("87882")).findFirst().orElseThrow();
    assertThat(keg.stockCode()).isEqualTo("87882");
    assertThat(keg.volumeUnit()).isEqualTo("l");
    assertThat(keg.volumePerPack()).isEqualByComparingTo("50");
    assertThat(keg.packsByDate().get(DAY).doubleValue()).isCloseTo(1.645361, within());
    assertThat(keg.pouredPacksByDate().get(DAY).doubleValue()).isCloseTo(1.596, within());
    assertThat(keg.servesByDateAndItem().get(DAY))
        .containsOnlyKeys(
            "Pint - Carlton Draught", "Pot - Carlton Draught", "Jug - Carlton Draught");
    assertThat(usage.servesByDate().get(DAY.plusDays(1))).isEqualByComparingTo("3");
    assertThat(usage.convertedServesByDate()).doesNotContainKey(DAY.plusDays(1));
  }

  @Test
  void latestCompleteCountSkipsZeroValuedAndSparseStocktakes() {
    UUID raw = raw();
    for (int id = 1; id <= 3; id++) {
      LocalDate date = DAY.minusDays(7L * (3 - id));
      header(id, date, raw);
      for (int line = 1; line <= 10; line++) count(id, line, date, "C" + line, "2", "100", raw);
    }
    header(4, DAY.plusDays(1), ActualCogsQuery.STOCKTAKE_OUTLET, "0", raw);
    for (int line = 1; line <= 10; line++)
      count(4, line, DAY.plusDays(1), "C" + line, "0", "0", raw);
    header(5, DAY.plusDays(2), ActualCogsQuery.STOCKTAKE_OUTLET, "1800", raw);
    count(5, 1, DAY.plusDays(2), "C1", "9", "100", raw);
    count(5, 2, DAY.plusDays(2), "C2", "9", "100", raw);

    var snapshot = query.latestCompleteCount(DAY.plusDays(3)).orElseThrow();

    assertThat(snapshot.stocktakeId()).isEqualTo(3);
    assertThat(snapshot.date()).isEqualTo(DAY);
    assertThat(snapshot.lines().get("C1").getFirst().quantity()).isEqualByComparingTo("2");
    assertThat(query.latestCompleteCount(DAY.minusDays(30))).isEmpty();
    assertThat(query.earliestCompleteCount(DAY.minusDays(30), DAY).orElseThrow().stocktakeId())
        .isEqualTo(1);
    assertThat(query.earliestCompleteCount(DAY.minusDays(6), DAY.plusDays(3)))
        .map(StockCoverQuery.CountSnapshot::stocktakeId)
        .contains(3);
  }

  @Test
  void aCountThatLeavesOutTheKegsIsNotReadAsZeroKegs() {
    UUID raw = raw();
    header(1, DAY.minusDays(7), raw);
    header(2, DAY, ActualCogsQuery.STOCKTAKE_OUTLET, "1600", raw);
    for (int line = 1; line <= 10; line++) {
      count(1, line, DAY.minusDays(7), "C" + line, "2", "100", raw);
      count(2, line, DAY, "C" + line, line <= 2 ? "0" : "2", "100", raw);
    }

    var snapshot = query.latestCompleteCount(DAY).orElseThrow();

    assertThat(snapshot.stocktakeId()).isEqualTo(1);
    assertThat(snapshot.lines().get("C1").getFirst().quantity()).isEqualByComparingTo("2");
  }

  @Test
  void aFullCountFromAnotherOutletIsNotUsedForStockCover() {
    UUID raw = raw();
    header(1, DAY.minusDays(7), "", "3000", raw);
    header(2, DAY, raw);
    header(3, DAY.plusDays(1), "Goldy's - CTB", "3000", raw);
    for (int line = 1; line <= 10; line++) {
      count(1, line, DAY.minusDays(7), "C" + line, "3", "100", raw);
      count(2, line, DAY, "C" + line, "2", "100", raw);
      count(3, line, DAY.plusDays(1), "C" + line, "3", "100", raw);
    }

    assertThat(query.latestCompleteCount(DAY.plusDays(3)).orElseThrow().stocktakeId()).isEqualTo(2);
    assertThat(
            query
                .earliestCompleteCount(DAY.minusDays(30), DAY.plusDays(3))
                .orElseThrow()
                .stocktakeId())
        .isEqualTo(2);
  }

  @Test
  void receiptsReturnCurrentInvoiceLinesWithStockCodes() {
    UUID raw = raw();
    invoice("a", DAY, "87882", "22", "351.70", raw);
    invoice("b", DAY.plusDays(1), null, "5", "2.00", raw);

    var receipts = query.receipts(DAY, DAY.plusDays(1));

    assertThat(receipts).hasSize(1);
    assertThat(receipts.getFirst().stockCode()).isEqualTo("87882");
    assertThat(receipts.getFirst().quantity()).isEqualByComparingTo("22");
  }

  private static org.assertj.core.data.Offset<Double> within() {
    return org.assertj.core.data.Offset.offset(1e-5);
  }

  private void keg(int recipeId, String name, int ml) {
    jdbc.update(
        "insert into resolved_recipe_definition(recipe_id, definition) values (?, ?::jsonb)",
        recipeId,
        """
        {"header": {"name": "%s", "recipeId": %d},
         "stocks": [{"lineId": 1, "stockCode": "87882", "description": "Carlton Draught Keg",
                     "supplierName": "CUB", "quantity": %d, "unit": "ml",
                     "stockPackSize": 50, "stockUnit": "l", "costPerPack": 351.7,
                     "usablePercent": 97, "brokenLink": false}],
         "usages": []}
        """
            .formatted(name, recipeId, ml));
  }

  private void batch(
      int recipeId,
      String name,
      String portionSize,
      String portionUnit,
      String portionCount,
      String code,
      String quantity,
      String unit,
      String packSize,
      String packUnit) {
    jdbc.update(
        "insert into resolved_recipe_definition(recipe_id, definition) values (?, ?::jsonb)",
        recipeId,
        """
        {"header": {"name": "%s", "recipeId": %d, "portionSize": %s, "unit": "%s",
                    "portionCount": %s},
         "stocks": [{"lineId": 1, "stockCode": "%s", "description": "%s stock",
                     "quantity": %s, "unit": "%s", "stockPackSize": %s, "stockUnit": "%s",
                     "brokenLink": false}],
         "usages": []}
        """
            .formatted(
                name,
                recipeId,
                portionSize,
                portionUnit,
                portionCount,
                code,
                name,
                quantity,
                unit,
                packSize,
                packUnit));
  }

  private static RecipeCosting recipe(int id, String name) {
    return new RecipeCosting(
        id,
        name,
        null,
        "1",
        BigDecimal.ONE,
        null,
        null,
        null,
        null,
        null,
        "UNKNOWN",
        "NONE",
        null,
        null,
        null,
        Instant.parse("2026-12-01T00:00:00Z"),
        "CTB complete refresh",
        "COMPLETE",
        false,
        null);
  }

  private void sale(String id, LocalDate date, String name, String quantity) {
    sales.record(
        new SaleItemInput(
            "LIGHTSPEED",
            id,
            date,
            "SP-" + id,
            name,
            null,
            null,
            null,
            new BigDecimal(quantity),
            BigDecimal.TEN,
            BigDecimal.TEN,
            BigDecimal.ONE,
            BigDecimal.ZERO,
            null,
            null,
            null,
            null,
            null,
            raw(),
            null));
  }

  private void header(int id, LocalDate date, UUID raw) {
    header(id, date, ActualCogsQuery.STOCKTAKE_OUTLET, "2000", raw);
  }

  private void header(int id, LocalDate date, String outlet, String total, UUID raw) {
    stocktakes.record(
        new StocktakeInput(
            "CTB",
            id,
            date,
            "Week",
            outlet,
            total == null ? null : new BigDecimal(total),
            false,
            false,
            raw));
  }

  private void count(
      int stocktake, int line, LocalDate date, String code, String qty, String cost, UUID raw) {
    BigDecimal quantity = new BigDecimal(qty);
    BigDecimal unitCost = new BigDecimal(cost);
    counts.record(
        new StockCountInput(
            "CTB",
            stocktake,
            line,
            date,
            "item " + line,
            quantity,
            line,
            code,
            "litres",
            unitCost,
            quantity.multiply(unitCost),
            null,
            "Bar",
            null,
            raw));
  }

  private void invoice(String ref, LocalDate date, String code, String qty, String cost, UUID raw) {
    BigDecimal quantity = new BigDecimal(qty);
    BigDecimal unitCost = new BigDecimal(cost);
    invoiceLines.record(
        new InvoiceLineInput(
            "CTB",
            ref,
            "INV-" + ref,
            null,
            date,
            "item " + ref,
            code,
            quantity,
            unitCost,
            quantity.multiply(unitCost),
            null,
            "KEG",
            BigDecimal.ONE,
            BigDecimal.ONE,
            null,
            raw,
            "CSV"));
  }

  private UUID raw() {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?, ?,1,'test',now())",
        raw,
        run,
        new byte[] {1},
        "0".repeat(64));
    return raw;
  }
}
