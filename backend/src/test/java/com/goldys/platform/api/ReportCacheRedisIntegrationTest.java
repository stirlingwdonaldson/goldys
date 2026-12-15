package com.goldys.platform.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.GenericContainer;

@SpringBootTest(properties = "app.report-cache.enabled=true")
@AutoConfigureMockMvc
@Import({
  PostgresContainerConfiguration.class,
  ReportCacheRedisIntegrationTest.RedisContainer.class
})
@Transactional
class ReportCacheRedisIntegrationTest {
  @TestConfiguration(proxyBeanMethods = false)
  static class RedisContainer {
    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redisContainer() {
      return new GenericContainer<>("redis:7-alpine").withExposedPorts(6379);
    }
  }

  @Autowired MockMvc mvc;
  @Autowired TestAccounts accounts;
  @Autowired JdbcTemplate jdbc;
  @Autowired StringRedisTemplate redis;
  @Autowired jakarta.persistence.EntityManager entityManager;

  @Test
  void reportsRoundTripThroughRedisUnchanged() throws Exception {
    var session = owner("cache-owner@example.com");
    for (var request :
        new MockHttpServletRequestBuilder[] {
          get("/api/reports/weekly"),
          get("/api/reports/actual-observations")
              .param("from", "2026-11-16")
              .param("to", "2026-12-15")
        }) {
      String computed = body(request.session(session));
      String cached = body(request.session(session));
      // The second response was deserialised from Redis; it must match the computed one exactly.
      assertThat(cached).isEqualTo(computed);
    }
    assertThat(redis.keys("goldys:weekly-report::*")).isNotEmpty();
    assertThat(redis.keys("goldys:actual-observation-report::2026-11-16:2026-12-15:*")).hasSize(1);
  }

  @Test
  void aCachedReportStillRequiresPermission() throws Exception {
    var session = owner("cache-revoked@example.com");
    var request =
        get("/api/reports/actual-observations")
            .param("from", "2026-12-01")
            .param("to", "2026-12-01");
    body(request.session(session));
    jdbc.update(
        "update permission set can_read=false where resource='inventory.cost' and department='ALL' and seniority='OWNER'");
    // A real request starts a fresh persistence context; the test shares one transaction.
    entityManager.clear();
    mvc.perform(request.session(session)).andExpect(status().isForbidden());
  }

  private String body(MockHttpServletRequestBuilder request) throws Exception {
    return mvc.perform(request)
        .andExpect(status().isOk())
        .andReturn()
        .getResponse()
        .getContentAsString();
  }

  private MockHttpSession owner(String email) throws Exception {
    accounts.createOwner(email, "Cache Owner", "password123");
    var login =
        mvc.perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .param("email", email)
                    .param("password", "password123"))
            .andExpect(status().isOk())
            .andReturn();
    return (MockHttpSession) login.getRequest().getSession(false);
  }
}
