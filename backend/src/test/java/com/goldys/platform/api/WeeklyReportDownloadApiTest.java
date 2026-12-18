package com.goldys.platform.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;
import java.util.Base64;
import java.util.zip.ZipInputStream;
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
class WeeklyReportDownloadApiTest {
  private static final String WORKBOOK = "/api/reports/weekly/workbook";
  @Autowired MockMvc mvc;
  @Autowired TestAccounts accounts;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate jdbc;
  @Autowired VenueClock clock;
  @Autowired jakarta.persistence.EntityManager entities;

  @Test
  void downloadRendersLiveWeeksWithoutRetainingAnythingAndRefusesDeniedReads() throws Exception {
    var session = login();
    long retainedBefore = retainedRows();

    var finished = download(session, "2026-10-26", 2);
    assertThat(finished.get("filename").asText())
        .isEqualTo("Goldys-weekly-2026-10-26-to-2026-11-08.xlsx");
    var finishedSheets = sheets(finished.get("base64").asText());
    assertThat(finishedSheets.get("xl/workbook.xml")).contains("2026-10-26", "2026-11-02");
    assertThat(finishedSheets.get("xl/worksheets/sheet1.xml")).doesNotContain("Week to date");

    var monday = clock.today().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    var current = download(session, monday.minusWeeks(1).toString(), 2);
    assertThat(current.get("filename").asText())
        .isEqualTo(
            "Goldys-weekly-"
                + monday.minusWeeks(1)
                + "-to-"
                + monday.plusDays(6)
                + "-Week-to-date.xlsx");
    var currentSheets = sheets(current.get("base64").asText());
    assertThat(currentSheets.get("xl/worksheets/sheet1.xml")).contains("Week to date");
    assertThat(currentSheets.get("xl/worksheets/sheet3.xml")).contains("Week to date");

    assertThat(retainedRows()).isEqualTo(retainedBefore);

    mvc.perform(get(WORKBOOK).session(session).param("from", "2026-10-26").param("weeks", "14"))
        .andExpect(status().isBadRequest());
    mvc.perform(get(WORKBOOK).session(session).param("from", "2026-10-27").param("weeks", "1"))
        .andExpect(status().isBadRequest());

    jdbc.update(
        "UPDATE permission SET can_read=false WHERE department='ALL' AND seniority='OWNER' AND resource='inventory.stock'");
    entities.clear();
    mvc.perform(get(WORKBOOK).session(session).param("from", "2026-10-26").param("weeks", "1"))
        .andExpect(status().isForbidden());
    assertThat(retainedRows()).isEqualTo(retainedBefore);
  }

  private MockHttpSession login() throws Exception {
    accounts.createOwner("download-owner@example.test", "Owner", "password123");
    var login =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .param("email", "download-owner@example.test")
                    .param("password", "password123"))
            .andExpect(status().isOk())
            .andReturn();
    return (MockHttpSession) login.getRequest().getSession(false);
  }

  private com.fasterxml.jackson.databind.JsonNode download(
      MockHttpSession session, String from, int weeks) throws Exception {
    var result =
        mvc.perform(
                get(WORKBOOK)
                    .session(session)
                    .param("from", from)
                    .param("weeks", String.valueOf(weeks)))
            .andExpect(status().isOk())
            .andExpect(
                jsonPath("$.contentType")
                    .value("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
            .andReturn();
    return json.readTree(result.getResponse().getContentAsString());
  }

  private long retainedRows() {
    return jdbc.queryForObject(
        "SELECT (SELECT count(*) FROM weekly_report_snapshot) + (SELECT count(*) FROM weekly_report_issue)",
        Long.class);
  }

  private static java.util.Map<String, String> sheets(String base64) throws Exception {
    var files = new java.util.HashMap<String, String>();
    try (var zip =
        new ZipInputStream(new ByteArrayInputStream(Base64.getDecoder().decode(base64)))) {
      for (var entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry())
        files.put(entry.getName(), new String(zip.readAllBytes(), StandardCharsets.UTF_8));
    }
    return files;
  }
}
