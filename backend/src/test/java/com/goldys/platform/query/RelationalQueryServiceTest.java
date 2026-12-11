package com.goldys.platform.query;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.semantic.PaymentImportQualification;
import com.goldys.platform.semantic.query.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class RelationalQueryServiceTest {
  @Test
  void paymentQueriesCarryExplicitAllHistoryQualificationUntilIssuesAreResolved() {
    var registry = new DatasetRegistry();
    var permissions = mock(PermissionService.class);
    var compiler = mock(QueryCompiler.class);
    var executor = mock(QueryExecutor.class);
    var qualification = mock(PaymentImportQualification.class);
    var role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
    var plan =
        new QueryPlan(
            1, "resolved_payment_day", List.of(), List.of(), null, List.of(), List.of(), 10, 0);
    when(compiler.compile(role, plan))
        .thenReturn(
            new QueryCompiler.CompiledSql(
                "select amount",
                List.of(),
                List.of(),
                "day",
                ReadMode.RESOLVED,
                List.of("resolved_payment_day"),
                10,
                0));
    var recovered = new java.util.concurrent.atomic.AtomicBoolean(false);
    when(executor.execute("select amount", List.of(), List.of("resolved_payment_day")))
        .thenAnswer(
            invocation -> {
              recovered.set(true);
              return List.of();
            });
    when(qualification.allHistory())
        .thenAnswer(
            invocation ->
                new PaymentImportQualification.Qualification(
                    recovered.get() ? 0 : 1, List.of(), !recovered.get(), List.of(), List.of(), 0));
    var service =
        new RelationalQueryService(registry, compiler, executor, permissions, qualification);
    assertThat(service.run(role, plan).notices())
        .singleElement()
        .asString()
        .contains(
            "across all import history",
            "not narrowed by this query's filters",
            "accepted rows only");
    assertThat(service.run(role, plan).notices()).isEmpty();
  }
}
