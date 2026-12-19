package com.goldys.platform.api;

import com.goldys.platform.application.InventoryReportingService;
import com.goldys.platform.application.InvoiceGraphService;
import com.goldys.platform.application.InvoiceIngestFlagQueryService;
import com.goldys.platform.application.StockWastageService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.semantic.InvoiceGraphNode;
import com.goldys.platform.semantic.InvoiceIngestFlagView;
import com.goldys.platform.semantic.LineGraphNode;
import com.goldys.platform.semantic.SupplierGraphNode;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
  private final InventoryReportingService reporting;
  private final InvoiceGraphService graph;
  private final InvoiceIngestFlagQueryService flags;
  private final CurrentUserService currentUser;
  private final com.goldys.platform.application.InventoryObservationService observations;
  private final StockWastageService stockWastage;

  public InventoryController(
      InventoryReportingService reporting,
      InvoiceGraphService graph,
      InvoiceIngestFlagQueryService flags,
      CurrentUserService currentUser,
      com.goldys.platform.application.InventoryObservationService observations,
      StockWastageService stockWastage) {
    this.reporting = reporting;
    this.graph = graph;
    this.flags = flags;
    this.currentUser = currentUser;
    this.observations = observations;
    this.stockWastage = stockWastage;
  }

  @GetMapping("/wastage")
  StockWastageService.WastagePage wastage(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return stockWastage.wastage(currentUser.roleOf(user), from, to);
  }

  @GetMapping("/stocktakes")
  StockWastageService.StocktakeList stocktakes(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return stockWastage.stocktakes(currentUser.roleOf(user), from, to);
  }

  @GetMapping("/stocktakes/{stocktakeId}/lines")
  StockWastageService.StocktakeLines stocktakeLines(
      @PathVariable int stocktakeId, @AuthenticationPrincipal AccountUserDetails user) {
    return stockWastage.stocktakeLines(currentUser.roleOf(user), stocktakeId);
  }

  @GetMapping("/observations")
  com.goldys.platform.application.InventoryObservationService.Page observations(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @RequestParam(defaultValue = "ALL") String kind,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size,
      @AuthenticationPrincipal AccountUserDetails user) {
    return observations.observations(currentUser.roleOf(user), from, to, kind, page, size);
  }

  @GetMapping("/summary")
  InventoryReportingService.InventorySummary summary(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return reporting.summary(currentUser.roleOf(user), from, to);
  }

  @GetMapping("/cogs")
  InventoryReportingService.ActualCogs cogs(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return reporting.actualCogs(currentUser.roleOf(user), from, to);
  }

  @GetMapping("/lines")
  InventoryReportingService.LineBreakdown lines(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return reporting.lineBreakdown(currentUser.roleOf(user), from, to);
  }

  @GetMapping("/graph/suppliers")
  List<SupplierGraphNode> suppliers(
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return graph.suppliers(currentUser.roleOf(user), from, to);
  }

  @GetMapping("/graph/suppliers/{supplier}/invoices")
  List<InvoiceGraphNode> invoicesForSupplier(
      @PathVariable String supplier,
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return graph.invoicesForSupplier(currentUser.roleOf(user), supplier, from, to);
  }

  @GetMapping("/graph/invoices/{invoiceNumber}/lines")
  List<LineGraphNode> linesForInvoice(
      @PathVariable String invoiceNumber, @AuthenticationPrincipal AccountUserDetails user) {
    return graph.linesForInvoice(currentUser.roleOf(user), invoiceNumber);
  }

  @GetMapping("/graph/suppliers/by-id/{id}/invoices")
  List<InvoiceGraphNode> invoicesById(
      @PathVariable java.util.UUID id,
      @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @AuthenticationPrincipal AccountUserDetails user) {
    return graph.invoicesForSupplierId(currentUser.roleOf(user), id, from, to);
  }

  @GetMapping("/graph/invoices/by-id/{id}/lines")
  List<LineGraphNode> linesById(
      @PathVariable java.util.UUID id, @AuthenticationPrincipal AccountUserDetails user) {
    return graph.linesForInvoiceId(currentUser.roleOf(user), id);
  }

  @GetMapping("/flags")
  List<InvoiceIngestFlagView> flags(
      @RequestParam(value = "status", required = false, defaultValue = "open") String status,
      @AuthenticationPrincipal AccountUserDetails user) {
    boolean includeResolved = "all".equalsIgnoreCase(status) || "resolved".equalsIgnoreCase(status);
    return flags.flags(currentUser.roleOf(user), includeResolved);
  }
}
