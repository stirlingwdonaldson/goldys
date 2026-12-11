package com.goldys.platform.ingestion;

import com.goldys.platform.connectors.ctb.CtInvoiceCsvIngestService;
import com.goldys.platform.connectors.ctb.InvoicePdfEnrichmentService;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "ctb.sftp.enabled", havingValue = "true")
public class CtbSftpPull {
  private static final Logger log = LoggerFactory.getLogger(CtbSftpPull.class);

  private final SftpDrop drop;
  private final IngestionService ingestion;
  private final CtInvoiceCsvIngestService csvIngest;
  private final InvoicePdfEnrichmentService pdfEnrichment;
  private final SftpDeliveryRecovery recovery;

  public CtbSftpPull(
      SftpDrop drop,
      IngestionService ingestion,
      CtInvoiceCsvIngestService csvIngest,
      InvoicePdfEnrichmentService pdfEnrichment,
      SftpDeliveryRecovery recovery) {
    this.drop = drop;
    this.ingestion = ingestion;
    this.csvIngest = csvIngest;
    this.pdfEnrichment = pdfEnrichment;
    this.recovery = recovery;
  }

  @Scheduled(
      cron = "${ctb.sftp.cron:0 */15 * * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  public void pull() {
    poll(ScheduledAdmissionAccounting.Trigger.CRON);
  }

  public void pullNow() {
    poll(ScheduledAdmissionAccounting.Trigger.MANUAL);
  }

  private synchronized void poll(ScheduledAdmissionAccounting.Trigger trigger) {
    UUID pollId = ingestion.startSftpPoll(trigger);
    try {
      List<SftpDrop.SftpFile> files = drop.list();
      for (SftpDrop.SftpFile file : files) {
        if (file.filename().toLowerCase().endsWith(".csv")) {
          process(file, pollId);
        }
      }
      for (SftpDrop.SftpFile file : files) {
        if (!file.filename().toLowerCase().endsWith(".csv")) {
          process(file, pollId);
        }
      }
    } catch (RuntimeException e) {
      recordPollFailure(pollId, "SFTP_LIST_FAILED", e);
    } finally {
      ingestion.completeSftpPoll(pollId);
    }
  }

  private void recordPollFailure(UUID id, String type) {
    ingestion.recordSftpPollFailure(id, type);
    log.warn("SFTP poll {} failed: {}", id, type);
  }

  private void recordPollFailure(UUID id, String type, RuntimeException failure) {
    ingestion.recordSftpPollFailure(id, type, failure);
    log.warn("SFTP poll {} failed: {} ({})", id, type, failure.getClass().getName());
  }

  private void process(SftpDrop.SftpFile file, UUID pollId) {
    String failureType = "SFTP_RETRY_CHECK_FAILED";
    try {
      if (recovery.parkedWithoutRetry("sftp:" + file.path(), file.size())) {
        ingestion.recordSftpDeferred(pollId);
        return;
      }
      failureType = "SFTP_DOWNLOAD_FAILED";
      byte[] bytes = drop.download(file.path());
      ingestion.recordSftpAcquired(pollId);
      boolean csv = file.filename().toLowerCase().endsWith(".csv");
      failureType = "SFTP_RETRY_CHECK_FAILED";
      var outcome =
          recovery.processDelivery(
              pollId,
              "sftp:" + file.path(),
              csv,
              bytes,
              retained -> {
                if (csv) {
                  var result =
                      csvIngest.processRetained(
                          bytes,
                          retained.rawId(),
                          hold ->
                              retained
                                  .recordHold()
                                  .accept(
                                      new SftpDeliveryRecovery.OccurrenceHold(
                                          hold.exportPosition(),
                                          hold.lineCount(),
                                          hold.failureType())));
                  return new SftpDeliveryRecovery.ProcessingResult(
                      result.acceptedInvoices(),
                      result.acceptedLines(),
                      result.holds().stream()
                          .map(
                              h ->
                                  new SftpDeliveryRecovery.OccurrenceHold(
                                      h.exportPosition(), h.lineCount(), h.failureType()))
                          .toList(),
                      result.holds().isEmpty() ? null : SftpDeliveryRecovery.INVOICE_WITHHELD);
                }
                try {
                  boolean enriched = pdfEnrichment.enrich(bytes, file.filename(), retained.rawId());
                  if (enriched)
                    ingestion.recordStage(
                        retained.rawId(),
                        IngestionStageKind.ENRICHED,
                        IngestionStageOutcome.SUCCESS);
                  else
                    ingestion.recordProcessingStage(
                        retained.rawId(),
                        IngestionStageKind.ENRICHED,
                        IngestionStageOutcome.FAILED,
                        new com.goldys.platform.ingestion.port.ConnectorFetchException(
                            "PDF_ENRICHMENT_INCOMPLETE",
                            "PDF enrichment declined; see this raw record's invoice ingest flags"));
                  if (!enriched)
                    ingestion.recordQualification(
                        retained.rawId(),
                        "PDF_ENRICHMENT_INCOMPLETE",
                        "PDF retained but enrichment did not complete. Review invoice flags before retrying.");
                  return new SftpDeliveryRecovery.ProcessingResult(
                      0, 0, List.of(), enriched ? null : "PDF_ENRICHMENT_INCOMPLETE");
                } catch (RuntimeException failure) {
                  ingestion.recordProcessingStage(
                      retained.rawId(),
                      IngestionStageKind.ENRICHED,
                      IngestionStageOutcome.FAILED,
                      failure);
                  throw failure;
                }
              },
              () -> drop.markProcessed(file.path()));
      switch (outcome) {
        case COMPLETE -> ingestion.recordSftpProcessed(pollId);
        case DEFERRED -> ingestion.recordSftpDeferred(pollId);
        case HELD ->
            ingestion.recordSftpPollNote(
                pollId,
                "SFTP_DELIVERY_HELD",
                "SFTP delivery retained and held for review; see the delivery recovery evidence");
        case FAILED -> recordPollFailure(pollId, "SFTP_PROCESSING_INCOMPLETE");
      }
    } catch (RuntimeException failure) {
      recordPollFailure(pollId, failureType, failure);
    }
  }
}
