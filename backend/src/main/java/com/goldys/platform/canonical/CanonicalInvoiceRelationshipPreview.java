package com.goldys.platform.canonical;

import jakarta.persistence.EntityManager;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Conservative structural-only preview. This facade has no persistence operation. */
@Service
public class CanonicalInvoiceRelationshipPreview {
  private final EntityManager entities;
  private final CanonicalInvoiceLineRepository lines;
  private final JdbcTemplate jdbc;

  public CanonicalInvoiceRelationshipPreview(
      EntityManager entities, CanonicalInvoiceLineRepository lines, JdbcTemplate jdbc) {
    this.entities = entities;
    this.lines = lines;
    this.jdbc = jdbc;
  }

  public record Input(InvoiceInput header, List<InvoiceLineInput> lines) {
    public Input {
      lines = List.copyOf(lines);
    }
  }

  public enum Status {
    UNCHANGED,
    RELATIONSHIP_ONLY,
    HELD
  }

  public record LineRelationship(
      UUID versionId, UUID logicalId, String proposedSourceRef, UUID proposedParentId) {}

  public record Decision(
      String invoiceNumber,
      String incomingSupplierRef,
      Status status,
      String reason,
      UUID headerVersionId,
      UUID logicalId,
      String proposedSourceRef,
      UUID proposedSupplierId,
      String proposedSupplierRef,
      List<LineRelationship> lines) {
    public Decision {
      lines = List.copyOf(lines);
    }
  }

