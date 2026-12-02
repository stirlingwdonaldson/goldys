package com.goldys.platform.reporting;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.semantic.SourceProductRankingQuery;
import com.goldys.platform.semantic.SourceProductRankingQuery.*;
import com.goldys.platform.widget.TableWidgetSpec;
import java.time.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class GetSourceProductRankingsToolTest {
  @Test
  void usesSharedContractAndPreservesMissingFiguresAndBasis() {
    var query = mock(SourceProductRankingQuery.class);
    var input =
        new GetSourceProductRankingsInput(
            Source.LIGHTSPEED,
            LocalDate.parse("2025-01-01"),
            LocalDate.parse("2025-12-31"),
            null,
            Order.SIGNED_UNITS,
            0,
            20);
    when(query.rank(input.selection()))
        .thenReturn(
            new Result(
                input.selection(),
                Instant.EPOCH,
                Basis.GROSS_REVENUE,
                List.of(new Item("source-group", "Modifier", null, null, 1, 1)),
                1,
                1,
                false,
                List.of("Partial history can change rank")));
    var tool = new GetSourceProductRankingsTool(query);
    var result = tool.execute(input, null);
    var widget = (TableWidgetSpec) result.widget();
    assertThat(widget.description()).contains("SIGNED_UNITS", "GROSS_REVENUE", "LIGHTSPEED");
    assertThat(widget.rows().getFirst())
        .containsEntry("signedUnits", null)
        .containsEntry("revenue", null);
    assertThat(result.notices()).contains("Partial history can change rank");
    assertThat(tool.resource().value()).isEqualTo("sale-items.metrics");
    assertThat(tool.referencedMetrics(input)).hasSize(2);
  }

  @Test
  void dispatcherDeniesEitherPermissionBeforeReading() {
    for (String resource : List.of("sale-items.metrics", "reconciliation.sales")) {
      var query = mock(SourceProductRankingQuery.class);
      var permissions = mock(com.goldys.platform.auth.PermissionService.class);
      doThrow(new com.goldys.platform.auth.AccessDeniedException("denied"))
          .when(permissions)
          .require(
              null,
              new com.goldys.platform.auth.ResourceKey(resource),
              com.goldys.platform.auth.PermissionAction.READ);
      var dispatcher =
          new ToolDispatcher(
              new ToolRegistry(List.of(new GetSourceProductRankingsTool(query))),
              permissions,
              new com.goldys.platform.semantic.catalog.MetricCatalog(),
              mock(com.goldys.platform.metrics.OperationalMetrics.class));
      assertThatThrownBy(
              () ->
                  dispatcher.dispatch(
                      ToolId.GET_SOURCE_PRODUCT_RANKINGS,
                      new GetSourceProductRankingsInput(
                          Source.CTB, LocalDate.now(), LocalDate.now(), null, null, 0, 20),
                      null))
          .isInstanceOf(com.goldys.platform.auth.AccessDeniedException.class);
      verifyNoInteractions(query);
    }
  }

  @Test
  void rejectsUnboundedAndExecutableFilterInputs() {
    assertThatThrownBy(
            () ->
                new GetSourceProductRankingsInput(
                    Source.CTB, LocalDate.now(), LocalDate.now(), "bad\nname", null, 0, 20))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () ->
                new GetSourceProductRankingsInput(
                    Source.CTB, LocalDate.now(), LocalDate.now(), null, null, 0, 101))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
