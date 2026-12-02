package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalInvoiceRelationshipPreview;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Bounded retained-CSV review only. No apply, source fetching or canonical mutation. */
@Service
public class InvoiceRelationshipPreview {
  private final RawLedgerQuery raw;
  private final CtInvoiceCsvParser parser;
  private final CanonicalInvoiceRelationshipPreview canonical;

  public InvoiceRelationshipPreview(
      RawLedgerQuery raw,
      CtInvoiceCsvParser parser,
      CanonicalInvoiceRelationshipPreview canonical) {
    this.raw = raw;
    this.parser = parser;
    this.canonical = canonical;
  }

  public record Selection(UUID rawRecordId, String payloadSha256) {}

  public record Result(
      UUID rawRecordId,
      String payloadSha256,
      String plannerVersion,
      CanonicalInvoiceRelationshipPreview.Preview preview) {}

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Result preview(Selection selection) {
    if (selection == null
        || selection.rawRecordId() == null
        || selection.payloadSha256() == null
        || !selection.payloadSha256().matches("[0-9a-f]{64}"))
      throw new IllegalArgumentException("Expected an explicit raw ID and lowercase SHA-256");
    var payload = raw.invoiceCsv(selection.rawRecordId());
    String digest;
    try {
      digest =
          HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(payload.bytes()));
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
    if (!digest.equals(selection.payloadSha256()))
      throw new IllegalArgumentException("Retained CSV checksum differs");
    var parsed = parser.parse(payload.bytes());
    if (!parsed.unknownColumns().isEmpty())
      throw new IllegalArgumentException("Unknown source columns require review");
    if (parsed.invoices().isEmpty()
        || parsed.invoices().size() > 100
        || parsed.invoices().stream().mapToInt(i -> i.lines().size()).sum() > 1000)
      throw new IllegalArgumentException("Preview requires 1–100 invoices and at most 1000 lines");
    var inputs =
        parsed.invoices().stream()
            .map(
                i ->
                    new CanonicalInvoiceRelationshipPreview.Input(
                        CtbInvoiceInputs.header(i, payload.id()),
                        CtbInvoiceInputs.lines(i, payload.id())))
            .toList();
    return new Result(payload.id(), digest, "invoice-relationship-v1", canonical.preview(inputs));
  }
}
