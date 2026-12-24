package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.StockVarianceQuery;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class StockVarianceServiceTest {
  private final PermissionService permissions = mock(PermissionService.class);
  private final StockVarianceQuery query = mock(StockVarianceQuery.class);
  private final StockVarianceService service = new StockVarianceService(query, permissions);
  private final UserRole role = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private final LocalDate date = LocalDate.of(2026, 12, 1);

  @Test
  void costDenialAndBadRangesNeverReachStorage() {
    assertThatThrownBy(() -> service.variance(role, date.plusDays(1), date))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.variance(role, date.minusDays(401), date))
        .isInstanceOf(IllegalArgumentException.class);
    doThrow(new AccessDeniedException("denied"))
        .when(permissions)
        .require(role, new ResourceKey("inventory.cost"), PermissionAction.READ);
    assertThatThrownBy(() -> service.variance(role, date, date))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(query);
  }

  @Test
  void skippedStocktakesAndBasisAreReturned() {
    when(query.periods(date, date))
        .thenReturn(new StockVarianceQuery.Periods(List.of(), List.of("stocktake 3 is partial")));

    var out = service.variance(role, date, date);

    assertThat(out.periods()).isEmpty();
    assertThat(out.skippedStocktakes()).containsExactly("stocktake 3 is partial");
    assertThat(out.basis()).isNotEmpty();
  }
}
