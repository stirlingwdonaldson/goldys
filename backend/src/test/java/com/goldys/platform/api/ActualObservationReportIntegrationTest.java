package com.goldys.platform.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.semantic.catalog.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresContainerConfiguration.class)
@Transactional
class ActualObservationReportIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired TestAccounts accounts;
  @Autowired MetricQueryService metrics;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate jdbc;

  private MockHttpSession owner() throws Exception {
    accounts.createOwner("actual-report@example.com", "Actual report", "password123");
    return (MockHttpSession)
        mvc.perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .param("email", "actual-report@example.com")
                    .param("password", "password123"))
            .andExpect(status().isOk())
            .andReturn()
            .getRequest()
            .getSession(false);
  }

  @Test
  void authenticatedHttpReportMatchesEverySharedDailyAndTotalQuery() throws Exception {
    var session = owner();
    jdbc.update(
        "insert into resolved_daily_sales(trading_date,total_sales,net_sales,gst,resolution_type,authoritative_source,has_conflict,resolved_at) values ('2024-02-28',0,0,0,'single','CTB',false,now()),('2024-02-29',-11,-10,-1,'single','LIGHTSPEED',false,now())");
    String body =
        mvc.perform(
                get("/api/reports/actual-observations")
                    .session(session)
                    .param("from", "2024-02-28")
                    .param("to", "2024-03-02"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.rows.length()").value(5))
            .andExpect(jsonPath("$.status").value("LIVE_QUALIFIED"))
            .andReturn()
            .getResponse()
            .getContentAsString();
    var range =
        new TimeRange(
            LocalDate.parse("2024-02-28"),
            LocalDate.parse("2024-03-02"),
            com.goldys.platform.semantic.catalog.Calendar.CALENDAR);
    for (var row : json.readTree(body).path("rows")) {
      var metric = MetricId.fromValue(row.path("daily").path("metric").asText());
      for (var grain : new TimeGrain[] {TimeGrain.DAY, TimeGrain.TOTAL}) {
        var expected = metrics.query(new MetricQuery(metric, range, grain, Set.of(), null));
        assertThat(row.path(grain == TimeGrain.DAY ? "daily" : "total"))
            .isEqualTo(json.readTree(json.writeValueAsString(expected)));
      }
    }
  }

  @Test
  void invalidDatesAndOverlongWindowsFailExplicitlyAndMissingGrantDeniesWholeReport()
      throws Exception {
    var session = owner();
    for (String to : new String[] {"2024-02-30", "2025-01-01", "2023-12-31"})
      mvc.perform(
              get("/api/reports/actual-observations")
                  .session(session)
                  .param("from", "2024-01-01")
                  .param("to", to))
          .andExpect(status().isBadRequest());
    jdbc.update(
        "update permission set can_read=false where resource='inventory.cost' and department='ALL' and seniority='OWNER'");
    mvc.perform(
            get("/api/reports/actual-observations")
                .session(session)
                .param("from", "2024-01-01")
                .param("to", "2024-01-01"))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("NOT_PERMITTED"));
  }

  @Test
  void anonymousRequestCannotReadReport() throws Exception {
    mvc.perform(
            get("/api/reports/actual-observations")
                .param("from", "2024-01-01")
                .param("to", "2024-01-01"))
        .andExpect(status().isUnauthorized());
  }
}
