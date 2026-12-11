package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.canonical.PaymentRevisionHold;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.ingestion.PaymentRecoveryLimits;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class LightspeedPaymentRecovery {
  private final PaymentRecoveryLimits limits;
  private final RawLedgerQuery raw;
  private final IngestionService ingestion;
  private final LightspeedPaymentIngestService payments;
  private final CanonicalPaymentIngest canonical;
  private final PaymentImportIssues issues;
  private final LightspeedRecoveryBudget budget;
  private final TransactionTemplate write;

  public LightspeedPaymentRecovery(
      RawLedgerQuery raw,
      IngestionService ingestion,
      LightspeedPaymentIngestService payments,
      CanonicalPaymentIngest canonical,
      PaymentImportIssues issues,
      LightspeedRecoveryBudget budget,
      PlatformTransactionManager transactions,
      PaymentRecoveryLimits limits) {
    this.raw = raw;
    this.ingestion = ingestion;
    this.payments = payments;
    this.canonical = canonical;
    this.issues = issues;
    this.budget = budget;
    this.limits = limits;
    this.write = budget.transaction(transactions, false, limits.transactionSeconds());
  }

  public UUID retry(UUID originalRawId) {
    return recover(originalRawId, raw.paymentReport(originalRawId).bytes());
  }

  public UUID recover(UUID originalRawId, byte[] correctedBody) {
    if (correctedBody == null || correctedBody.length > limits.maxBytes())
      throw new IllegalArgumentException("Payment correction exceeds configured byte limit");
    UUID correctionId =
        ingestion.ingestPushForProcessing(
            "LIGHTSPEED",
            "lightspeed-payments-correction",
            FetchMethod.FILE_EXPORT,
            "application/json",
            correctedBody,
            StandardCharsets.UTF_8.name(),
            "lightspeed-payments-correction");
    LightspeedPaymentCsvParser.Report correction;
    try {
      correction = payments.parseReport(correctedBody);
      if (correction.recordCount() > limits.maxRows() + 1)
        throw new IllegalArgumentException("Payment correction exceeds configured row limit");
      if (!correction.rejectedRows().isEmpty())
        throw new IllegalArgumentException("Corrected payment report still has rejected rows");
      byte[] originalBytes = raw.paymentReport(originalRawId).bytes();
      LightspeedPaymentCsvParser.Report original;
      try {
        original = payments.parseReport(originalBytes);
      } catch (RuntimeException malformedOriginal) {
        throw new IllegalArgumentException(
            "Whole-report recovery requires verified source population evidence; the original hold remains unresolved");
      }
      validate(original, correction);
    } catch (RuntimeException failure) {
      ingestion.recordProcessingStage(
          correctionId, IngestionStageKind.PARSED, IngestionStageOutcome.FAILED, failure);
      throw failure;
    }
    ingestion.recordProcessingStage(
        correctionId, IngestionStageKind.PARSED, IngestionStageOutcome.SUCCESS);
    List<PaymentRevisionHold> held;
    try {
      held =
          write.execute(
              status -> {
                budget.enter();
                var revisions =
                    canonical.recordMissing(
                        LightspeedPaymentIngestService.inputs(correction.payments(), correctionId),
                        originalRawId);
                issues.resolve(originalRawId, correctionId);
                ingestion.recordProcessingStage(
                    originalRawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
                return revisions;
              });
    } catch (RuntimeException failure) {
      ingestion.recordProcessingStage(
          correctionId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.FAILED, failure);
      throw failure;
    }
    if (!held.isEmpty())
      ingestion.recordQualification(
          correctionId,
          "PAYMENT_REVISION_HELD",
          PaymentRevisionHold.summary(held)
              + "; existing facts kept; recovered from raw record "
              + originalRawId);
    ingestion.recordProcessingStage(
        correctionId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.SUCCESS);
    return correctionId;
  }

  private void validate(
      LightspeedPaymentCsvParser.Report original, LightspeedPaymentCsvParser.Report correction) {
    if (original.recordCount() > limits.maxRows() + 1)
      throw new IllegalArgumentException("Original payment report exceeds configured row limit");
    if (original.recordCount() != correction.recordCount()
        || correction.payments().size()
            != original.payments().size() + original.rejectedRows().size())
      throw new IllegalArgumentException("Correction must preserve report row count and order");
    var correctedByRow = new HashMap<Long, LightspeedPayment>();
    for (int index = 0; index < correction.payments().size(); index++)
      correctedByRow.put(
          correction.acceptedRowNumbers().get(index), correction.payments().get(index));
    for (int index = 0; index < original.payments().size(); index++)
      if (!original
          .payments()
          .get(index)
          .equals(correctedByRow.get(original.acceptedRowNumbers().get(index))))
        throw new IllegalArgumentException("Correction changed an already accepted payment row");
    for (var rejected : original.rejectedRows())
      if (!correctedByRow.containsKey(rejected.rowNumber()))
        throw new IllegalArgumentException("Correction must replace each quarantined row in place");
  }
}
