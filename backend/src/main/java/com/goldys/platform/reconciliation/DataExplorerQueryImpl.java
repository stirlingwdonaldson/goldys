package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalBrowseQuery;
import com.goldys.platform.ingestion.RawRecordBrowseQuery;
import com.goldys.platform.semantic.DataExplorerQuery;
import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.EntityDescriptor;
import com.goldys.platform.semantic.GenericRow;
import com.goldys.platform.semantic.ProjectionReadinessQuery;
import com.goldys.platform.semantic.RawFilter;
import com.goldys.platform.semantic.RawRecordDetail;
import com.goldys.platform.semantic.RawRecordSummary;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DataExplorerQueryImpl implements DataExplorerQuery {
  @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager entityManager;

  private static final int MAX_PAGE_SIZE = 200;

  private final ProjectionReadinessQuery readiness;
  private final RawRecordBrowseQuery raw;
  private final CanonicalBrowseQuery canonical;
  private final ResolvedDailySalesRepository dailySales;
  private final ResolvedProductSalesRepository productSales;
  private final ResolvedReservationDayRepository reservations;
  private final ResolvedLabourDayRepository labour;
  private final ResolvedInventoryDayRepository inventory;
  private final ResolvedPaymentDayRepository payments;
  private final ResolvedDeletedSaleDayRepository deletedSales;
  private final ResolvedSaleItemDayRepository saleItems;

  public DataExplorerQueryImpl(
      RawRecordBrowseQuery raw,
      CanonicalBrowseQuery canonical,
      ResolvedDailySalesRepository dailySales,
      ResolvedProductSalesRepository productSales,
      ResolvedReservationDayRepository reservations,
      ResolvedLabourDayRepository labour,
      ResolvedInventoryDayRepository inventory,
      ResolvedPaymentDayRepository payments,
      ResolvedDeletedSaleDayRepository deletedSales,
      ResolvedSaleItemDayRepository saleItems,
      ProjectionReadinessQuery readiness) {
    this.raw = raw;
    this.readiness = readiness;
    this.canonical = canonical;
    this.dailySales = dailySales;
    this.productSales = productSales;
    this.reservations = reservations;
    this.labour = labour;
    this.inventory = inventory;
    this.payments = payments;
    this.deletedSales = deletedSales;
    this.saleItems = saleItems;
  }

  private void requirePublished(String domain) {
    ProjectionReadinessQuery.Kind kind =
        switch (domain) {
          case "resolved_payment_day" -> ProjectionReadinessQuery.Kind.PAYMENTS;
          case "resolved_sale_item_day" -> ProjectionReadinessQuery.Kind.SALE_ITEMS;
          case "resolved_deleted_sale_day" -> ProjectionReadinessQuery.Kind.DELETED_SALES;
          case "resolved_reservation_day" -> ProjectionReadinessQuery.Kind.RESERVATIONS;
          default -> null;
        };
    if (kind != null) readiness.requirePublished(kind, null, null);
  }

  @Override
  public DataPage<RawRecordSummary> listRaw(RawFilter filter, int page, int size) {
    return raw.list(filter, page, size);
  }

  @Override
  public RawRecordDetail rawDetail(UUID id) {
    return raw.byId(id);
  }

  @Override
  public List<EntityDescriptor> canonicalEntities() {
    return canonical.entities();
  }

  @Override
  public DataPage<GenericRow> canonicalRows(String entityId, int page, int size) {
    return canonical.listRows(entityId, page, size);
  }

  @Override
  public List<EntityDescriptor> resolvedDomains() {
    return List.of(
        new EntityDescriptor("resolved_daily_sales", "Daily sales", false),
        new EntityDescriptor("resolved_product_sales", "Product sales", false),
        new EntityDescriptor("resolved_reservation_day", "Reservation day", false),
        new EntityDescriptor("resolved_labour_day", "Labour day", false),
        new EntityDescriptor("resolved_inventory_day", "Inventory day", false),
        new EntityDescriptor("resolved_payment_day", "Payments", false),
        new EntityDescriptor("resolved_deleted_sale_day", "Deleted orders", false),
        new EntityDescriptor("resolved_sale_item_day", "Sale items", false));
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public DataPage<GenericRow> resolvedRows(String domainId, int page, int size) {
    requirePublished(domainId);
    int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    PageRequest pr =
        PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "tradingDate"));
    return switch (domainId) {
      case "resolved_daily_sales" ->
          page(dailySales.findAll(pr), page, safeSize, DataExplorerQueryImpl::dailySalesRow);
      case "resolved_product_sales" ->
          page(
              productSales.findAll(pr.withSort(pr.getSort().and(Sort.by("productNameKey")))),
              page,
              safeSize,
              DataExplorerQueryImpl::productSalesRow);
      case "resolved_reservation_day" ->
          page(
              reservations.findAll(pr.withSort(pr.getSort().and(Sort.by("servicePeriod")))),
              page,
              safeSize,
              DataExplorerQueryImpl::reservationRow);
      case "resolved_labour_day" ->
          page(
              labour.findAll(pr.withSort(pr.getSort().and(Sort.by("department")))),
              page,
              safeSize,
              DataExplorerQueryImpl::labourRow);
      case "resolved_inventory_day" ->
          page(inventory.findAll(pr), page, safeSize, DataExplorerQueryImpl::inventoryRow);
      case "resolved_payment_day" ->
          page(
              payments.findAll(pr.withSort(pr.getSort().and(Sort.by("paymentTypeName")))),
              page,
              safeSize,
              DataExplorerQueryImpl::paymentRow);
      case "resolved_deleted_sale_day" ->
          page(deletedSales.findAll(pr), page, safeSize, DataExplorerQueryImpl::deletedSaleRow);
      case "resolved_sale_item_day" ->
          page(
              saleItems.findAll(pr.withSort(pr.getSort().and(Sort.by("categoryName")))),
              page,
              safeSize,
              DataExplorerQueryImpl::saleItemRow);
      default -> throw new java.util.NoSuchElementException("Unknown resolved domain: " + domainId);
    };
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public DataPage<GenericRow> resolvedRows(
      String domainId, int page, int size, com.goldys.platform.semantic.RecordSort sort) {
    requirePublished(domainId);
    int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    PageRequest pr =
        PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "tradingDate"));
    return switch (domainId) {
      case "resolved_daily_sales" ->
          page(
              sortedPage(
                  ResolvedDailySales.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("total_sales", "e.totalSales"),
                      Map.entry("net_sales", "e.netSales"),
                      Map.entry("gst", "e.gst")),
                  "e.tradingDate asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::dailySalesRow);
      case "resolved_product_sales" ->
          page(
              sortedPage(
                  ResolvedProductSales.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("product_name_key", "e.productNameKey"),
                      Map.entry("quantity_sold", "e.quantitySold"),
                      Map.entry("amount", "e.amount")),
                  "e.tradingDate asc, e.productNameKey asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::productSalesRow);
      case "resolved_reservation_day" ->
          page(
              sortedPage(
                  ResolvedReservationDay.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("service_period", "e.servicePeriod"),
                      Map.entry("bookings", "e.bookings"),
                      Map.entry("attended", "e.attended"),
                      Map.entry("covers", "e.covers"),
                      Map.entry("cancelled", "e.cancelled"),
                      Map.entry("no_shows", "e.noShows"),
                      Map.entry("walk_ins", "e.walkIns")),
                  "e.tradingDate asc, e.servicePeriod asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::reservationRow);
      case "resolved_labour_day" ->
          page(
              sortedPage(
                  ResolvedLabourDay.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("department", "e.department"),
                      Map.entry("scheduled_hours", "e.scheduledHours"),
                      Map.entry("actual_hours", "e.actualHours"),
                      Map.entry("scheduled_cost", "e.scheduledCost"),
                      Map.entry("actual_cost", "e.actualCost")),
                  "e.tradingDate asc, e.department asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::labourRow);
      case "resolved_inventory_day" ->
          page(
              sortedPage(
                  ResolvedInventoryDay.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("purchases", "e.purchases"),
                      Map.entry("wastage", "e.wastage"),
                      Map.entry("stock_on_hand", "e.stockOnHand")),
                  "e.tradingDate asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::inventoryRow);
      case "resolved_payment_day" ->
          page(
              sortedPage(
                  ResolvedPaymentDay.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("payment_type_name", "e.paymentTypeName"),
                      Map.entry("amount", "e.amount"),
                      Map.entry("tip", "e.tip"),
                      Map.entry("payment_count", "e.paymentCount")),
                  "e.tradingDate asc, e.paymentTypeName asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::paymentRow);
      case "resolved_deleted_sale_day" ->
          page(
              sortedPage(
                  ResolvedDeletedSaleDay.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("deleted_count", "e.deletedCount"),
                      Map.entry("total_inc_tax", "e.totalIncTax"),
                      Map.entry("total_tax", "e.totalTax")),
                  "e.tradingDate asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::deletedSaleRow);
      case "resolved_sale_item_day" ->
          page(
              sortedPage(
                  ResolvedSaleItemDay.class,
                  pr,
                  sort,
                  Map.ofEntries(
                      Map.entry("resolution_type", "e.resolutionType"),
                      Map.entry("authoritative_source", "e.authoritativeSource"),
                      Map.entry("has_conflict", "e.hasConflict"),
                      Map.entry("resolved_at", "e.resolvedAt"),
                      Map.entry("trading_date", "e.tradingDate"),
                      Map.entry("category_name", "e.categoryName"),
                      Map.entry("quantity", "e.quantity"),
                      Map.entry("amount", "e.amount")),
                  "e.tradingDate asc, e.categoryName asc"),
              page,
              safeSize,
              DataExplorerQueryImpl::saleItemRow);
      default -> throw new java.util.NoSuchElementException("Unknown resolved domain: " + domainId);
    };
  }

  private static <T> DataPage<GenericRow> page(
      Page<T> result, int page, int size, Function<T, GenericRow> mapper) {
    return new DataPage<>(
        result.getContent().stream().map(mapper).toList(), result.getTotalElements(), page, size);
  }

  private static GenericRow row(String id, Map<String, String> columns) {
    return new GenericRow(id, columns);
  }

  private static void resolvedCommon(
      Map<String, String> c, String type, String source, boolean conflict, java.time.Instant at) {
    c.put("resolution_type", type);
    if (source != null) {
      c.put("authoritative_source", source);
    }
    c.put("has_conflict", String.valueOf(conflict));
    c.put("resolved_at", at.toString());
  }

  private static GenericRow dailySalesRow(ResolvedDailySales r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    if (r.totalSales() != null) {
      c.put("total_sales", r.totalSales().toPlainString());
    }
    if (r.netSales() != null) {
      c.put("net_sales", r.netSales().toPlainString());
    }
    if (r.gst() != null) {
      c.put("gst", r.gst().toPlainString());
    }
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate().toString(), c);
  }

  private static GenericRow productSalesRow(ResolvedProductSales r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    c.put("product_name_key", r.productNameKey());
    if (r.quantitySold() != null) {
      c.put("quantity_sold", r.quantitySold().toPlainString());
    }
    if (r.amount() != null) {
      c.put("amount", r.amount().toPlainString());
    }
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate() + "|" + r.productNameKey(), c);
  }

  private static GenericRow reservationRow(ResolvedReservationDay r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    c.put("service_period", r.servicePeriod());
    c.put("bookings", String.valueOf(r.bookings()));
    c.put("attended", String.valueOf(r.attended()));
    c.put("covers", String.valueOf(r.covers()));
    c.put("cancelled", String.valueOf(r.cancelled()));
    c.put("no_shows", String.valueOf(r.noShows()));
    c.put("walk_ins", String.valueOf(r.walkIns()));
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate() + "|" + r.servicePeriod(), c);
  }

  private static GenericRow labourRow(ResolvedLabourDay r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    c.put("department", r.department());
    if (r.scheduledHours() != null) {
      c.put("scheduled_hours", r.scheduledHours().toPlainString());
    }
    if (r.actualHours() != null) {
      c.put("actual_hours", r.actualHours().toPlainString());
    }
    if (r.scheduledCost() != null) {
      c.put("scheduled_cost", r.scheduledCost().toPlainString());
    }
    if (r.actualCost() != null) {
      c.put("actual_cost", r.actualCost().toPlainString());
    }
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate() + "|" + r.department(), c);
  }

  private static GenericRow inventoryRow(ResolvedInventoryDay r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    if (r.purchases() != null) {
      c.put("purchases", r.purchases().toPlainString());
    }
    if (r.wastage() != null) {
      c.put("wastage", r.wastage().toPlainString());
    }
    if (r.stockOnHand() != null) {
      c.put("stock_on_hand", r.stockOnHand().toPlainString());
    }
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate().toString(), c);
  }

  static GenericRow paymentRow(ResolvedPaymentDay r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    c.put("payment_type_name", r.paymentTypeName());
    if (r.amount() != null) {
      c.put("amount", r.amount().toPlainString());
    }
    if (r.tip() != null) {
      c.put("tip", r.tip().toPlainString());
    }
    c.put("payment_count", String.valueOf(r.paymentCount()));
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate() + "|" + r.paymentTypeName(), c);
  }

  static GenericRow deletedSaleRow(ResolvedDeletedSaleDay r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    c.put("deleted_count", String.valueOf(r.deletedCount()));
    if (r.totalIncTax() != null) {
      c.put("total_inc_tax", r.totalIncTax().toPlainString());
    }
    if (r.totalTax() != null) {
      c.put("total_tax", r.totalTax().toPlainString());
    }
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate().toString(), c);
  }

  static GenericRow saleItemRow(ResolvedSaleItemDay r) {
    Map<String, String> c = new LinkedHashMap<>();
    c.put("trading_date", r.tradingDate().toString());
    c.put("category_name", r.categoryName());
    if (r.quantity() != null) {
      c.put("quantity", r.quantity().toPlainString());
    }
    if (r.amount() != null) {
      c.put("amount", r.amount().toPlainString());
    }
    resolvedCommon(c, r.resolutionType(), r.authoritativeSource(), r.hasConflict(), r.resolvedAt());
    return row(r.tradingDate() + "|" + r.categoryName(), c);
  }

  private <T> Page<T> sortedPage(
      Class<T> type,
      PageRequest page,
      com.goldys.platform.semantic.RecordSort sort,
      Map<String, String> fields,
      String ties) {
    String order = sort.orderBy(fields, ties);
    var rows =
        entityManager
            .createQuery("select e from " + type.getSimpleName() + " e order by " + order, type)
            .setFirstResult(Math.toIntExact(page.getOffset()))
            .setMaxResults(page.getPageSize())
            .getResultList();
    long count =
        entityManager
            .createQuery("select count(e) from " + type.getSimpleName() + " e", Long.class)
            .getSingleResult();
    return new org.springframework.data.domain.PageImpl<>(rows, page, count);
  }

  @Override
  public DataPage<GenericRow> canonicalRows(
      String entityId, int page, int size, com.goldys.platform.semantic.RecordSort sort) {
    return canonical.listRows(entityId, page, size, sort);
  }
}
