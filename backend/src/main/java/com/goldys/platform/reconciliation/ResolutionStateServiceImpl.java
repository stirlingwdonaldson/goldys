package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.ProjectionReadinessQuery;
import com.goldys.platform.semantic.ResolutionState;
import com.goldys.platform.semantic.ResolutionStateQuery;
import com.goldys.platform.semantic.catalog.MetricId;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class ResolutionStateServiceImpl implements ResolutionStateQuery {
  private final ProjectionReadinessQuery readiness;
  private final ResolvedDailySalesRepository dailySales;
  private final ResolvedProductSalesRepository productSales;
  private final ResolvedReservationDayRepository reservations;
  private final ResolvedLabourDayRepository labour;
  private final ResolvedInventoryDayRepository inventory;
  private final ResolvedPaymentDayRepository payments;

  public ResolutionStateServiceImpl(
      ResolvedDailySalesRepository dailySales,
      ResolvedProductSalesRepository productSales,
      ResolvedReservationDayRepository reservations,
      ResolvedLabourDayRepository labour,
      ResolvedInventoryDayRepository inventory,
      ResolvedPaymentDayRepository payments,
      ProjectionReadinessQuery readiness) {
    this.dailySales = dailySales;
    this.readiness = readiness;
    this.productSales = productSales;
    this.reservations = reservations;
    this.labour = labour;
    this.inventory = inventory;
    this.payments = payments;
  }

  @Override
  public java.math.BigDecimal resolvedSalesValue(MetricId metric, LocalDate date) {
    return dailySales
        .findById(date)
        .map(
            row ->
                switch (metric) {
                  case SALES_GROSS -> row.totalSales();
                  case SALES_NET -> row.netSales();
                  case SALES_GST -> row.gst();
                  default ->
                      throw new IllegalArgumentException(
                          "Not a daily-sales metric: " + metric.value());
                })
        .orElse(null);
  }

  @Override
  public List<ResolutionState> states(MetricId metric, LocalDate from, LocalDate to) {
    switch (metric) {
      case PAYMENTS_AMOUNT, PAYMENTS_TIP ->
          readiness.requirePublished(ProjectionReadinessQuery.Kind.PAYMENTS, from, to);
      case RESERVATIONS_BOOKINGS,
          RESERVATIONS_EXPECTED_BOOKINGS,
          RESERVATIONS_ATTENDED,
          RESERVATIONS_COVERS,
          RESERVATIONS_BOOKED_COVERS,
          RESERVATIONS_NO_SHOWS ->
          readiness.requirePublished(ProjectionReadinessQuery.Kind.RESERVATIONS, from, to);
      default -> {}
    }
    return switch (metric) {
      case SALES_GROSS, SALES_NET, SALES_GST ->
          dailySales.findByTradingDateBetweenOrderByTradingDateAsc(from, to).stream()
              .map(
                  r ->
                      new ResolutionState(
                          r.tradingDate(),
                          r.resolutionType(),
                          r.authoritativeSource(),
                          r.resolvedAt(),
                          r.appliedTolerance()))
              .toList();
      case PAYMENTS_AMOUNT, PAYMENTS_TIP ->
          payments
              .findByTradingDateBetweenOrderByTradingDateAscPaymentTypeNameAsc(from, to)
              .stream()
              .map(
                  r ->
                      new ResolutionState(
                          r.tradingDate(),
                          r.resolutionType(),
                          r.authoritativeSource(),
                          r.resolvedAt()))
              .toList();
      case PRODUCT_SALES_AMOUNT, PRODUCT_SALES_QUANTITY, SALES_FOOD, SALES_BEV -> {
        com.goldys.platform.semantic.catalog.MetricExecutionLimits.validateRange(
            new com.goldys.platform.semantic.catalog.TimeRange(
                from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR));
        yield productSales.dailyStates(from, to).stream()
            .map(
                r ->
                    new ResolutionState(
                        r.getTradingDate(),
                        r.getResolutionType(),
                        r.getSource(),
                        r.getResolvedAt()))
            .toList();
      }
      case RESERVATIONS_BOOKINGS,
          RESERVATIONS_EXPECTED_BOOKINGS,
          RESERVATIONS_ATTENDED,
          RESERVATIONS_COVERS,
          RESERVATIONS_BOOKED_COVERS,
          RESERVATIONS_NO_SHOWS ->
          reservations
              .findByTradingDateBetweenOrderByTradingDateAscServicePeriodAsc(from, to)
              .stream()
              .map(
                  r ->
                      new ResolutionState(
                          r.tradingDate(),
                          r.resolutionType(),
                          r.authoritativeSource(),
                          r.resolvedAt()))
              .toList();
      case LABOUR_SCHEDULED_HOURS, LABOUR_ACTUAL_HOURS, LABOUR_COST ->
          labour.findByTradingDateBetweenOrderByTradingDateAscDepartmentAsc(from, to).stream()
              .map(
                  r ->
                      new ResolutionState(
                          r.tradingDate(),
                          r.resolutionType(),
                          r.authoritativeSource(),
                          r.resolvedAt()))
              .toList();
      case INVENTORY_PURCHASES, INVENTORY_WASTAGE, INVENTORY_STOCK_ON_HAND ->
          inventory.findByTradingDateBetweenOrderByTradingDateAsc(from, to).stream()
              .map(
                  r ->
                      new ResolutionState(
                          r.tradingDate(),
                          r.resolutionType(),
                          r.authoritativeSource(),
                          r.resolvedAt()))
              .toList();
      default ->
          throw new IllegalArgumentException(
              "no resolution state for derived metric " + metric.value());
    };
  }
}
