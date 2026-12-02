package com.goldys.platform.connectors.lightspeed;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalSaleItemIngest;
import com.goldys.platform.canonical.CanonicalSaleItemRepair;
import com.goldys.platform.canonical.CanonicalSaleItemRepair.Snapshot;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Bounded recovery of reviewed originals; resume always requires a fresh preview. */
@Service
public class LightspeedHistoryRecovery {
  static final int BATCH_SIZE = 25;
  static final int REQUEST_LIMIT = 2000;
  private final LightspeedHistoryManifest manifest;
  private final CanonicalSaleItemRepair canonical;
  private final CanonicalSaleItemIngest ingest;
  private final IngestionService ingestion;
  private final ObjectMapper mapper;
  private final TransactionTemplate read;
  private final TransactionTemplate write;
  private final TransactionTemplate evidenceWrite;
  private final LightspeedRecoveryBudget budget;
  private final LightspeedHistoryEvidence receipts;

  public LightspeedHistoryRecovery(
      LightspeedHistoryManifest manifest,
      CanonicalSaleItemRepair canonical,
      CanonicalSaleItemIngest ingest,
      IngestionService ingestion,
      ObjectMapper mapper,
      PlatformTransactionManager manager,
      LightspeedRecoveryBudget budget,
      LightspeedHistoryEvidence receipts) {
    this.manifest = manifest;
    this.canonical = canonical;
    this.ingest = ingest;
    this.ingestion = ingestion;
    this.mapper = mapper;
    this.budget = budget;
    this.receipts = receipts;
    read = budget.transaction(manager, true, 30);
    write = budget.transaction(manager, false, 20);
    evidenceWrite = budget.transaction(manager, false, 10);
  }

  public Preview preview(byte[] bytes, Mode mode) {
    var export = manifest.load(bytes);
    return read.execute(
        status -> {
          budget.enter();
          return review(export, mode).preview();
        });
  }

