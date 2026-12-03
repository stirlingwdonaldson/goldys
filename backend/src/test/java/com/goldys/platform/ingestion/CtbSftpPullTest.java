package com.goldys.platform.ingestion;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.connectors.ctb.CtInvoiceCsvIngestService;
import com.goldys.platform.connectors.ctb.InvoicePdfEnrichmentService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CtbSftpPullTest {

  @Mock SftpDrop drop;
  @Mock IngestionService ingestion;
  @Mock CtInvoiceCsvIngestService csvIngest;
  @Mock InvoicePdfEnrichmentService pdfEnrichment;

  @Test
  void listFailureIsDurableAndPollClosesWithoutLeakingTransportDetails() {
    UUID pollId = UUID.randomUUID();
    when(ingestion.startSftpPoll()).thenReturn(pollId);
    when(drop.list()).thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment).pull();
    var order = org.mockito.Mockito.inOrder(ingestion, drop);
    order.verify(ingestion).startSftpPoll();
    order.verify(drop).list();
    order.verify(ingestion).recordSftpPollFailure(pollId, "SFTP_LIST_FAILED");
    order.verify(ingestion).completeSftpPoll(pollId);
  }

  @Test
  void failedDownloadAndArchiveDoNotBlockIndependentFilesAndAreDurable() {
    UUID pollId = UUID.randomUUID();
    when(ingestion.startSftpPoll()).thenReturn(pollId);
    var failed = new SftpDrop.SftpFile("in/fail.csv", "fail.csv");
    var archived = new SftpDrop.SftpFile("in/archive.csv", "archive.csv");
    var good = new SftpDrop.SftpFile("in/good.csv", "good.csv");
    when(drop.list()).thenReturn(List.of(failed, archived, good));
    when(drop.download(failed.path()))
        .thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    when(drop.download(archived.path())).thenReturn(new byte[] {1});
    when(drop.download(good.path())).thenReturn(new byte[] {2});
    doThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"))
        .when(drop)
        .markProcessed(archived.path());
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment).pull();
    verify(ingestion).recordSftpPollFailure(pollId, "SFTP_DOWNLOAD_FAILED");
    verify(ingestion).recordSftpPollFailure(pollId, "SFTP_MARK_PROCESSED_FAILED");
    verify(ingestion, org.mockito.Mockito.times(2)).recordSftpAcquired(pollId);
    verify(csvIngest).ingest(new byte[] {2}, "sftp:in/good.csv");
    verify(drop).markProcessed(good.path());
    verify(ingestion).completeSftpPoll(pollId);
  }

  @Test
  void retryLookupFailureIsDurableAndDoesNotArchiveTheDelivery() {
    UUID pollId = UUID.randomUUID();
    when(ingestion.startSftpPoll()).thenReturn(pollId);
    var file = new SftpDrop.SftpFile("in/retry.csv", "retry.csv");
    byte[] bytes = {3};
    when(drop.list()).thenReturn(List.of(file));
    when(drop.download(file.path())).thenReturn(bytes);
    when(ingestion.deferSftpRetry("sftp:in/retry.csv", bytes))
        .thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment).pull();
    verify(ingestion).recordSftpPollFailure(pollId, "SFTP_RETRY_CHECK_FAILED");
    verify(drop, never()).markProcessed(any());
    verify(ingestion).completeSftpPoll(pollId);
  }

  @Test
  void automaticCooldownDoesNotArchiveAndManualRetryBypassesIt() {
    var file = new SftpDrop.SftpFile("in/held.csv", "held.csv");
    byte[] bytes = {1};
    when(drop.list()).thenReturn(List.of(file));
    when(drop.download(file.path())).thenReturn(bytes);
    when(ingestion.deferSftpRetry("sftp:in/held.csv", bytes)).thenReturn(true);
    var pull = new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment);
    pull.pull();
    verify(csvIngest, never()).ingest(any(), any());
    verify(drop, never()).markProcessed(any());
    pull.pullNow();
    verify(csvIngest).ingest(bytes, "sftp:in/held.csv");
    verify(drop).markProcessed(file.path());
  }

  @Test
  void unsuccessfulPdfEnrichmentRemainsInTheDropAndMarksTheRunPartial() {
    var file = new SftpDrop.SftpFile("in/a.pdf", "a.pdf");
    byte[] bytes = {2};
    UUID raw = UUID.randomUUID();
    when(drop.list()).thenReturn(List.of(file));
    when(drop.download(file.path())).thenReturn(bytes);
    when(ingestion.ingestPush(any(), any(), any(), any(), any(), any(), any(), any()))
        .thenReturn(raw);
    when(pdfEnrichment.enrich(bytes, "a.pdf", raw)).thenReturn(false);
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment).pull();
    verify(drop, never()).markProcessed(file.path());
    verify(ingestion).recordStage(raw, IngestionStageKind.ENRICHED, IngestionStageOutcome.FAILED);
    verify(ingestion).recordQualification(eq(raw), eq("PDF_ENRICHMENT_INCOMPLETE"), any());
  }

  @Test
  void partiallyProcessedCsvRemainsAvailableAndDoesNotBlockOtherFiles() {
    var held = new SftpDrop.SftpFile("in/held.csv", "held.csv");
    var next = new SftpDrop.SftpFile("in/next.csv", "next.csv");
    byte[] partial = new byte[] {1};
    byte[] complete = new byte[] {2};
    when(drop.list()).thenReturn(List.of(held, next));
    when(drop.download(held.path())).thenReturn(partial);
    when(drop.download(next.path())).thenReturn(complete);
    doThrow(new ConnectorFetchException("INVOICE_REVISION_WITHHELD", "Invoice revision withheld"))
        .when(csvIngest)
        .ingest(partial, "sftp:in/held.csv");

    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment).pull();

    verify(csvIngest).ingest(complete, "sftp:in/next.csv");
    verify(drop, never()).markProcessed(held.path());
    verify(drop).markProcessed(next.path());
  }

  @Test
  void canonicalizesCsvsAndEnrichesPdfs() {
    SftpDrop.SftpFile csv = new SftpDrop.SftpFile("in/inv.csv", "inv.csv");
    SftpDrop.SftpFile pdf = new SftpDrop.SftpFile("in/bruno.pdf", "bruno.pdf");
    when(drop.list()).thenReturn(List.of(csv, pdf));
    when(drop.download("in/inv.csv")).thenReturn(new byte[] {1});
    when(drop.download("in/bruno.pdf")).thenReturn(new byte[] {2});
    UUID pdfRawId = UUID.randomUUID();
    when(ingestion.ingestPush(
            eq("CTB"),
            eq("ctb-invoice-pdf"),
            eq(FetchMethod.FILE_EXPORT),
            eq("application/pdf"),
            any(byte[].class),
            isNull(),
            eq("ctb-sftp"),
            eq("sftp:in/bruno.pdf")))
        .thenReturn(pdfRawId);

    when(pdfEnrichment.enrich(any(), eq("bruno.pdf"), eq(pdfRawId))).thenReturn(true);
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment).pull();

    verify(csvIngest).ingest(any(byte[].class), eq("sftp:in/inv.csv"));
    verify(pdfEnrichment).enrich(any(byte[].class), eq("bruno.pdf"), eq(pdfRawId));
    verify(ingestion)
        .ingestPush(
            eq("CTB"),
            eq("ctb-invoice-pdf"),
            eq(FetchMethod.FILE_EXPORT),
            eq("application/pdf"),
            any(byte[].class),
            isNull(),
            eq("ctb-sftp"),
            eq("sftp:in/bruno.pdf"));
    verify(drop).markProcessed("in/inv.csv");
    verify(drop).markProcessed("in/bruno.pdf");
  }
}
