package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.semantic.SourceProductRankingQuery;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class SourceProductRankingServiceTest {
  @Test
  void deniesBothNormalAndExportReadsBeforeQuerying() {
    var permissions = mock(PermissionService.class);
    var query = mock(SourceProductRankingQuery.class);
    var service = new SourceProductRankingService(query, permissions);
    var selection =
        new SourceProductRankingQuery.Selection(
            SourceProductRankingQuery.Source.CTB,
            LocalDate.now(),
            LocalDate.now(),
            null,
            null,
            0,
            20);
    doThrow(AccessDeniedException.forResource("reconciliation.sales"))
        .when(permissions)
        .require(null, new ResourceKey("reconciliation.sales"), PermissionAction.READ);
    assertThatThrownBy(() -> service.rank(null, selection))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> service.export(null, selection))
        .isInstanceOf(AccessDeniedException.class);
    verifyNoInteractions(query);
  }
}
