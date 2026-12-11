package com.goldys.platform.connectors.lightspeed;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalSaleItemRepair;
import com.goldys.platform.canonical.CanonicalSaleItemRepair.Snapshot;
import com.goldys.platform.canonical.CanonicalSaleItemRepair.SplitTenderLine;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class LightspeedSplitTenderCorrection {
  static final String POLICY = "goldys-split-tender-20261211-v1";
  static final int REQUEST_LIMIT = 2000;

  private final CanonicalSaleItemRepair canonical;
  private final IngestionService ingestion;
  private final ObjectMapper mapper;
  private final LightspeedRecoveryBudget budget;
  private final TransactionTemplate read;
  private final TransactionTemplate write;
  private final TransactionTemplate evidenceWrite;

  public LightspeedSplitTenderCorrection(
      CanonicalSaleItemRepair canonical,
      IngestionService ingestion,
      ObjectMapper mapper,
      PlatformTransactionManager manager,
      LightspeedRecoveryBudget budget) {
    this.canonical = canonical;
    this.ingestion = ingestion;
    this.mapper = mapper;
    this.budget = budget;
    read = budget.transaction(manager, true, 60);
    write = budget.transaction(manager, false, 20);
    evidenceWrite = budget.transaction(manager, false, 10);
  }

  public Preview preview() {
    return read.execute(status -> review().preview());
  }

  public Result apply(String approvedSha256) {
    if (approvedSha256 == null || !approvedSha256.matches("[a-f0-9]{64}"))
      throw new IllegalArgumentException("Apply requires a reviewed preview SHA-256");
    long started = budget.start();
    Reviewed reviewed = read.execute(status -> review());
    if (!reviewed.preview().sha256().equals(approvedSha256))
      throw new IllegalArgumentException("Preview changed; review a fresh preview before applying");
    UUID planRawId =
        evidenceWrite.execute(
            status -> {
              budget.enter();
              UUID raw =
                  ingestion.ingestPush(
                      "LIGHTSPEED",
                      "lightspeed-split-tender-correction",
                      FetchMethod.MANUAL,
                      "application/json",
                      json(reviewed.preview()),
                      "UTF-8",
                      "lightspeed-split-tender-correction",
                      "lightspeed-split-tender:" + reviewed.preview().sha256());
              ingestion.recordStage(raw, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
              return raw;
            });
    int committedLines = 0;
    int committedSales = 0;
    String failure = null;
    for (List<Correction> sale : reviewed.bySale().values()) {
      if (committedLines + sale.size() > REQUEST_LIMIT) break;
      if (budget.expired(started)) {
        failure = "REQUEST_DEADLINE; committed sales retained; obtain a fresh preview";
        break;
      }
      try {
        write.executeWithoutResult(
            status -> {
              budget.enter();
              for (Correction line : sale)
                canonical.divideSplitTenderMeasures(line.snapshot(), line.divisor(), planRawId);
            });
      } catch (RuntimeException changed) {
        failure =
            "SALE_FAILED_OR_PRECONDITION_CHANGED; committed sales retained; obtain a fresh preview";
        break;
      }
      committedLines += sale.size();
      committedSales++;
    }
    int remaining = reviewed.preview().plan().lines() - committedLines;
    var outcome =
        failure == null && remaining == 0
            ? IngestionStageOutcome.SUCCESS
            : IngestionStageOutcome.FAILED;
    evidenceWrite.executeWithoutResult(
        status -> {
          budget.enter();
          ingestion.recordStage(planRawId, IngestionStageKind.CANONICALIZED, outcome);
        });
    return new Result(
        reviewed.preview(), planRawId, committedSales, committedLines, remaining, failure);
  }

  private Reviewed review() {
    List<SplitTenderLine> lines = canonical.splitTenderLines();
    Map<String, Snapshot> current = new HashMap<>();
    for (int start = 0; start < lines.size(); start += 1000) {
      var refs =
          lines.subList(start, Math.min(start + 1000, lines.size())).stream()
              .map(SplitTenderLine::receiptLineId)
              .toList();
      canonical
          .snapshot("LIGHTSPEED", null, refs)
          .forEach(s -> current.put(s.fact().receiptLineId(), s));
    }
    Map<String, List<Correction>> bySale = new LinkedHashMap<>();
    List<String> heldSales = new ArrayList<>();
    for (SplitTenderLine line : lines) {
      Snapshot snapshot = current.get(line.receiptLineId());
      bySale
          .computeIfAbsent(line.saleNumber(), sale -> new ArrayList<>())
          .add(new Correction(line, snapshot, line.divisor()));
    }
    bySale
        .entrySet()
        .removeIf(
            sale -> {
              boolean held =
                  sale.getValue().stream()
                      .anyMatch(
                          c ->
                              c.snapshot() == null
                                  || !c.snapshot().versionId().equals(c.line().versionId())
                                  || !CanonicalSaleItemRepair.dividesExactly(
                                      c.snapshot(), c.divisor()));
              if (held) heldSales.add(sale.getKey());
              return held;
            });
    BigDecimal before = BigDecimal.ZERO;
    BigDecimal after = BigDecimal.ZERO;
    List<PlannedLine> planned = new ArrayList<>();
    var dates = new java.util.TreeSet<java.time.LocalDate>();
    for (List<Correction> sale : bySale.values())
      for (Correction c : sale) {
        BigDecimal amount = c.snapshot().fact().amount();
        before = before.add(amount);
        after = after.add(amount.divide(BigDecimal.valueOf(c.divisor())));
        dates.add(c.line().tradingDate());
        planned.add(
            new PlannedLine(
                c.line().receiptLineId(),
                c.line().versionId(),
                c.line().saleNumber(),
                c.line().tradingDate(),
                c.divisor(),
                c.line().sourceRawId()));
      }
    Plan plan =
        new Plan(
            POLICY,
            bySale.size(),
            planned.size(),
            dates.size(),
            before,
            after,
            List.copyOf(heldSales),
            planned,
            List.of(
                "Selected sales: sale-line total equals the payment total times the payment count (at least 2).",
                "Every selected line came from a retained payment-joined report and its unmultiplied sold price times the payment count equals its line amount.",
                "Quantity, amount, tax, cost and adjustment measures are divided by the payment count; sold price, names and dates are kept.",
                "Old versions stay in history; the new version references this plan's raw record."));
    String sha = LightspeedHistoricalRepair.sha256(json(plan));
    return new Reviewed(new Preview(sha, plan), bySale);
  }

  private byte[] json(Object value) {
    try {
      return mapper.writeValueAsBytes(value);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot serialize split-tender plan", e);
    }
  }

  public record Plan(
      String policy,
      int sales,
      int lines,
      int tradingDates,
      BigDecimal amountBefore,
      BigDecimal amountAfter,
      List<String> heldSales,
      List<PlannedLine> changes,
      List<String> qualifications) {}

  public record PlannedLine(
      String receiptLineId,
      UUID versionId,
      String saleNumber,
      java.time.LocalDate tradingDate,
      int divisor,
      UUID sourceRawId) {}

  public record Preview(String sha256, Plan plan) {}

  public record Result(
      Preview preview,
      UUID planRawId,
      int correctedSales,
      int correctedLines,
      int remaining,
      String failure) {}

  private record Correction(SplitTenderLine line, Snapshot snapshot, int divisor) {
    Correction {
      Objects.requireNonNull(line);
    }
  }

  private record Reviewed(Preview preview, Map<String, List<Correction>> bySale) {}
}
