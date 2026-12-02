package com.goldys.platform.connectors.tanda;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.canonical.CanonicalLabourIngest;
import com.goldys.platform.canonical.LabourInput;
import com.goldys.platform.canonical.LabourMeasure;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Characterizes missing stale-window protection; passing tests do not permit history publication.
 */
@SpringBootTest(
    properties = {
      "app.scheduling.ctb.enabled=false",
      "tanda.sync-enabled=false",
      "ctb.sftp.enabled=false",
      "app.ctb-detail-backfill=false",
      "app.source-product-sale-fact-backfill=false",
      "app.lightspeed-payments-replay=false",
      "app.lightspeed-backfill=false",
      "app.lightspeed-sale-items-replay=false",
      "app.invoice-logical-id-backfill=false",
      "app.ctb-invoice-pdf-link-backfill=false",
      "app.stock-wastage-canonicalize=false",
      "app.recipe-cost-canonicalize=false",
      "app.recipe-ingredients-canonicalize=false",
      "app.ctb-invoice-reenrich=false",
      "ctb.recipes.replay=false",
      "app.lightspeed-sale-items-recovery.enabled=false",
      "app.lightspeed-daily-sales-derivation=false",
      "app.opentable-reviews-canonicalize=false",
      "opentable.api-enabled=false"
    })
@Import(PostgresContainerConfiguration.class)
class TandaStaleWindowCharacterizationIntegrationTest {
  private static final LocalDate FROM = LocalDate.parse("2026-11-19");
  private static final LocalDate TO = LocalDate.parse("2026-12-10");
  private static final Instant OLDER = Instant.parse("2026-11-27T00:00:00Z");
  private static final Instant NEWER = Instant.parse("2026-11-28T00:00:00Z");
  private final ObjectMapper json = new ObjectMapper();

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalLabourIngest ingest;

  @BeforeEach
  void cleanCanonicalState() {
    jdbc.update("truncate table canonical_labour_entry");
  }

