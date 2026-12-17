package com.goldys.platform.application;

import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class LabourSummaryConnectorHealthIntegrationTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  @Autowired LabourReportingService labour;
  @MockitoSpyBean IngestionService ingestion;

  @Test
  void labourSummaryTrustChecksNeverEvaluateUnresolvedIncidentEvidence() {
    labour.summary(OWNER, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30));

    verify(ingestion, atLeastOnce()).latestConnectorHealth();
    verify(ingestion, never()).connectorHealthRuns();
  }
}
