package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.semantic.StockWastageQuery;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class StockWastageServiceTest {
  final PermissionService permissions = mock(PermissionService.class);
  final StockWastageQuery query = mock(StockWastageQuery.class);
  final StockWastageService service = new StockWastageService(query, permissions);
  final UserRole role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  final LocalDate date = LocalDate.of(2026, 12, 1);

  @Test
  void costDenialReturnsNothing() {
    doThrow(new AccessDeniedException("denied"))
        .when(permissions)
        .require(role, new ResourceKey("inventory.cost"), PermissionAction.READ);
    assertThatThrownBy(() -> service.wastage(role, date, date))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.stocktakeLines(role, 1))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(query);
  }

  @Test
  void overlongOrInvertedRangesNeverReachStorage() {
    assertThatThrownBy(() -> service.wastage(role, date.plusDays(1), date))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.stocktakes(role, date.minusDays(401), date))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.stocktakeLines(role, 0))
        .isInstanceOf(IllegalArgumentException.class);
    verifyNoInteractions(query);
  }

  @Test
  void overflowIsTrimmedAndReportedAsIncomplete() {
    var line =
        new StockWastageQuery.WastageLine(
            "CTB",
            "r",
            1,
            1,
            date,
            "oil",
            null,
            null,
            BigDecimal.ONE,
            "EACH",
            null,
            null,
            null,
            null,
            "UNKNOWN");
    when(query.wastageLines(date, date, StockWastageService.MAX_WASTAGE_LINES + 1))
        .thenReturn(Collections.nCopies(StockWastageService.MAX_WASTAGE_LINES + 1, line));
    var page = service.wastage(role, date, date);
    assertThat(page.lines()).hasSize(StockWastageService.MAX_WASTAGE_LINES);
    assertThat(page.truncated()).isTrue();
    assertThat(page.notices()).anyMatch(n -> n.startsWith("Incomplete"));

    when(query.wastageLines(date, date, StockWastageService.MAX_WASTAGE_LINES + 1))
        .thenReturn(List.of(line));
    assertThat(service.wastage(role, date, date).notices())
        .noneMatch(n -> n.startsWith("Incomplete"));
  }

  @Test
  void aStocktakeWhoseLinesFallShortOfItsCtbTotalIsNamed() {
    when(query.stocktakes(date, date, StockWastageService.MAX_STOCKTAKES + 1))
        .thenReturn(
            List.of(header(1, "1000", "980"), header(2, "10856.07", null), header(3, "0", null)));
    assertThat(service.stocktakes(role, date, date).notices())
        .filteredOn(n -> n.startsWith("Incomplete"))
        .containsExactly(
            "Incomplete: stocktake 2 on 1 Dec 2026 totals $10,856 in CTB, but the lines CTB sent add up to $0");
  }

  private StockWastageQuery.StocktakeHeader header(int id, String total, String lines) {
    return new StockWastageQuery.StocktakeHeader(
        "CTB",
        id,
        date,
        null,
        null,
        new BigDecimal(total),
        false,
        false,
        1,
        0,
        lines == null ? null : new BigDecimal(lines),
        0);
  }
}
