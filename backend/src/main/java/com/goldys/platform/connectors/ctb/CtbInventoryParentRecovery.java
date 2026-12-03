package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.*;
import com.goldys.platform.ingestion.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class CtbInventoryParentRecovery {
  private static final ObjectMapper JSON = new ObjectMapper().findAndRegisterModules();
  private final InventoryParentCaptureQuery captures;
  private final RawLedgerQuery ledger;
  private final CtbStocktakeParser stock;
  private final CtbWastageParser waste;
  private final CanonicalStockCountIngest counts;
  private final CanonicalWastageIngest wastage;
  private final IngestionService ingestion;
  private final TransactionTemplate read;
  private final TransactionTemplate evidence;

  public CtbInventoryParentRecovery(
      InventoryParentCaptureQuery captures,
      RawLedgerQuery ledger,
      CtbStocktakeParser stock,
      CtbWastageParser waste,
      CanonicalStockCountIngest counts,
      CanonicalWastageIngest wastage,
      IngestionService ingestion,
      PlatformTransactionManager manager) {
    this.captures = captures;
    this.ledger = ledger;
    this.stock = stock;
    this.waste = waste;
    this.counts = counts;
    this.wastage = wastage;
    this.ingestion = ingestion;
    read = new TransactionTemplate(manager);
    read.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    read.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    read.setReadOnly(true);
    read.setTimeout(60);
    evidence = new TransactionTemplate(manager);
    evidence.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    evidence.setTimeout(60);
  }

  public Preview preview(Request request) {
    return read.execute(status -> load(request).preview());
  }

  public Result apply(Request request, String approvedPreviewSha256, UUID actorId) {
    requireDigest(approvedPreviewSha256);
    if (actorId == null) throw new IllegalArgumentException("Recovery actor is required");
    var loaded = read.execute(status -> load(request));
    if (!loaded.preview().sha256().equals(approvedPreviewSha256))
      throw new IllegalArgumentException("Recovery preview changed; review a fresh preview");
    boolean alreadyPublished = loaded.preview().capture().status().equals("PUBLISHED");
    if (!loaded.preview().retryable() && !alreadyPublished)
      throw new IllegalArgumentException("Inventory capture is held");
    UUID plan =
        evidence.execute(
            status ->
                ingestion.ingestPushForProcessing(
                    "CTB",
                    "ctb-inventory-parent-recovery-plan",
                    FetchMethod.MANUAL,
                    "application/json",
                    json(new Approval(actorId, loaded.preview())),
                    "UTF-8",
                    "ctb-inventory-parent-recovery-plan"));
    try {
      if (alreadyPublished) {
        evidence.executeWithoutResult(
            status ->
                ingestion.recordProcessingStage(
                    plan, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS));
        return new Result(plan, "PUBLISHED");
      }
      if (loaded.header() != null)
        counts.publishStocktake(
            loaded.header(), loaded.counts(), loaded.preview().capture().pages());
      else
        wastage.publishParent(
            loaded.preview().capture().parent(),
            loaded.waste(),
            loaded.preview().capture().pages());
      evidence.executeWithoutResult(
          status ->
              ingestion.recordProcessingStage(
                  plan, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS));
      return new Result(plan, captures.capture(request.captureId()).status());
    } catch (RuntimeException failure) {
      evidence.executeWithoutResult(
          status ->
              ingestion.recordProcessingStage(
                  plan, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED));
      throw failure;
    }
  }

  private Loaded load(Request request) {
    if (request == null) throw new IllegalArgumentException("Recovery request is required");
    var capture = captures.capture(request.captureId());
    if (!capture.manifestSha256().equals(request.manifestSha256()))
      throw new IllegalArgumentException("Retained inventory manifest does not match");
    StocktakeInput header = null;
    if (capture.kind().equals("COUNT")) {
      var payload = ledger.ctbInventoryPage(capture.headerRawId(), "ctb-stocktakes", null);
      var matching =
          stock.parseStocktakes(payload.bytes(), payload.id()).stream()
              .filter(value -> value.stocktakeId() == capture.parent())
              .toList();
      if (matching.size() != 1) throw invalid();
      header = matching.getFirst();
    }
    Map<Integer, CtbStocktakeParser.CountLine> countLines = new LinkedHashMap<>();
    Map<Integer, JsonNode> wasteRows = new LinkedHashMap<>();
    List<WastageInput> wasteLines = new ArrayList<>();
    int total = -1;
    long size = 0;
    int received = 0;
    for (int index = 0; index < capture.pages().size(); index++) {
      UUID raw = capture.pages().get(index);
      var payload =
          ledger.ctbInventoryPage(
              raw,
              header == null ? "ctb-wastage-detail" : "ctb-stocktake-detail",
              (header == null ? "wastage:" : "stocktake:") + capture.parent());
      byte[] bytes = payload.bytes();
      size += bytes.length;
      if (size > 32_000_000) throw invalid();
      JsonNode root;
      try {
        root = JSON.readTree(bytes);
      } catch (java.io.IOException failure) {
        throw invalid();
      }
      if (root == null
          || !root.path("data").isArray()
          || !root.path("totalCount").isIntegralNumber()
          || !root.path("totalCount").canConvertToInt()) throw invalid();
      int advertised = root.path("totalCount").intValue();
      int rows = root.path("data").size();
      if (advertised < 0
          || advertised > 50000
          || (total >= 0 && advertised != total)
          || rows != Math.min(200, advertised - index * 200)) throw invalid();
      total = advertised;
      received += rows;
      if (header != null) {
        var parsed =
            stock.parseStocktakeLineOccurrences(
                bytes, raw, capture.parent(), header.stocktakeDate());
        if (parsed.size() != rows) throw invalid();
        for (var line : parsed) {
          var prior = countLines.putIfAbsent(line.value().lineId(), line);
          if (prior != null && !prior.sourceText().equals(line.sourceText())) throw invalid();
        }
      } else {
        for (JsonNode row : root.path("data")) {
          var parsed =
              waste.parse(
                  JSON.createObjectNode()
                      .set("data", JSON.createArrayNode().add(row))
                      .toString()
                      .getBytes(StandardCharsets.UTF_8),
                  raw);
          if (parsed.size() != 1) throw invalid();
          var line = parsed.getFirst();
          if (line.wastageRecordId() != capture.parent() || line.lineId() <= 0) throw invalid();
          var prior = wasteRows.putIfAbsent(line.lineId(), row);
          if (prior != null && !prior.equals(row)) throw invalid();
          if (prior == null) wasteLines.add(line);
        }
      }
    }
    if (received != total) throw invalid();
    var countValues =
        countLines.values().stream().map(CtbStocktakeParser.CountLine::value).toList();
    String reconstructed =
        digest(
            header == null
                ? List.of(capture.parent(), wasteLines, capture.pages())
                : List.of(header, countValues, capture.pages()));
    if (!reconstructed.equals(capture.manifestSha256()))
      throw new IllegalArgumentException(
          "Reconstructed inventory manifest differs; recovery is held");
    int members = header == null ? wasteLines.size() : countValues.size();
    var preview =
        new Preview(
            capture,
            members,
            capture.retryable(),
            digest(
                List.of(
                    capture.id(),
                    capture.kind(),
                    capture.parent(),
                    capture.manifestSha256(),
                    capture.pages(),
                    members)));
    return new Loaded(preview, header, countValues, List.copyOf(wasteLines));
  }

  private static byte[] json(Object value) {
    try {
      return JSON.writeValueAsBytes(value);
    } catch (java.io.IOException failure) {
      throw invalid();
    }
  }

  private static String digest(Object value) {
    try {
      return HexFormat.of()
          .formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(json(value)));
    } catch (java.security.NoSuchAlgorithmException failure) {
      throw new IllegalStateException(failure);
    }
  }

  private static void requireDigest(String digest) {
    if (digest == null || !digest.matches("[0-9a-f]{64}"))
      throw new IllegalArgumentException("A SHA-256 approval is required");
  }

  private static IllegalArgumentException invalid() {
    return new IllegalArgumentException("Retained inventory capture is incomplete or invalid");
  }

  public record Request(UUID captureId, String manifestSha256) {
    public Request {
      if (captureId == null) throw new IllegalArgumentException("Capture ID is required");
      requireDigest(manifestSha256);
    }
  }

  public record Preview(
      InventoryParentCaptureQuery.Capture capture, int members, boolean retryable, String sha256) {}

  public record Result(UUID recoveryPlanRawId, String status) {}

  private record Approval(UUID actorId, Preview preview) {}

  private record Loaded(
      Preview preview,
      StocktakeInput header,
      List<StockCountInput> counts,
      List<WastageInput> waste) {}
}
