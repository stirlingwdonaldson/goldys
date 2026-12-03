package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class CtbRevenueCaptureIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired CtbRevenueCapturePublisher publisher;
  @Autowired com.goldys.platform.connectors.ctb.CtbRevenueCaptureRecovery recoveryEvidence;
  @Autowired com.goldys.platform.connectors.ctb.CtbRevenueParser parser;
  @Autowired com.goldys.platform.reconciliation.DailySalesProjector projector;
  @MockitoSpyBean CanonicalDailySalesService daily;
  private static final LocalDate DAY = LocalDate.of(2026, 8, 25);

  @BeforeEach
  void clean() {
    reset(daily);
    jdbc.execute("truncate ctb_revenue_capture, canonical_daily_sales cascade");
  }

  @Test
  void pageLineageRetryAndEqualValueRecaptureAreComplete() {
    var capture = capture(1, 201);
    publisher.publish(capture);
    publisher.publish(capture);
    publisher.publish(capture(3, 201));
    assertThat(count("ctb_revenue_capture_row")).isEqualTo(402);
    assertThat(count("ctb_revenue_capture_page")).isEqualTo(4);
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
    assertThat(count("ctb_revenue_publication")).isEqualTo(4);
    assertThat(
            jdbc.queryForObject(
                "select sum(total_sales) from canonical_daily_sales where superseded_at is null",
                BigDecimal.class))
        .isEqualByComparingTo("2010");
  }

  @Test
  void secondDateFailureRollsBackAllDatesAndSameReceiptCanRetry() {
    var capture = capture(1, 2);
    doAnswer(
            call -> {
              DailySalesInput input = call.getArgument(0);
              if (input.tradingDate().equals(DAY.plusDays(1)))
                throw new IllegalStateException("injected failure");
              return call.callRealMethod();
            })
        .when(daily)
        .record(any());
    assertThatThrownBy(() -> publisher.publish(capture)).isInstanceOf(IllegalStateException.class);
    assertThat(count("canonical_daily_sales")).isZero();
    assertThat(count("ctb_revenue_publication")).isZero();
    assertThat(jdbc.queryForObject("select status from ctb_revenue_capture", String.class))
        .isEqualTo("HELD");
    reset(daily);
    UUID id = jdbc.queryForObject("select id from ctb_revenue_capture", UUID.class);
    var retained = publisher.preview(id);
    assertThat(retained.retryable()).isTrue();
    assertThatThrownBy(() -> publisher.recover(id, "0".repeat(64), UUID.randomUUID(), capture))
        .isInstanceOf(IllegalArgumentException.class);
    UUID actor = UUID.randomUUID();
    var recovered =
        publisher.recover(id, retained.manifestSha256(), actor, recoveryEvidence.load(id));
    assertThat(recovered.status()).isEqualTo("PUBLISHED");
    assertThat(recovered.retryable()).isFalse();
    assertThat(recovered.rawIds()).isEqualTo(retained.rawIds());
    assertThat(
            jdbc.queryForObject(
                "select actor_id from ctb_revenue_recovery_attempt where capture_id=?",
                UUID.class,
                id))
        .isEqualTo(actor);
    assertThat(
            jdbc.queryForObject(
                "select outcome from ctb_revenue_recovery_attempt where capture_id=?",
                String.class,
                id))
        .isEqualTo("PUBLISHED");
    assertThat(
            publisher
                .recover(id, retained.manifestSha256(), actor, recoveryEvidence.load(id))
                .status())
        .isEqualTo("PUBLISHED");
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
    assertThat(count("ctb_revenue_capture")).isEqualTo(1);
  }

  @Test
  void interruptionAfterDurableRecoveryRequestLeavesAuditableRetry() {
    var capture = capture(1, 2);
    doThrow(new IllegalStateException("publication failed")).when(daily).record(any());
    assertThatThrownBy(() -> publisher.publish(capture)).isInstanceOf(IllegalStateException.class);
    reset(daily);
    UUID id = jdbc.queryForObject("select id from ctb_revenue_capture", UUID.class);
    var retained = publisher.preview(id);
    doThrow(new AssertionError("simulated interruption after durable request"))
        .when(daily)
        .record(any());
    assertThatThrownBy(
            () ->
                publisher.recover(
                    id, retained.manifestSha256(), UUID.randomUUID(), recoveryEvidence.load(id)))
        .isInstanceOf(AssertionError.class);
    assertThat(
            jdbc.queryForObject(
                "select outcome from ctb_revenue_recovery_attempt where capture_id=?",
                String.class,
                id))
        .isEqualTo("REQUESTED");
    assertThat(count("canonical_daily_sales")).isZero();
    reset(daily);
    assertThat(
            publisher
                .recover(
                    id, retained.manifestSha256(), UUID.randomUUID(), recoveryEvidence.load(id))
                .status())
        .isEqualTo("PUBLISHED");
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
  }

  @Test
  void retainedRecoveryPreservesMoreThanFourDecimalPlaces() {
    var capture = capture(1, 2, 4);
    doThrow(new IllegalStateException("publication failed")).when(daily).record(any());
    assertThatThrownBy(() -> publisher.publish(capture)).isInstanceOf(IllegalStateException.class);
    reset(daily);
    UUID id = jdbc.queryForObject("select id from ctb_revenue_capture", UUID.class);
    var preview = publisher.preview(id);
    assertThat(
            publisher
                .recover(id, preview.manifestSha256(), UUID.randomUUID(), recoveryEvidence.load(id))
                .status())
        .isEqualTo("PUBLISHED");
    assertThat(
            jdbc.queryForList(
                "select total_sales from canonical_daily_sales order by trading_date",
                BigDecimal.class))
        .allSatisfy(value -> assertThat(value).isEqualByComparingTo("10.1235"));
    assertThat(
            jdbc.queryForList(
                "select total_sales from ctb_revenue_capture_row where capture_id=? order by row_ordinal",
                BigDecimal.class,
                id))
        .allSatisfy(value -> assertThat(value).isEqualByComparingTo("10.123456"));
    assertThat(
            publisher
                .recover(id, preview.manifestSha256(), UUID.randomUUID(), recoveryEvidence.load(id))
                .status())
        .isEqualTo("PUBLISHED");
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.CsvSource({
    "5,2,4 MB",
    "6,1601,32 MB",
    "8,2,byte length mismatch"
  })
  void recoveryRejectsOversizedMetadataBeforePayloadLoad(int variant, int rows, String bound) {
    var capture = capture(1, rows, variant);
    doThrow(new IllegalStateException("publication failed")).when(daily).record(any());
    assertThatThrownBy(() -> publisher.publish(capture)).isInstanceOf(IllegalStateException.class);
    UUID id = jdbc.queryForObject("select id from ctb_revenue_capture", UUID.class);
    assertThatThrownBy(() -> recoveryEvidence.load(id))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining(bound);
    assertThat(count("canonical_daily_sales")).isZero();
  }

  @Test
  void recoveryRejectsNonContiguousRetainedPageOrdinals() {
    var capture = capture(1, 201);
    publisher.publish(capture);
    UUID id = jdbc.queryForObject("select id from ctb_revenue_capture", UUID.class);
    jdbc.update("delete from ctb_revenue_capture_row where capture_id=? and page_ordinal=1", id);
    jdbc.update(
        "update ctb_revenue_capture_page set page_ordinal=2 where capture_id=? and page_ordinal=1",
        id);
    assertThatThrownBy(() -> recoveryEvidence.load(id))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("not contiguous");
  }

  @Test
  void changedDurableRowsCannotPublishUnderOriginalManifest() {
    var capture = capture(1, 2);
    doThrow(new IllegalStateException("publication failed")).when(daily).record(any());
    assertThatThrownBy(() -> publisher.publish(capture)).isInstanceOf(IllegalStateException.class);
    reset(daily);
    UUID id = jdbc.queryForObject("select id from ctb_revenue_capture", UUID.class);
    var retained = publisher.preview(id);
    jdbc.update("update ctb_revenue_capture_row set total_sales=1234 where capture_id=?", id);
    assertThatThrownBy(
            () ->
                publisher.recover(
                    id, retained.manifestSha256(), UUID.randomUUID(), recoveryEvidence.load(id)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("Retained rows differ");
    assertThat(count("canonical_daily_sales")).isZero();
    assertThat(
            jdbc.queryForObject(
                "select outcome from ctb_revenue_recovery_attempt where capture_id=?",
                String.class,
                id))
        .isEqualTo("FAILED");
  }

  @Test
  void staleAndOverlappingDeliveriesAreHeldAndManifestCannotChange() {
    var older = capture(1, 2);
    var newer = capture(3, 2);
    publisher.publish(newer);
    assertThatThrownBy(() -> publisher.publish(older)).hasMessageContaining("capture");
    var altered =
        new CtbRevenueCapture(
            List.of(new CtbRevenueCapture.Page(newer.pages().getFirst().rawId(), List.of())), null);
    assertThatThrownBy(() -> publisher.publish(altered)).hasMessageContaining("manifest differs");
    var overlap = capture(3, 2);
    assertThatThrownBy(() -> publisher.publish(overlap)).hasMessageContaining("capture");
    for (var heldCapture : List.of(older, overlap)) {
      UUID heldId =
          jdbc.queryForObject(
              "select id from ctb_revenue_capture where first_raw_id=?",
              UUID.class,
              heldCapture.pages().getFirst().rawId());
      var held = publisher.preview(heldId);
      assertThat(held.retryable()).isFalse();
      assertThatThrownBy(
              () ->
                  publisher.recover(
                      heldId,
                      held.manifestSha256(),
                      UUID.randomUUID(),
                      recoveryEvidence.load(heldId)))
          .isInstanceOf(IllegalArgumentException.class);
    }
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
  }

  @Test
  void emptyCaptureDoesNotWithdrawOrManufactureZero() {
    publisher.publish(capture(1, 2));
    assertThatThrownBy(() -> publisher.publish(capture(3, 0))).hasMessageContaining("capture");
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
    assertThat(count("ctb_revenue_publication")).isEqualTo(2);
  }

  @Test
  void newerLegacyRawCannotBeRegressed() {
    var older = capture(1, 2);
    var newer = capture(3, 2);
    daily.record(
        new DailySalesInput(
            "CTB",
            DAY,
            BigDecimal.ONE,
            BigDecimal.ZERO,
            BigDecimal.ONE,
            newer.pages().getFirst().rawId()));
    assertThatThrownBy(() -> publisher.publish(older)).hasMessageContaining("capture");
    assertThat(count("canonical_daily_sales")).isEqualTo(1);
  }

  @Test
  void concurrentCapturesPreserveOneCurrentIdentityAndRebuild() throws Exception {
    var older = capture(1, 201);
    var newer = capture(3, 201);
    try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var tasks =
          List.of(older, newer).stream()
              .map(
                  c ->
                      executor.submit(
                          () -> {
                            try {
                              publisher.publish(c);
                            } catch (
                                com.goldys.platform.ingestion.port.ConnectorFetchException held) {
                              assertThat(held.failureType()).isEqualTo("CTB_REVENUE_CAPTURE_HELD");
                            }
                          }))
              .toList();
      for (var task : tasks) task.get(30, java.util.concurrent.TimeUnit.SECONDS);
    }
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_daily_sales where superseded_at is null",
                Integer.class))
        .isEqualTo(2);
    projector.recompute(DAY, DAY.plusDays(1));
    var before =
        jdbc.queryForList(
            "select trading_date,total_sales from resolved_daily_sales order by trading_date");
    projector.recomputeAll();
    assertThat(
            jdbc.queryForList(
                "select trading_date,total_sales from resolved_daily_sales order by trading_date"))
        .isEqualTo(before);
  }

  @Test
  void partialMemberLossHoldsWholeCaptureAndPreservesPriorTotals() {
    publisher.publish(capture(1, 3));
    assertThatThrownBy(() -> publisher.publish(capture(3, 2))).hasMessageContaining("capture");
    assertThat(
            jdbc.queryForObject(
                "select total_sales from canonical_daily_sales where trading_date=? and superseded_at is null",
                BigDecimal.class,
                DAY))
        .isEqualByComparingTo("20");
    assertThat(count("ctb_revenue_publication")).isEqualTo(2);
  }

  @Test
  void movedIdentityCannotImplicitlyWithdrawItsPriorDate() {
    publisher.publish(capture(1, 2));
    assertThatThrownBy(() -> publisher.publish(capture(3, 2, 2))).hasMessageContaining("capture");
    assertThat(count("canonical_daily_sales")).isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_daily_sales where trading_date=?",
                Integer.class,
                DAY.plusDays(4)))
        .isZero();
  }

  @Test
  void distinctCorrectionAndRetainedHistoricalReplayCannotRegressCurrentFacts() {
    var a = capture(1, 2);
    var b = capture(3, 2, 3);
    publisher.publish(a);
    publisher.publish(b);
    publisher.publish(a);
    assertThat(
            jdbc.queryForObject(
                "select sum(total_sales) from canonical_daily_sales where superseded_at is null",
                BigDecimal.class))
        .isEqualByComparingTo("40");
    assertThat(count("canonical_daily_sales")).isEqualTo(4);
  }

  @Test
  void legacyAdoptionAllowsOnlyEqualFactsAndNewDates() {
    var prior = capture(1, 2);
    daily.record(
        new DailySalesInput(
            "CTB",
            DAY,
            new BigDecimal("10"),
            BigDecimal.ONE,
            new BigDecimal("9"),
            prior.pages().getFirst().rawId()));
    assertThatThrownBy(() -> publisher.publish(capture(3, 2, 3))).hasMessageContaining("capture");
    publisher.publish(capture(5, 2));
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_daily_sales where superseded_at is null",
                Integer.class))
        .isEqualTo(2);
    assertThat(count("ctb_revenue_publication")).isEqualTo(2);
  }

  private int count(String table) {
    return jdbc.queryForObject("select count(*) from " + table, Integer.class);
  }

  private static String sha256(byte[] bytes) {
    try {
      return java.util.HexFormat.of()
          .formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (java.security.NoSuchAlgorithmException failure) {
      throw new AssertionError(failure);
    }
  }

  private CtbRevenueCapture capture(int hour, int rows) {
    return capture(hour, rows, 0);
  }

  private CtbRevenueCapture capture(int hour, int rows, int variant) {
    UUID run = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','ctb-revenue','SUCCESS',?,1,1)",
        run,
        OffsetDateTime.parse("2026-08-26T00:00:00Z").plusHours(hour).minusSeconds(1));
    var pages = new ArrayList<CtbRevenueCapture.Page>();
    for (int start = 0; start < Math.max(1, rows); start += 200) {
      UUID raw = UUID.randomUUID();
      byte[] bytes;
      try (var input = getClass().getResourceAsStream("/fixtures/ctb/revenues_sample.json")) {
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        var original = mapper.readTree(input);
        var data = mapper.createArrayNode();
        for (int i = start; i < Math.min(start + 200, rows); i++) {
          var row = original.path("data").get(0).deepCopy();
          var node = (com.fasterxml.jackson.databind.node.ObjectNode) row;
          node.put("revenueId", i + 1);
          long epoch =
              DAY.plusDays(variant == 2 && i == 1 ? 4 : i % 2)
                  .atStartOfDay(java.time.ZoneId.of("Australia/Melbourne"))
                  .toEpochSecond();
          node.put("revenueDate", 621355968000000000L + epoch * 10000000L);
          node.put("totalSales", variant == 3 ? 20 : 10);
          if (variant == 4) node.put("totalSales", new BigDecimal("10.123456"));
          node.put("GSTTotal", variant == 3 ? 2 : 1);
          node.put("kitchenRevenueTotal", variant == 3 ? 18 : 9);
          data.add(row);
        }
        ((com.fasterxml.jackson.databind.node.ObjectNode) original).set("data", data);
        ((com.fasterxml.jackson.databind.node.ObjectNode) original).put("totalCount", rows);
        bytes = mapper.writeValueAsBytes(original);
        if (variant == 6) {
          int originalLength = bytes.length;
          bytes = java.util.Arrays.copyOf(bytes, 4_000_000);
          java.util.Arrays.fill(bytes, originalLength, bytes.length, (byte) ' ');
        }
      } catch (java.io.IOException failure) {
        throw new AssertionError(failure);
      }
      jdbc.update(
          "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?,?,?,'ctb-revenue',?)",
          raw,
          run,
          bytes,
          sha256(bytes),
          variant == 5 ? 4_000_001 : variant == 6 ? 4_000_000 : variant == 8 ? 1 : bytes.length,
          OffsetDateTime.parse("2026-08-26T00:00:00Z").plusHours(hour).plusSeconds(start));
      var values =
          parser.parse(bytes).stream()
              .map(
                  r ->
                      new CtbRevenueCapture.Row(
                          r.revenueId(),
                          r.revenueDate(),
                          r.totalSales(),
                          r.gstTotal(),
                          r.kitchenRevenueTotal()))
              .toList();
      pages.add(new CtbRevenueCapture.Page(raw, values));
    }
    return new CtbRevenueCapture(pages, null);
  }
}
