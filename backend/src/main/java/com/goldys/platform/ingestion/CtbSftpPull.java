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

  public CtbSftpPull(
      SftpDrop drop,
      IngestionService ingestion,
      CtInvoiceCsvIngestService csvIngest,
      InvoicePdfEnrichmentService pdfEnrichment) {
    this.drop = drop;
    this.ingestion = ingestion;
    this.csvIngest = csvIngest;
    this.pdfEnrichment = pdfEnrichment;
  }

  @Scheduled(
      cron = "${ctb.sftp.cron:0 */15 * * * *}",
      zone = "${app.venue.timezone:Australia/Melbourne}")
  public void pull() {
    pull(false);
  }

  public void pullNow() {
    pull(true);
  }

  private synchronized void pull(boolean forceRetry) {
    UUID pollId = ingestion.startSftpPoll();
    try {
      List<SftpDrop.SftpFile> files = drop.list();
      for (SftpDrop.SftpFile file : files) {
        if (file.filename().toLowerCase().endsWith(".csv")) {
          process(file, forceRetry, pollId);
        }
      }
      for (SftpDrop.SftpFile file : files) {
        if (!file.filename().toLowerCase().endsWith(".csv")) {
          process(file, forceRetry, pollId);
        }
      }
    } catch (RuntimeException e) {
      // list() itself failed (e.g. unreachable host); surface it without killing the task thread.
      recordPollFailure(pollId, "SFTP_LIST_FAILED");
    } finally {
      ingestion.completeSftpPoll(pollId);
    }
  }

  private void recordPollFailure(UUID id, String type) {
    ingestion.recordSftpPollFailure(id, type);
    log.warn("SFTP poll {} failed: {}", id, type);
  }

  private void process(SftpDrop.SftpFile file, boolean forceRetry, UUID pollId) {
    String failureType = "SFTP_DOWNLOAD_FAILED";
    try {
      byte[] bytes = drop.download(file.path());
      ingestion.recordSftpAcquired(pollId);
      String deliveryRef = "sftp:" + file.path();
      failureType = "SFTP_RETRY_CHECK_FAILED";
      if (!forceRetry && ingestion.deferSftpRetry(deliveryRef, bytes)) {
        return;
      }
      failureType = "SFTP_PROCESSING_FAILED";
      if (file.filename().toLowerCase().endsWith(".csv")) {
        csvIngest.ingest(bytes, deliveryRef);
      } else {
        UUID rawId =
            ingestion.ingestPush(
                "CTB",
                "ctb-invoice-pdf",
                FetchMethod.FILE_EXPORT,
                "application/pdf",
                bytes,
                null,
                "ctb-sftp",
                deliveryRef);
        try {
          boolean enriched = pdfEnrichment.enrich(bytes, file.filename(), rawId);
          ingestion.recordStage(
              rawId,
              IngestionStageKind.ENRICHED,
              enriched ? IngestionStageOutcome.SUCCESS : IngestionStageOutcome.FAILED);
          if (!enriched) {
            ingestion.recordQualification(
                rawId,
                "PDF_ENRICHMENT_INCOMPLETE",
                "PDF retained but enrichment did not complete. Review invoice flags before retrying.");
            recordPollFailure(pollId, "SFTP_PROCESSING_INCOMPLETE");
            return;
          }
        } catch (RuntimeException e) {
          ingestion.recordStage(rawId, IngestionStageKind.ENRICHED, IngestionStageOutcome.FAILED);
          throw e;
        }
      }
      log.info("SFTP drop processed {}", file.filename());
      failureType = "SFTP_MARK_PROCESSED_FAILED";
      drop.markProcessed(file.path());
    } catch (RuntimeException e) {
      // Keep pulling the rest; a single bad file must not stop the poll. If markProcessed failed
      // after a successful ingest, the file stays and is re-processed next tick (idempotent).
      recordPollFailure(pollId, failureType);
    }
  }
}