  @Test
  void publicationHoldOlderCaptureCurrentlySupersedesNewerSourceRevision() throws Exception {
    ArrayNode olderRows = fixture();
    LabourInput original = worked(capture(olderRows, OLDER));
    ArrayNode newerRows = olderRows.deepCopy();
    BigDecimal revisedCost = original.actualCost().add(BigDecimal.ONE);
    for (JsonNode dataset : newerRows) {
      if (!dataset.path("dataset").asText().equals("timesheets")) continue;
      for (JsonNode sheet : dataset.path("rows")) {
        for (JsonNode shift : sheet.path("shifts")) {
          if (original.sourceRecordRef().equals("tanda:shift:" + shift.path("id").asText())) {
            ((ObjectNode) shift).put("cost", revisedCost);
            ((ObjectNode) shift).put("updated_at", NEWER.minusSeconds(60).getEpochSecond());
          }
        }
      }
    }
    List<LabourInput> newer = capture(newerRows, NEWER);
    List<LabourInput> older = capture(olderRows, OLDER);
    LabourInput revised =
        newer.stream()
            .filter(row -> row.sourceRecordRef().equals(original.sourceRecordRef()))
            .findFirst()
            .orElseThrow();
    assertThat(revised.actualCost()).isEqualByComparingTo(revisedCost);

    ingest.synchronize("TANDA", FROM, TO, newer);
    assertThat(currentCost(original.sourceRecordRef())).isEqualByComparingTo(revisedCost);
    ingest.synchronize("TANDA", FROM, TO, older);

    assertThat(currentCost(original.sourceRecordRef()))
        .as(
            "Known limitation: stale capture replaces the newer cost; historical publication stays HOLD")
        .isEqualByComparingTo(original.actualCost());
    assertThat(
            jdbc.queryForObject(
                "select raw_record_id from canonical_labour_entry where source_record_ref=? and superseded_at is null",
                UUID.class,
                original.sourceRecordRef()))
        .isEqualTo(worked(older).rawRecordId());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_labour_entry where source_record_ref=? and superseded_at is not null",
                Integer.class,
                original.sourceRecordRef()))
        .isEqualTo(1);
  }

  @Test
  void publicationHoldStaleCompleteWindowAbsenceCurrentlyWithdrawsNewerFact() throws Exception {
    ArrayNode newerRows = fixture();
    List<LabourInput> newer = capture(newerRows, NEWER);
    LabourInput present = worked(newer);
    ArrayNode olderRows = newerRows.deepCopy();
    for (JsonNode dataset : olderRows) {
      if (!dataset.path("dataset").asText().equals("timesheets")) continue;
      for (JsonNode sheet : dataset.path("rows")) {
        ArrayNode shifts = (ArrayNode) sheet.path("shifts");
        for (int index = shifts.size() - 1; index >= 0; index--) {
          if (present
              .sourceRecordRef()
              .equals("tanda:shift:" + shifts.get(index).path("id").asText())) {
            shifts.remove(index);
          }
        }
      }
    }
    List<LabourInput> older = capture(olderRows, OLDER);
    assertThat(older).hasSize(newer.size() - 1);
    assertThat(older).noneMatch(row -> row.sourceRecordRef().equals(present.sourceRecordRef()));
    ingest.synchronize("TANDA", FROM, TO, newer);
    assertThat(currentCost(present.sourceRecordRef())).isEqualByComparingTo(present.actualCost());

    // A successful capture is not proof that its older absence may replace newer membership.
    ingest.synchronize("TANDA", FROM, TO, older);

    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_labour_entry where source_record_ref=? and superseded_at is null",
                Integer.class,
                present.sourceRecordRef()))
        .as(
            "Known limitation: older complete-window absence withdraws newer fact; publication stays HOLD")
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_labour_entry where source_record_ref=? and superseded_at is not null",
                Integer.class,
                present.sourceRecordRef()))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_labour_entry where source_system='TANDA' and superseded_at is null",
                Integer.class))
        .isEqualTo(newer.size() - 1);
  }

  private ArrayNode fixture() throws Exception {
    try (var stream = getClass().getResourceAsStream("/fixtures/tanda/workforce.json")) {
      return (ArrayNode) json.readTree(stream);
    }
  }

  private LabourInput worked(List<LabourInput> inputs) {
    return inputs.stream()
        .filter(row -> row.measure() == LabourMeasure.WORKED && row.actualCost() != null)
        .sorted(java.util.Comparator.comparing(LabourInput::sourceRecordRef))
        .findFirst()
        .orElseThrow();
  }

  private BigDecimal currentCost(String ref) {
    return jdbc.queryForObject(
        "select actual_cost from canonical_labour_entry where source_record_ref=? and superseded_at is null",
        BigDecimal.class,
        ref);
  }

  private List<LabourInput> capture(ArrayNode datasets, Instant fetchedAt) throws Exception {
    UUID run = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'TANDA','isolated-stale-window-characterization','SUCCESS',?, ?, ?)",
        run,
        Timestamp.from(fetchedAt),
        datasets.size(),
        datasets.size());
    var pages = new ArrayList<TandaLabourMapper.Page>();
    for (JsonNode dataset : datasets) {
      UUID raw = UUID.randomUUID();
      byte[] bytes = json.writeValueAsBytes(dataset.path("rows"));
      jdbc.update(
          "insert into raw_record (id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'TANDA','API','application/json',?,?,?,'isolated-characterization',?)",
          raw,
          run,
          bytes,
          HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)),
          bytes.length,
          Timestamp.from(fetchedAt));
      pages.add(
          new TandaLabourMapper.Page(dataset.path("dataset").asText(), dataset.path("rows"), raw));
    }
    return new TandaLabourMapper().map(pages, FROM, TO, ZoneId.of("Australia/Melbourne"));
  }
}
