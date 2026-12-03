package com.goldys.platform.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import java.util.Base64;
import java.util.UUID;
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
class WeeklyReportIssuanceApiTest {
  @Autowired MockMvc mvc;
  @Autowired TestAccounts accounts;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate jdbc;
  @Autowired jakarta.persistence.EntityManager entities;

  @Test
  void preparedSnapshotAndWorkbookIssueIdempotentlyAndAllReadsReauthorize() throws Exception {
    accounts.createOwner("issue-api-owner@example.test", "Owner", "password123");
    var login =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .param("email", "issue-api-owner@example.test")
                    .param("password", "password123"))
            .andExpect(status().isOk())
            .andReturn();
    var session = (MockHttpSession) login.getRequest().getSession(false);
    var csrfCookie = login.getResponse().getCookie("XSRF-TOKEN");
    assertThat(csrfCookie).isNotNull();
    String base = "/api/reports/weekly";
    mvc.perform(
            post(base + "/drafts")
                .session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"from\":\"2026-10-26\",\"weeks\":1}"))
        .andExpect(status().isForbidden());
    var prepared =
        mvc.perform(
                post(base + "/drafts")
                    .cookie(csrfCookie)
                    .header("X-XSRF-TOKEN", csrfCookie.getValue())
                    .session(session)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"from\":\"2026-10-26\",\"weeks\":1}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.report.weeks.length()").value(1))
            .andReturn();
    var draft = json.readTree(prepared.getResponse().getContentAsString());
    String id = draft.get("id").asText();
    String body = "{\"draftId\":\"" + id + "\"}";
    var issued =
        mvc.perform(
                post(base + "/issued")
                    .cookie(csrfCookie)
                    .header("X-XSRF-TOKEN", csrfCookie.getValue())
                    .session(session)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.snapshot.id").value(id))
            .andReturn();
    String issue = json.readTree(issued.getResponse().getContentAsString()).get("id").asText();
    mvc.perform(
            post(base + "/issued")
                .cookie(csrfCookie)
                .header("X-XSRF-TOKEN", csrfCookie.getValue())
                .session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(issue));
    var workbook =
        mvc.perform(get(base + "/issued/" + issue + "/workbook").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.sha256").value(draft.get("workbookSha256").asText()))
            .andReturn();
    byte[] bytes =
        Base64.getDecoder()
            .decode(
                json.readTree(workbook.getResponse().getContentAsString()).get("base64").asText());
    assertThat(bytes[0]).isEqualTo((byte) 'P');
    assertThat(bytes[1]).isEqualTo((byte) 'K');
    mvc.perform(
            get(base + "/issued").session(session).param("from", "2026-10-26").param("weeks", "1"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].id").value(issue));
    mvc.perform(get(base + "/drafts/" + UUID.randomUUID()).session(session))
        .andExpect(status().isNotFound());
    jdbc.update(
        "UPDATE permission SET can_read=false WHERE department='ALL' AND seniority='OWNER' AND resource='inventory.stock'");
    entities.clear();
    for (String path :
        new String[] {
          "/drafts/" + id,
          "/drafts/" + id + "/workbook",
          "/issued/" + issue,
          "/issued/" + issue + "/workbook"
        }) mvc.perform(get(base + path).session(session)).andExpect(status().isForbidden());
    mvc.perform(
            get(base + "/issued").session(session).param("from", "2026-10-26").param("weeks", "1"))
        .andExpect(status().isForbidden());
    mvc.perform(
            post(base + "/issued")
                .cookie(csrfCookie)
                .header("X-XSRF-TOKEN", csrfCookie.getValue())
                .session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isForbidden());
  }
}
