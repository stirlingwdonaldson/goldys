package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.query.RelationalQueryService;
import com.goldys.platform.semantic.*;
import com.goldys.platform.semantic.catalog.*;
import com.goldys.platform.semantic.query.QueryPlan;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(properties = "app.projection.receipt-retry-initial-delay=3600000")
@Import(PostgresContainerConfiguration.class)
class ProjectionReadinessIntegrationTest {
  private static final LocalDate DAY = LocalDate.of(2026, 11, 5);
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  @Autowired JdbcTemplate jdbc;
  @Autowired DataExplorerQuery explorer;
  @Autowired PaymentMetricsQuery payments;
  @Autowired SaleItemMetricsQuery items;
  @Autowired DeletedSaleMetricsQuery deleted;
  @Autowired ReservationMetricsQuery reservations;
  @Autowired ReceiptGroupQuery groups;
  @Autowired SaleItemListQuery lines;
  @Autowired SaleCostingQuery costing;
  @Autowired MetricQueryService metrics;
  @Autowired RelationalQueryService relational;
  @Autowired ObjectMapper mapper;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired ProjectionReadinessQuery readiness;
  @Autowired ResolutionStateQuery resolution;
  @MockitoSpyBean DatedProjectionWorker worker;

  @BeforeEach
  void clean() {
    doNothing().when(worker).flush(any(), any());
    jdbc.update("DELETE FROM dated_projection_state");
    jdbc.update(
        "UPDATE receipt_evidence_projection_state SET published_generation=requested_generation");
  }

  @Test
  void datedGuardsAreScopedAndPreserveUnrelatedReadsUntilPublication() {
    pending("PAYMENTS", DAY);
    assertThatThrownBy(() -> resolution.states(MetricId.PAYMENTS_AMOUNT, DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(() -> payments.dailyMix(DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(() -> metrics.query(query(MetricId.PAYMENTS_AMOUNT)))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatCode(() -> payments.dailyMix(DAY.plusDays(1), DAY.plusDays(1)))
        .doesNotThrowAnyException();
    assertThatCode(() -> metrics.query(query(MetricId.SALES_GROSS))).doesNotThrowAnyException();
    assertThatCode(() -> metrics.query(query(MetricId.PRODUCT_SALES_AMOUNT)))
        .doesNotThrowAnyException();
    assertThatThrownBy(() -> explorer.resolvedRows("resolved_payment_day", 0, 10))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(
            () ->
                explorer.resolvedRows(
                    "resolved_payment_day", 0, 10, new RecordSort("trading_date", "desc")))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatCode(() -> explorer.resolvedRows("resolved_daily_sales", 0, 10))
        .doesNotThrowAnyException();
    publish("PAYMENTS");
    assertThatCode(() -> payments.dailyMix(DAY, DAY)).doesNotThrowAnyException();
    pending("SALE_ITEMS", DAY);
    assertThatThrownBy(() -> items.dailyByCategory(DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    pending("DELETED_SALES", DAY);
    assertThatThrownBy(() -> deleted.dailyTotals(DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
  }

  @Test
  void reservationGuardCoversDirectAndTransitiveDerivedMetrics() {
    pending("RESERVATIONS", DAY);
    assertThatThrownBy(() -> resolution.states(MetricId.RESERVATIONS_BOOKINGS, DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(() -> reservations.summary(DAY))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(() -> reservations.dailyCovers(DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    for (var metric :
        Set.of(
            MetricId.RESERVATIONS_NO_SHOW_RATE,
            MetricId.SALES_AVERAGE_SPEND_PER_COVER,
            MetricId.LABOUR_HOURS_PER_COVER,
            MetricId.LABOUR_COST_PER_COVER))
      assertThatThrownBy(() -> metrics.query(query(metric)))
          .isInstanceOf(ProjectionPendingException.class);
  }

  @Test
  void globalReceiptGuardHoldsAssociationReadsButLeavesReportingMoneyAvailable() {
    jdbc.update(
        "UPDATE receipt_evidence_projection_state SET requested_generation=requested_generation+1");
    assertThatThrownBy(() -> groups.group("receipt", DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(() -> lines.page(null, null, DAY, DAY, 0, 10))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatThrownBy(() -> costing.costing("receipt", DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
    assertThatCode(() -> metrics.query(query(MetricId.SALES_FOOD))).doesNotThrowAnyException();
    assertThatCode(() -> metrics.query(query(MetricId.SALES_GROSS))).doesNotThrowAnyException();
  }

  @Test
  void relationalDatasetReadsCannotBypassPendingState() throws Exception {
    pending("PAYMENTS", DAY);
    QueryPlan plan =
        mapper.readValue(
            "{\"version\":1,\"dataset\":\"resolved_payment_day\",\"select\":[{\"field\":\"amount\"}],\"limit\":10}",
            QueryPlan.class);
    assertThatThrownBy(() -> relational.run(OWNER, plan))
        .isInstanceOf(ProjectionPendingException.class);
    publish("PAYMENTS");
    assertThatCode(() -> relational.run(OWNER, plan)).doesNotThrowAnyException();
  }

  @Test
  void healthAndResolvedReadShareRepeatableReadSnapshotDuringPublication() {
    var snapshot = new TransactionTemplate(transactionManager);
    snapshot.setIsolationLevel(
        org.springframework.transaction.TransactionDefinition.ISOLATION_REPEATABLE_READ);
    snapshot.executeWithoutResult(
        status -> {
          readiness.requirePublished(ProjectionReadinessQuery.Kind.PAYMENTS, DAY, DAY);
          var newer = new TransactionTemplate(transactionManager);
          newer.setPropagationBehavior(
              org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
          newer.executeWithoutResult(other -> pending("PAYMENTS", DAY));
          assertThat(
                  jdbc.queryForObject(
                      "SELECT current_setting('transaction_isolation')", String.class))
              .isEqualTo("repeatable read");
          assertThatCode(() -> payments.dailyMix(DAY, DAY)).doesNotThrowAnyException();
        });
    assertThatThrownBy(() -> payments.dailyMix(DAY, DAY))
        .isInstanceOf(ProjectionPendingException.class);
  }

  private MetricQuery query(MetricId id) {
    return new MetricQuery(
        id,
        new TimeRange(DAY, DAY, com.goldys.platform.semantic.catalog.Calendar.CALENDAR),
        TimeGrain.DAY,
        Set.of(),
        null);
  }

  private void pending(String kind, LocalDate day) {
    jdbc.update(
        "INSERT INTO dated_projection_state(projection_kind,trading_date,requested_generation,first_pending_at) VALUES(?,?,1,CURRENT_TIMESTAMP)",
        kind,
        day);
  }

  private void publish(String kind) {
    jdbc.update(
        "UPDATE dated_projection_state SET published_generation=requested_generation,first_pending_at=NULL,last_published_at=CURRENT_TIMESTAMP WHERE projection_kind=?",
        kind);
  }
}