  public record Preview(
      String baselineSha256, String relationshipSha256, List<Decision> decisions) {
    public Preview {
      decisions = List.copyOf(decisions);
    }

    public long unchangedCount() {
      return decisions.stream().filter(d -> d.status() == Status.UNCHANGED).count();
    }

    public long relationshipOnlyCount() {
      return decisions.stream().filter(d -> d.status() == Status.RELATIONSHIP_ONLY).count();
    }

    public long heldCount() {
      return decisions.stream().filter(d -> d.status() == Status.HELD).count();
    }
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Preview preview(List<Input> inputs) {
    if (inputs.isEmpty()
        || inputs.size() > 100
        || inputs.stream().mapToInt(i -> i.lines().size()).sum() > 1000)
      throw new IllegalArgumentException("Preview requires 1–100 invoices and at most 1000 lines");
    if (inputs.stream().anyMatch(i -> !"CTB".equals(i.header().sourceSystem())))
      throw new IllegalArgumentException("Preview requires CTB inputs");
    var numbers = inputs.stream().map(i -> i.header().invoiceNumber()).distinct().sorted().toList();
    var refs = inputs.stream().map(i -> supplierRef(i.header())).distinct().sorted().toList();
    String digest = digest(numbers, refs);
    var decisions =
        inputs.stream()
            .map(this::review)
            .sorted(
                Comparator.comparing(Decision::invoiceNumber)
                    .thenComparing(Decision::incomingSupplierRef)
                    .thenComparing(Decision::reason))
            .toList();
    return new Preview(
        digest, sha256(json(List.of("invoice-relationship-v1", decisions))), decisions);
  }

  private Decision review(Input input) {
    InvoiceInput h = input.header();
    if (h.invoiceNumber() == null
        || h.invoiceNumber().isBlank()
        || h.invoiceNumber().trim().equalsIgnoreCase("unknown"))
      return held(h, "INVALID_SOURCE_IDENTITY");
    String supplierRef = supplierRef(h);
    String scoped = supplierRef + "::" + h.invoiceNumber();
    var suppliers =
        entities
            .createQuery(
                "select s from CanonicalSupplier s where s.sourceSystem='CTB' and s.sourceRecordRef=:ref and s.supersededAt is null",
                CanonicalSupplier.class)
            .setParameter("ref", supplierRef)
            .getResultList();
    if (suppliers.size() != 1
        || !suppliers
            .getFirst()
            .sameFact(
                new SupplierInput("CTB", h.supplierCode(), h.supplierName(), h.rawRecordId())))
      return held(h, "MISSING_OR_CHANGED_SUPPLIER_BASELINE");
    var headers =
        entities
            .createQuery(
                "select i from CanonicalInvoice i where i.invoiceNumber=:number and i.supersededAt is null",
                CanonicalInvoice.class)
            .setParameter("number", h.invoiceNumber())
            .getResultList();
    if (headers.size() != 1 || !"CTB".equals(headers.getFirst().sourceSystem()))
      return held(h, "MISSING_OR_AMBIGUOUS_HEADER_BASELINE");
    var current = headers.stream().filter(i -> i.sourceRecordRef().equals(scoped)).findFirst();
    var legacy =
        headers.stream().filter(i -> i.sourceRecordRef().equals(h.invoiceNumber())).findFirst();
    Optional<CanonicalInvoice> matching;
    try {
      matching = InvoiceHeaderSelection.matchingLegacy(current, legacy, h);
    } catch (InvoiceIdentityWithheldException e) {
      return held(h, "AMBIGUOUS_HEADER_IDENTITY");
    }
    var selected = current.or(() -> matching);
    if (selected.isEmpty() || !selected.get().sameFact(h)) return held(h, "HEADER_FIELDS_DIFFER");
    CanonicalInvoice header = selected.get();
    var supplier = suppliers.getFirst();
    var identity =
        new InvoiceIdentity(
            header.logicalEntityId(), scoped, supplier.logicalEntityId(), supplierRef);
    var allLines =
        lines.findCurrentByInvoiceNumber(h.invoiceNumber()).stream()
            .sorted(Comparator.comparing(l -> l.id().toString()))
            .toList();
    if (allLines.isEmpty()
        || allLines.size() > 5000
        || allLines.stream()
            .anyMatch(
                l ->
                    !"CTB".equals(l.sourceSystem())
                        || "PDF".equals(l.origin())
                        || (l.invoiceLogicalId() != null
                            && !l.invoiceLogicalId().equals(header.logicalEntityId()))))
      return held(h, "MISSING_OR_UNSUPPORTED_LINE_BASELINE");
    var prepared = input.lines().stream().map(l -> l.forInvoice(identity)).toList();
    if (prepared.stream()
        .anyMatch(
            l ->
                allLines.stream().filter(old -> old.sameCsvContent(l)).count() > 1
                    && allLines.stream()
                        .noneMatch(
                            old ->
                                old.sameCsvContent(l)
                                    && old.sourceRecordRef().equals(l.sourceRecordRef()))))
      return held(h, "AMBIGUOUS_LINE_OCCURRENCES");
    Map<InvoiceLineInput, CanonicalInvoiceLine> matches;
    try {
      matches =
          InvoiceCsvRevision.match(
              allLines, prepared, false, header.amountExTax(), h.amountExTax());
    } catch (InvoiceRevisionWithheldException e) {
      return held(h, "LINE_FIELDS_DIFFER");
    }
    if (prepared.isEmpty()
        || matches.size() != prepared.size()
        || prepared.stream()
            .anyMatch(
                l ->
                    !matches.get(l).sameCsvContent(l)
                        || !matches.get(l).invoiceDate().equals(l.invoiceDate())))
      return held(h, "LINE_FIELDS_DIFFER");
    var proposals =
        prepared.stream()
            .map(
                l ->
                    new LineRelationship(
                        matches.get(l).id(),
                        matches.get(l).logicalEntityId(),
                        l.sourceRecordRef(),
                        header.logicalEntityId()))
            .sorted(Comparator.comparing(p -> p.versionId().toString()))
            .toList();
    boolean unchanged =
        header.sourceRecordRef().equals(scoped)
            && Objects.equals(header.supplierLogicalId(), supplier.logicalEntityId())
            && Objects.equals(header.supplierSourceRef(), supplierRef)
            && prepared.stream()
                .allMatch(
                    l ->
                        Objects.equals(matches.get(l).invoiceLogicalId(), header.logicalEntityId())
                            && matches.get(l).sourceRecordRef().equals(l.sourceRecordRef()));
    return new Decision(
        h.invoiceNumber(),
        supplierRef,
        unchanged ? Status.UNCHANGED : Status.RELATIONSHIP_ONLY,
        "ALL_PERSISTED_FINANCIAL_FIELDS_PRESERVED",
        header.id(),
        header.logicalEntityId(),
        scoped,
        supplier.logicalEntityId(),
        supplierRef,
        proposals);
  }

  private static String supplierRef(InvoiceInput h) {
    return CanonicalSupplierService.sourceRefFor(
        new SupplierInput(h.sourceSystem(), h.supplierCode(), h.supplierName(), h.rawRecordId()));
  }

  private static Decision held(InvoiceInput h, String reason) {
    return new Decision(
        h.invoiceNumber(),
        supplierRef(h),
        Status.HELD,
        reason,
        null,
        null,
        null,
        null,
        null,
        List.of());
  }

  private String digest(List<String> numbers, List<String> refs) {
    String placeholders = String.join(",", Collections.nCopies(numbers.size(), "?"));
    String supplierPlaceholders = String.join(",", Collections.nCopies(refs.size(), "?"));
    var parameters = new ArrayList<Object>(numbers);
    String headers =
        snapshot("canonical_invoice", "invoice_number in (" + placeholders + ")", parameters);
    String detail =
        snapshot("canonical_invoice_line", "invoice_number in (" + placeholders + ")", parameters);
    var supplierParameters = new ArrayList<Object>(refs);
    supplierParameters.addAll(numbers);
    String suppliers =
        snapshot(
            "canonical_supplier",
            "source_record_ref in ("
                + supplierPlaceholders
                + ") or logical_entity_id in(select supplier_logical_id from canonical_invoice where invoice_number in ("
                + placeholders
                + ") and superseded_at is null)",
            supplierParameters);
    return sha256(
        json(List.of("invoice-relationship-v1", numbers, refs, headers, detail, suppliers)));
  }

  private String snapshot(String table, String predicate, List<Object> parameters) {
    // All persisted columns (including nulls, timestamps and enrichment) bind the review snapshot.
    String rows =
        jdbc.queryForObject(
            "select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]'::jsonb)::text from "
                + table
                + " t where superseded_at is null and ("
                + predicate
                + ")",
            String.class,
            parameters.toArray());
    if (rows.length() > 5_000_000)
      throw new IllegalArgumentException("Baseline exceeds local preview bound");
    return rows;
  }

  private static String json(Object value) {
    try {
      return new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(value);
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
      throw new IllegalStateException("Cannot serialize preview digest", e);
    }
  }

  private static String sha256(String text) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
