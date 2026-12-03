package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalInventoryQuery;
import com.goldys.platform.canonical.CanonicalInvoiceQuery;
import com.goldys.platform.canonical.EnrichedInvoiceLine;
import com.goldys.platform.canonical.InvoiceMetadataView;
import com.goldys.platform.canonical.InvoicePdfLinkService;
import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.LineGraphNode;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.NoSuchElementException;
import org.springframework.stereotype.Service;

@Service
public class InvoiceReportingService {

  private static final ResourceKey RESOURCE = new ResourceKey("inventory.cost");
  private static final int MAX_PAGE_SIZE = 200;

  private final CanonicalInvoiceQuery invoices;
  private final CanonicalInventoryQuery inventory;
  private final InvoicePdfLinkService pdfLinks;
  private final PermissionService permissions;

  public InvoiceReportingService(
      CanonicalInvoiceQuery invoices,
      CanonicalInventoryQuery inventory,
      InvoicePdfLinkService pdfLinks,
      PermissionService permissions) {
    this.invoices = invoices;
    this.inventory = inventory;
    this.pdfLinks = pdfLinks;
    this.permissions = permissions;
  }

  public DataPage<InvoiceSummary> list(
      UserRole role, String supplier, LocalDate from, LocalDate to, int page, int size) {
    return list(
        role,
        supplier,
        from,
        to,
        page,
        size,
        new com.goldys.platform.semantic.RecordSort("invoiceDate", "desc"));
  }

  public DataPage<InvoiceSummary> list(
      UserRole role,
      String supplier,
      LocalDate from,
      LocalDate to,
      int page,
      int size,
      com.goldys.platform.semantic.RecordSort sort) {
    permissions.require(role, RESOURCE, PermissionAction.READ);

    List<InvoiceSummary> summaries =
        invoices.currentInvoices().stream()
            .filter(
                i ->
                    supplier == null
                        || (i.supplierName() != null
                            && i.supplierName()
                                .toLowerCase(java.util.Locale.ROOT)
                                .contains(supplier.toLowerCase(java.util.Locale.ROOT))))
            .filter(i -> inRange(i.invoiceDate(), from, to))
            .map(i -> toSummary(i, "pdf".equals(sort.field())))
            .sorted(invoiceOrder(sort))
            .toList();

    int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    int safePage = Math.max(page, 0);
    int fromIndex = safePage * safeSize;
    List<InvoiceSummary> items =
        fromIndex < 0 || fromIndex >= summaries.size()
            ? List.of()
            : summaries.subList(fromIndex, Math.min(fromIndex + safeSize, summaries.size()));
    if (!"pdf".equals(sort.field())) items = items.stream().map(this::withPdf).toList();
    return new DataPage<>(items, summaries.size(), safePage, safeSize);
  }

  private Comparator<InvoiceSummary> invoiceOrder(com.goldys.platform.semantic.RecordSort sort) {
    Comparator<InvoiceSummary> comparator =
        switch (sort.field()) {
          case "supplierName" -> sort.comparing(InvoiceSummary::supplierName);
          case "invoiceNumber" -> sort.comparing(InvoiceSummary::invoiceNumber);
          case "invoiceDate" -> sort.comparing(InvoiceSummary::invoiceDate);
          case "dueDate" -> sort.comparing(InvoiceSummary::dueDate);
          case "totalAmount" -> sort.comparing(InvoiceSummary::totalAmount);
          case "purchaseNumber" -> sort.comparing(InvoiceSummary::purchaseNumber);
          case "pdf" -> sort.comparing(InvoiceSummary::hasPdf);
          default -> throw new IllegalArgumentException("Unsupported invoice sort");
        };
    return comparator.thenComparing(
        InvoiceSummary::invoiceId, Comparator.nullsLast(Comparator.naturalOrder()));
  }

