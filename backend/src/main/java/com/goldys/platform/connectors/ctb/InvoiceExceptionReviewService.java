package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.*;
import com.goldys.platform.canonical.CanonicalInvoiceQuery;
import com.goldys.platform.canonical.InvoicePdfLinkService;
import com.goldys.platform.ingestion.*;
import com.goldys.platform.ingestion.port.DocumentTextExtractor;
import com.goldys.platform.semantic.InvoiceIngestFlagView;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class InvoiceExceptionReviewService {
  private static final ResourceKey REVIEW = new ResourceKey("invoice.review");
  private static final Set<InvoiceIngestFlagType> RETRYABLE =
      Set.of(
          InvoiceIngestFlagType.LLM_EXTRACTION_FAILED, InvoiceIngestFlagType.PDF_UNPARSEABLE,
          InvoiceIngestFlagType.SCANNED_PDF, InvoiceIngestFlagType.PDF_ONLY_LINE);
  private final InvoiceIngestFlagRepository flags;
  private final PermissionService permissions;
  private final CanonicalInvoiceQuery invoices;
  private final InvoicePdfLinkService links;
  private final RawLedgerQuery raw;
  private final IngestionService ingestion;
  private final DocumentTextExtractor text;
  private final LlmInvoicePdfExtractor llm;
  private final InvoicePdfEnrichmentService enrichment;
  private final ObjectMapper mapper;
  private final JdbcTemplate jdbc;
  private final TransactionTemplate transaction;

  public InvoiceExceptionReviewService(
      InvoiceIngestFlagRepository flags,
      PermissionService permissions,
      CanonicalInvoiceQuery invoices,
      InvoicePdfLinkService links,
      RawLedgerQuery raw,
      IngestionService ingestion,
      DocumentTextExtractor text,
      LlmInvoicePdfExtractor llm,
      InvoicePdfEnrichmentService enrichment,
      ObjectMapper mapper,
      JdbcTemplate jdbc,
      org.springframework.transaction.PlatformTransactionManager transactions) {
    this.flags = flags;
    this.permissions = permissions;
    this.invoices = invoices;
    this.links = links;
    this.raw = raw;
    this.ingestion = ingestion;
    this.text = text;
    this.llm = llm;
    this.enrichment = enrichment;
    this.mapper = mapper;
    this.jdbc = jdbc;
    this.transaction = new TransactionTemplate(transactions);
  }

  public Detail detail(UserRole role, UUID id) {
    authorize(role, PermissionAction.READ);
    InvoiceIngestFlag flag = flag(id);
    UUID invoiceId = invoiceId(flag);
    boolean sourceAccess =
        permissions.isAllowed(role, new ResourceKey("connectors"), PermissionAction.READ);
    List<InvoicePdfLinkService.Document> documents =
        sourceAccess ? documents(flag, invoiceId) : List.of();
    return new Detail(
        InvoiceIngestFlagService.toView(flag),
        invoiceId,
        documents,
        flag.resolvedAt() == null
            && flag.acceptedAt() == null
            && permissions.isAllowed(role, REVIEW, PermissionAction.WRITE),
        flag.resolvedAt() == null
            && RETRYABLE.contains(flag.flagType())
            && !documents.isEmpty()
            && currentPdf(flag, invoiceId)
            && llm.available()
            && permissions.isAllowed(role, REVIEW, PermissionAction.WRITE)
            && permissions.isAllowed(role, new ResourceKey("connectors"), PermissionAction.WRITE),
        sourceAccess);
  }

  public void accept(UserRole role, UUID actor, UUID id, String reason) {
    authorize(role, PermissionAction.WRITE);
    String explanation = reason(reason);
    Objects.requireNonNull(actor, "Authenticated reviewer required");
    InvoiceIngestFlag flag = flag(id);
    if (flag.resolvedAt() != null || flag.acceptedAt() != null)
      throw new IllegalArgumentException(
          "This check has already been resolved or accepted. Refresh it.");
    UUID receipt = receipt(actor, id, null, explanation, "ACCEPT_EXCEPTION");
    int changed =
        jdbc.update(
            "update invoice_ingest_flag set accepted_at=current_timestamp, accepted_by=?, acceptance_reason=?, acceptance_raw_id=? where id=? and resolved_at is null and accepted_at is null",
            actor,
            explanation,
            receipt,
            id);
    if (changed != 1)
      throw new IllegalArgumentException("The check changed during review. Refresh it.");
  }

  public RetryResult retry(UserRole role, UUID actor, UUID id, UUID documentId, String reason) {
    authorize(role, PermissionAction.WRITE);
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.WRITE);
    Objects.requireNonNull(actor, "Authenticated reviewer required");
    String explanation = reason(reason);
    InvoiceIngestFlag flag = flag(id);
    if (flag.resolvedAt() != null || !RETRYABLE.contains(flag.flagType()))
      throw new IllegalArgumentException("This check does not support extraction retry");
    UUID invoiceId = invoiceId(flag);
    if (!currentPdf(flag, invoiceId))
      throw new IllegalArgumentException("Only the invoice’s current PDF can be retried");
    var document =
        documents(flag, invoiceId).stream()
            .filter(d -> d.documentId().equals(documentId))
            .findFirst()
            .orElseThrow(
                () ->
                    new IllegalArgumentException("Select a retained PDF belonging to this check"));
    UUID receipt = receipt(actor, id, documentId, explanation, "RETRY_LLM_EXTRACTION");
    try {
      boolean applied =
          Boolean.TRUE.equals(
              transaction.execute(
                  status -> {
                    Boolean locked =
                        jdbc.queryForObject(
                            "select pg_try_advisory_xact_lock(hashtextextended(?, 0))",
                            Boolean.class,
                            "invoice-review:" + documentId);
                    if (!Boolean.TRUE.equals(locked))
                      throw new IllegalArgumentException("This PDF is already being retried");
                    var payload = raw.invoicePdf(documentId);
                    if (payload.bytes().length > 20_000_000)
                      throw new IllegalArgumentException("PDF exceeds the 20 MB review limit");
                    String extracted = text.extractText(payload.bytes(), "application/pdf");
                    if (extracted == null || extracted.isBlank()) return false;
                    var parsed = HybridInvoicePdfExtractor.sanitize(llm.extractFresh(extracted));
                    return enrichment.enrichSelectedInvoice(
                        invoiceId, document.filename(), documentId, parsed, extracted);
                  }));
      ingestion.recordProcessingStage(
          receipt,
          IngestionStageKind.ENRICHED,
          applied ? IngestionStageOutcome.SUCCESS : IngestionStageOutcome.FAILED);
      return new RetryResult(
          applied,
          applied
              ? "Extraction completed. Remaining checks still require review."
              : "Extraction did not resolve this document. Inspect the original PDF and remaining checks.");
    } catch (RuntimeException failure) {
      ingestion.recordProcessingStage(
          receipt, IngestionStageKind.ENRICHED, IngestionStageOutcome.FAILED, failure);
      throw failure;
    }
  }

  private void authorize(UserRole role, PermissionAction action) {
    permissions.require(role, new ResourceKey("inventory.cost"), PermissionAction.READ);
    permissions.require(role, REVIEW, action);
  }

  private InvoiceIngestFlag flag(UUID id) {
    return flags
        .findById(id)
        .orElseThrow(() -> new NoSuchElementException("Invoice check not found"));
  }

  private UUID invoiceId(InvoiceIngestFlag flag) {
    if (flag.pdfFilename() != null) {
      var match = invoices.uniqueCurrentInvoiceForPdfFilename(flag.pdfFilename());
      if (match.isPresent() && Objects.equals(match.get().invoiceNumber(), flag.invoiceNumber()))
        return match.get().invoiceId();
    }
    if (flag.invoiceNumber() == null || invoices.hasAmbiguousInvoiceNumber(flag.invoiceNumber()))
      return null;
    return invoices.invoiceLogicalIdForInvoiceNumber(flag.invoiceNumber()).orElse(null);
  }

  private boolean currentPdf(InvoiceIngestFlag flag, UUID invoiceId) {
    return invoiceId != null
        && flag.pdfFilename() != null
        && invoices
            .currentInvoice(invoiceId)
            .filter(invoice -> flag.pdfFilename().equals(invoice.pdfFilename()))
            .isPresent();
  }

  private List<InvoicePdfLinkService.Document> documents(InvoiceIngestFlag flag, UUID invoiceId) {
    if (invoiceId == null || flag.pdfFilename() == null) return List.of();
    return links.documents(invoiceId).stream()
        .filter(d -> flag.pdfFilename().equals(d.filename()))
        .toList();
  }

  private UUID receipt(UUID actor, UUID flag, UUID document, String reason, String action) {
    byte[] bytes;
    try {
      bytes = mapper.writeValueAsBytes(new Decision(actor, flag, document, reason, action));
    } catch (Exception failure) {
      throw new IllegalStateException("Could not retain review decision", failure);
    }
    if (action.equals("ACCEPT_EXCEPTION"))
      return ingestion.ingestPush(
          "MANUAL",
          "invoice-exception-review",
          FetchMethod.MANUAL,
          "application/json",
          bytes,
          "UTF-8",
          "invoice-exception-review");
    return ingestion.ingestPushForProcessing(
        "MANUAL",
        "invoice-extraction-retry",
        FetchMethod.MANUAL,
        "application/json",
        bytes,
        "UTF-8",
        "invoice-extraction-retry");
  }

  private static String reason(String reason) {
    if (reason == null || reason.isBlank() || reason.length() > 2000)
      throw new IllegalArgumentException("Give a review reason of 1 to 2000 characters");
    return reason.trim();
  }

  public record Detail(
      InvoiceIngestFlagView flag,
      UUID invoiceId,
      List<InvoicePdfLinkService.Document> documents,
      boolean canAccept,
      boolean canRetry,
      boolean sourceAccess) {}

  public record RetryResult(boolean applied, String message) {}

  private record Decision(UUID actor, UUID flagId, UUID documentId, String reason, String action) {}
}
