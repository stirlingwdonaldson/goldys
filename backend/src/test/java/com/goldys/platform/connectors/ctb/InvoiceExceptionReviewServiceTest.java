package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.*;
import com.goldys.platform.canonical.*;
import com.goldys.platform.ingestion.*;
import com.goldys.platform.ingestion.port.DocumentTextExtractor;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

class InvoiceExceptionReviewServiceTest {
  final InvoiceIngestFlagRepository flags = mock(InvoiceIngestFlagRepository.class);
  final PermissionService permissions = mock(PermissionService.class);
  final CanonicalInvoiceQuery invoices = mock(CanonicalInvoiceQuery.class);
  final InvoicePdfLinkService links = mock(InvoicePdfLinkService.class);
  final RawLedgerQuery raw = mock(RawLedgerQuery.class);
  final IngestionService ingestion = mock(IngestionService.class);
  final DocumentTextExtractor text = mock(DocumentTextExtractor.class);
  final LlmInvoicePdfExtractor llm = mock(LlmInvoicePdfExtractor.class);
  final InvoicePdfEnrichmentService enrichment = mock(InvoicePdfEnrichmentService.class);
  final JdbcTemplate jdbc = mock(JdbcTemplate.class);
  final PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
  final InvoiceExceptionReviewService service =
      new InvoiceExceptionReviewService(
          flags,
          permissions,
          invoices,
          links,
          raw,
          ingestion,
          text,
          llm,
          enrichment,
          new ObjectMapper(),
          jdbc,
          transactions);
  final UserRole owner = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  final UUID actor = UUID.randomUUID(),
      document = UUID.randomUUID(),
      parent = UUID.randomUUID(),
      receipt = UUID.randomUUID();

  InvoiceIngestFlag flag() {
    var flag =
        InvoiceIngestFlag.create(
            InvoiceIngestFlagType.LLM_EXTRACTION_FAILED,
            "INV-1",
            "a.pdf",
            null,
            "Failure",
            Instant.now());
    when(flags.findById(flag.id())).thenReturn(Optional.of(flag));
    when(invoices.uniqueCurrentInvoiceForPdfFilename("a.pdf")).thenReturn(Optional.empty());
    when(invoices.invoiceLogicalIdForInvoiceNumber("INV-1")).thenReturn(Optional.of(parent));
    when(invoices.currentInvoice(parent))
        .thenReturn(
            Optional.of(
                new InvoiceMetadataView(
                    "Supplier",
                    "INV-1",
                    null,
                    null,
                    null,
                    null,
                    "a.pdf",
                    null,
                    null,
                    null,
                    parent,
                    null)));
    when(links.documents(parent))
        .thenReturn(List.of(new InvoicePdfLinkService.Document(document, "a.pdf", Instant.now())));
    return flag;
  }

  @Test
  void refusesHistoricalPdfRetryBeforeCallingTheModel() {
    var flag = flag();
    when(invoices.currentInvoice(parent))
        .thenReturn(
            Optional.of(
                new InvoiceMetadataView(
                    "Supplier",
                    "INV-1",
                    null,
                    null,
                    null,
                    null,
                    "new.pdf",
                    null,
                    null,
                    null,
                    parent,
                    null)));
    assertThatThrownBy(() -> service.retry(owner, actor, flag.id(), document, "Retry"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("current PDF");
    verifyNoInteractions(raw, text, llm, ingestion);
  }

  @Test
  void rejectsUnrelatedDocumentsBeforeReadingBytesOrCallingTheModel() {
    var flag = flag();
    assertThatThrownBy(() -> service.retry(owner, actor, flag.id(), UUID.randomUUID(), "Retry"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("belonging");
    verifyNoInteractions(raw, text, llm, ingestion);
  }

  @Test
  void deniesMutationBeforeLoadingSensitiveEvidence() {
    doThrow(new AccessDeniedException("Denied"))
        .when(permissions)
        .require(owner, new ResourceKey("invoice.review"), PermissionAction.WRITE);
    assertThatThrownBy(() -> service.retry(owner, actor, UUID.randomUUID(), document, "Retry"))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(flags, raw, text, llm, ingestion);
  }

  @Test
  void retainsFailedProcessingOutcomeWhenExtractionCannotBeApplied() {
    var flag = flag();
    when(transactions.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
    when(jdbc.queryForObject(anyString(), eq(Boolean.class), anyString())).thenReturn(true);
    when(raw.invoicePdf(document))
        .thenReturn(new RawLedgerQuery.RawPayload(document, new byte[] {1}));
    when(text.extractText(any(), eq("application/pdf"))).thenReturn("Invoice text");
    when(llm.extractFresh("Invoice text"))
        .thenReturn(new PdfExtractedInvoice("INV-1", List.of(), "Model unavailable"));
    when(ingestion.ingestPushForProcessing(
            anyString(), anyString(), any(), anyString(), any(), anyString(), anyString()))
        .thenReturn(receipt);
    var result = service.retry(owner, actor, flag.id(), document, "Retry model after recovery");
    assertThat(result.applied()).isFalse();
    verify(ingestion)
        .recordProcessingStage(receipt, IngestionStageKind.ENRICHED, IngestionStageOutcome.FAILED);
    verify(jdbc, never()).update(anyString(), any(Object[].class));
  }
}