  public InvoiceDetail detail(UserRole role, String invoiceNumber) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    invoices.requireUnambiguousNumber(invoiceNumber);
    java.util.UUID id =
        invoices
            .invoiceLogicalIdForInvoiceNumber(invoiceNumber)
            .orElseThrow(() -> new NoSuchElementException("Unknown invoice"));
    return detailById(role, id);
  }

  public InvoiceDetail detailById(UserRole role, java.util.UUID id) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    InvoiceMetadataView header =
        invoices
            .currentInvoice(id)
            .orElseThrow(() -> new NoSuchElementException("Unknown invoice"));
    List<LineGraphNode> lines =
        inventory.enrichedLinesForInvoice(id).stream()
            .sorted(
                Comparator.comparing(
                    EnrichedInvoiceLine::lineTotal,
                    Comparator.nullsLast(Comparator.reverseOrder())))
            .map(
                l ->
                    new LineGraphNode(
                        l.productNameKey(),
                        l.stockCode(),
                        l.quantity(),
                        l.unitCost(),
                        l.lineTotal(),
                        l.uom(),
                        l.lineTotalIncTax(),
                        l.lineGstAmount(),
                        l.lineTaxRate(),
                        l.incGst()))
            .toList();
    String status = pdfLinks.status(id);
    BigDecimal lineSubtotal =
        lines.stream()
            .map(LineGraphNode::lineTotal)
            .filter(java.util.Objects::nonNull)
            .reduce(BigDecimal::add)
            .orElse(null);
    BigDecimal difference =
        header.amountExTax() == null || lineSubtotal == null
            ? null
            : header.amountExTax().subtract(lineSubtotal);
    List<String> notices = new java.util.ArrayList<>();
    notices.add("Known ex-tax invoice-line subtotal; external export coverage is unverified");
    if (lines.isEmpty())
      notices.add(
          "Incomplete: no attributed line detail; header amount is separate source evidence");
    if (lines.stream().anyMatch(l -> l.lineTotal() == null))
      notices.add("Incomplete: some attributed invoice lines have no recorded amount");
    if (difference != null && difference.abs().compareTo(new BigDecimal("0.02")) > 0)
      notices.add("Unreconciled: known lines differ from the source ex-tax header amount");
    boolean ambiguous = invoices.hasAmbiguousInvoiceNumber(header.invoiceNumber());
    if (ambiguous)
      notices.add("Number-only ingestion flags are unscoped because this invoice number is shared");
    if (!"AVAILABLE".equals(status))
      notices.add(
          "PDF relationship "
              + status.toLowerCase(java.util.Locale.ROOT)
              + "; this does not establish that no source document exists");
    return new InvoiceDetail(
        header.supplierName(),
        header.invoiceNumber(),
        header.invoiceDate(),
        header.dueDate(),
        header.totalAmount(),
        header.purchaseNumber(),
        "AVAILABLE".equals(status),
        header.amountExTax(),
        header.gstAmount(),
        header.freightAmount(),
        lines,
        id,
        header.supplierId(),
        status,
        permissions.isAllowed(role, new ResourceKey("connectors"), PermissionAction.READ),
        ambiguous,
        lineSubtotal,
        difference,
        List.copyOf(notices));
  }

  private InvoiceSummary toSummary(InvoiceMetadataView i, boolean includePdf) {
    String status = includePdf ? pdfLinks.status(i.invoiceId()) : null;
    return new InvoiceSummary(
        i.supplierName(),
        i.invoiceNumber(),
        i.invoiceDate(),
        i.dueDate(),
        i.totalAmount(),
        i.purchaseNumber(),
        "AVAILABLE".equals(status),
        i.invoiceId(),
        i.supplierId(),
        status);
  }

  private InvoiceSummary withPdf(InvoiceSummary i) {
    String status = pdfLinks.status(i.invoiceId());
    return new InvoiceSummary(
        i.supplierName(),
        i.invoiceNumber(),
        i.invoiceDate(),
        i.dueDate(),
        i.totalAmount(),
        i.purchaseNumber(),
        "AVAILABLE".equals(status),
        i.invoiceId(),
        i.supplierId(),
        status);
  }

  private static boolean inRange(LocalDate date, LocalDate from, LocalDate to) {
    return date != null
        && (from == null || !date.isBefore(from))
        && (to == null || !date.isAfter(to));
  }

  public record InvoiceSummary(
      String supplierName,
      String invoiceNumber,
      LocalDate invoiceDate,
      LocalDate dueDate,
      BigDecimal totalAmount,
      String purchaseNumber,
      boolean hasPdf,
      java.util.UUID invoiceId,
      java.util.UUID supplierId,
      String pdfStatus) {}

  public record InvoiceDetail(
      String supplierName,
      String invoiceNumber,
      LocalDate invoiceDate,
      LocalDate dueDate,
      BigDecimal totalAmount,
      String purchaseNumber,
      boolean hasPdf,
      BigDecimal amountExTax,
      BigDecimal gstAmount,
      BigDecimal freightAmount,
      List<LineGraphNode> lines,
      java.util.UUID invoiceId,
      java.util.UUID supplierId,
      String pdfStatus,
      boolean canReadDocuments,
      boolean numberAmbiguous,
      BigDecimal lineSubtotal,
      BigDecimal headerDifference,
      List<String> notices) {}
}
