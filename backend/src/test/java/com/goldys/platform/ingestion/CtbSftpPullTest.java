package com.goldys.platform.ingestion;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.connectors.ctb.CtInvoiceCsvIngestService;
import com.goldys.platform.connectors.ctb.InvoicePdfEnrichmentService;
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
  @Mock SftpDeliveryRecovery recovery;

  @Test
  void listFailureIsDurableAndPollClosesWithoutLeakingTransportDetails() {
    UUID poll = UUID.randomUUID();
    when(ingestion.startSftpPoll(any())).thenReturn(poll);
    when(drop.list()).thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery).pull();
    verify(ingestion)
        .recordSftpPollFailure(eq(poll), eq("SFTP_LIST_FAILED"), any(IllegalStateException.class));
    verify(ingestion).completeSftpPoll(poll);
  }

  @Test
  void ordinaryManualPollCannotBypassRecoveryAndIndependentFilesContinue() {
    UUID poll = UUID.randomUUID();
    when(ingestion.startSftpPoll(any())).thenReturn(poll);
    var held = new SftpDrop.SftpFile("held.csv", "held.csv");
    var good = new SftpDrop.SftpFile("good.csv", "good.csv");
    when(drop.list()).thenReturn(List.of(held, good));
    when(drop.download(any())).thenReturn(new byte[] {1});
    when(recovery.processDelivery(eq(poll), eq("sftp:held.csv"), eq(true), any(), any(), any()))
        .thenReturn(SftpDeliveryRecovery.Outcome.DEFERRED);
    when(recovery.processDelivery(eq(poll), eq("sftp:good.csv"), eq(true), any(), any(), any()))
        .thenReturn(SftpDeliveryRecovery.Outcome.COMPLETE);
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery).pullNow();
    verify(ingestion).recordSftpDeferred(poll);
    verify(ingestion).recordSftpProcessed(poll);
    verifyNoInteractions(csvIngest);
  }

  @Test
  void downloadFailureDoesNotPreventOtherDeliveryAdmission() {
    UUID poll = UUID.randomUUID();
    when(ingestion.startSftpPoll(any())).thenReturn(poll);
    when(drop.list())
        .thenReturn(
            List.of(
                new SftpDrop.SftpFile("bad.csv", "bad.csv"),
                new SftpDrop.SftpFile("next.csv", "next.csv")));
    when(drop.download("bad.csv")).thenThrow(new IllegalStateException("PRIVATE_SOURCE_MARKER"));
    when(drop.download("next.csv")).thenReturn(new byte[] {2});
    when(recovery.processDelivery(eq(poll), eq("sftp:next.csv"), eq(true), any(), any(), any()))
        .thenReturn(SftpDeliveryRecovery.Outcome.HELD);
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery).pull();
    verify(ingestion)
        .recordSftpPollFailure(
            eq(poll), eq("SFTP_DOWNLOAD_FAILED"), any(IllegalStateException.class));
    verify(ingestion).recordSftpPollNote(eq(poll), eq("SFTP_DELIVERY_HELD"), anyString());
    verify(ingestion, never()).recordSftpPollFailure(poll, "SFTP_PROCESSING_INCOMPLETE");
    verify(ingestion).completeSftpPoll(poll);
  }

  @Test
  void parkedUnchangedDeliveryIsDeferredWithoutDownloadWhileChangedFileIsAdmitted() {
    UUID poll = UUID.randomUUID();
    when(ingestion.startSftpPoll(any())).thenReturn(poll);
    when(drop.list())
        .thenReturn(
            List.of(
                new SftpDrop.SftpFile("held.csv", "held.csv", 10),
                new SftpDrop.SftpFile("changed.csv", "changed.csv", 11)));
    when(recovery.parkedWithoutRetry("sftp:held.csv", 10)).thenReturn(true);
    when(recovery.parkedWithoutRetry("sftp:changed.csv", 11)).thenReturn(false);
    when(drop.download("changed.csv")).thenReturn(new byte[] {3});
    when(recovery.processDelivery(eq(poll), eq("sftp:changed.csv"), eq(true), any(), any(), any()))
        .thenReturn(SftpDeliveryRecovery.Outcome.FAILED);
    new CtbSftpPull(drop, ingestion, csvIngest, pdfEnrichment, recovery).pull();
    verify(drop, never()).download("held.csv");
    verify(ingestion).recordSftpDeferred(poll);
    verify(ingestion).recordSftpPollFailure(poll, "SFTP_PROCESSING_INCOMPLETE");
    verify(ingestion).completeSftpPoll(poll);
  }
}