  public Result apply(byte[] bytes, Mode mode, String approvedSha256) {
    if (approvedSha256 == null || !approvedSha256.matches("[a-f0-9]{64}"))
      throw new IllegalArgumentException("Apply requires a reviewed preview SHA-256");
    long started = budget.start();
    var export = manifest.load(bytes);
    // Review all existing fields and versions again before persisting any evidence.
    Reviewed reviewed =
        read.execute(
            status -> {
              budget.enter();
              return review(export, mode);
            });
    if (!reviewed.preview().sha256().equals(approvedSha256))
      throw new IllegalArgumentException("Preview changed; review a fresh preview before applying");
    if (budget.expired(started))
      throw new IllegalArgumentException(
          "Recovery deadline reached before evidence; obtain a fresh preview");
    Evidence evidence =
        evidenceWrite.execute(
            status -> {
              budget.enter();
              return persistEvidence(export, reviewed.preview());
            });
    UUID raw = evidence.rawId();
    UUID plan = evidence.planId();
    int committed = 0;
    String failure = null;
    List<LightspeedSaleItem> selected = reviewed.changes().stream().limit(REQUEST_LIMIT).toList();
    AtomicBoolean failed = new AtomicBoolean();
    var committedReceipts = new java.util.concurrent.ConcurrentLinkedQueue<UUID>();
    try (var workers = Executors.newFixedThreadPool(4)) {
      for (int start = 0;
          start < selected.size() && !failed.get() && !budget.expired(started);
          start += 4 * BATCH_SIZE) {
        List<CompletableFuture<Integer>> pending = new ArrayList<>();
        for (int offset = start;
            offset < Math.min(start + 4 * BATCH_SIZE, selected.size());
            offset += BATCH_SIZE) {
          var batch = selected.subList(offset, Math.min(offset + BATCH_SIZE, selected.size()));
          pending.add(
              CompletableFuture.supplyAsync(
                  () -> {
                    try {
                      UUID receipt =
                          write.execute(
                              status -> {
                                budget.enter();
                                return applyBatch(
                                    batch, reviewed.current(), mode, raw, plan, reviewed.preview());
                              });
                      committedReceipts.add(receipt);
                      return batch.size();
                    } catch (RuntimeException e) {
                      failed.set(true);
                      return 0;
                    }
                  },
                  workers));
        }
        // Join every started batch before reporting progress, including after another batch failed.
        for (var pendingBatch : pending) committed += pendingBatch.join();
      }
    }
    if (failed.get())
      failure =
          "BATCH_FAILED_OR_PRECONDITION_CHANGED; committed batches retained; obtain a fresh preview";
    if (failure == null && committed < selected.size() && budget.expired(started))
      failure = "REQUEST_DEADLINE; committed batches retained; obtain a fresh preview";
    boolean complete = failure == null && committed == reviewed.changes().size();
    final var outcome = complete ? IngestionStageOutcome.SUCCESS : IngestionStageOutcome.FAILED;
    evidenceWrite.executeWithoutResult(
        status -> {
          budget.enter();
          ingestion.recordStage(raw, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
          ingestion.recordStage(raw, IngestionStageKind.CANONICALIZED, outcome);
          ingestion.recordStage(plan, IngestionStageKind.CANONICALIZED, outcome);
        });
    return new Result(
        reviewed.preview(),
        raw,
        plan,
        mode == Mode.MISSING ? committed : 0,
        mode == Mode.CORRECTIONS ? committed : 0,
        complete,
        reviewed.changes().size() - committed,
        failure,
        List.copyOf(committedReceipts));
  }

  private Evidence persistEvidence(LightspeedHistoryManifest.Export export, Preview preview) {
    UUID raw =
        ingestion.ingestPush(
            "LIGHTSPEED",
            "lightspeed-history-recovery",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            export.bytes(),
            "UTF-8",
            "lightspeed-history-recovery",
            "lightspeed-history:" + export.sha256());
    UUID plan =
        ingestion.ingestPush(
            "LIGHTSPEED",
            "lightspeed-history-recovery-plan",
            FetchMethod.MANUAL,
            "application/json",
            json(Map.of("preview", preview, "csvRawId", raw)),
            "UTF-8",
            "lightspeed-history-recovery-plan",
            "lightspeed-history:" + preview.sha256());
    ingestion.recordStage(raw, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
    // Processing-required references keep both runs RUNNING until a terminal stage is recorded.
    return new Evidence(raw, plan);
  }

  private UUID applyBatch(
      List<LightspeedSaleItem> batch,
      Map<String, Snapshot> expected,
      Mode mode,
      UUID raw,
      UUID planRawId,
      Preview preview) {
    Map<String, Snapshot> actual = snapshot(batch);
    for (var row : batch) {
      if (!Objects.equals(expected.get(row.receiptLineId()), actual.get(row.receiptLineId())))
        throw new IllegalStateException("Full-field/version precondition changed");
    }
    for (var row : batch) {
      if (mode == Mode.MISSING) {
        if (!ingest.recordMissing(LightspeedSaleItemIngestService.input(row, raw)))
          throw new IllegalStateException("Missing key changed");
      } else {
        canonical.correctFinancials(
            expected.get(row.receiptLineId()), row.quantity(), row.amount(), row.totalTax(), raw);
      }
    }
    var after = new HashMap<String, Snapshot>();
    canonical
        .persistedSnapshot(
            "LIGHTSPEED", batch.stream().map(LightspeedSaleItem::receiptLineId).toList())
        .forEach(s -> after.put(s.fact().receiptLineId(), s));
    var changes =
        batch.stream()
            .map(
                row ->
                    new LightspeedHistoryEvidence.Change(
                        expected.get(row.receiptLineId()), after.get(row.receiptLineId())))
            .toList();
    return receipts.batch(planRawId, raw, preview, changes);
  }

  private Reviewed review(LightspeedHistoryManifest.Export export, Mode mode) {
    Objects.requireNonNull(mode, "Recovery mode is required");
    var current = snapshot(export.rows());
    List<LightspeedSaleItem> changes = new ArrayList<>();
    int retained = 0, corrections = 0, names = 0;
    for (var row : export.rows()) {
      Snapshot old = current.get(row.receiptLineId());
      if (old == null) {
        if (mode == Mode.MISSING) changes.add(row);
        continue;
      }
      if (!Objects.equals(old.fact().tradingDate(), row.saleDate())
          || (old.fact().siteNumber() != null && old.fact().siteNumber() != 96181L))
        throw new IllegalArgumentException("Existing date/site conflict; recovery blocked");
      if (!Objects.equals(old.fact().itemName(), row.itemName())) names++;
      if (!same(old.fact().quantitySold(), row.quantity())
          || !same(old.fact().amount(), row.amount())
          || !same(old.fact().totalTax(), row.totalTax())) {
        if (!manifest.approvedCorrection(old, row))
          throw new IllegalArgumentException(
              "Unapproved existing financial/version difference; recovery blocked");
        corrections++;
        if (mode == Mode.CORRECTIONS) changes.add(row);
      }
      retained++;
    }
    changes.sort(Comparator.comparing(LightspeedSaleItem::receiptLineId));
    String state =
        hash(
            current.values().stream()
                .sorted(Comparator.comparing(s -> s.fact().receiptLineId()))
                .toList());
    Plan plan =
        new Plan(
            "goldys-history-20261126-v2",
            export.sha256(),
            state,
            mode,
            export.rows().size(),
            retained,
            changes.size(),
            corrections,
            names,
            changes.stream().map(LightspeedSaleItem::receiptLineId).toList(),
            List.of(
                "Site 96181; 35 retained receipt batches name Goldy's Tavern; upstream company ID unconfirmed.",
                "Observed Australia/Melbourne sale-closed dates retained; no inferred timestamps or 02:00 boundary.",
                "Product Number is blank; missing metadata remains unknown. Existing labels and metadata retained.",
                "Annual controls match; monthly product controls absent. Source-empty dates remain unobserved.",
                "Product name quantities are not inferred meal totals; sauce modifiers are not meals."));
    return new Reviewed(new Preview(hash(plan), plan), current, changes);
  }

  private Map<String, Snapshot> snapshot(List<LightspeedSaleItem> rows) {
    Map<String, Snapshot> result = new HashMap<>();
    for (int start = 0; start < rows.size(); start += 1000) {
      var refs =
          rows.subList(start, Math.min(start + 1000, rows.size())).stream()
              .map(LightspeedSaleItem::receiptLineId)
              .toList();
      // Null date deliberately selects only exact source identities, including wrong-date
      // conflicts.
      canonical
          .snapshot("LIGHTSPEED", null, refs)
          .forEach(s -> result.put(s.fact().receiptLineId(), s));
    }
    return result;
  }

  private static boolean same(BigDecimal a, BigDecimal b) {
    return a != null && b != null && a.compareTo(b) == 0;
  }

  private String hash(Object value) {
    return LightspeedHistoricalRepair.sha256(json(value));
  }

  private byte[] json(Object value) {
    try {
      return mapper.writeValueAsBytes(value);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot serialize recovery plan", e);
    }
  }

  public enum Mode {
    MISSING,
    CORRECTIONS
  }

  public record Plan(
      String policy,
      String exportSha256,
      String stateSha256,
      Mode mode,
      int rows,
      int retained,
      int pending,
      int financialCorrections,
      int retainedNameDifferences,
      List<String> changeIds,
      List<String> qualifications) {}

  public record Preview(String sha256, Plan plan) {}

  public record Result(
      Preview preview,
      UUID csvRawId,
      UUID planRawId,
      int inserted,
      int corrected,
      boolean complete,
      int remaining,
      String failure,
      List<UUID> batchReceiptRawIds) {}

  private record Evidence(UUID rawId, UUID planId) {}

  private record Reviewed(
      Preview preview, Map<String, Snapshot> current, List<LightspeedSaleItem> changes) {}
}
