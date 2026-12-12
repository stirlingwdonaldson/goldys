package com.goldys.platform.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import jakarta.servlet.ServletException;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
    properties = {
      "lightspeed.webhook-token=test-token",
      "ctb.drop-token=test-token",
      "opentable.drop-token=test-token"
    })
@AutoConfigureMockMvc
@Import(PostgresContainerConfiguration.class)
class RawWebhookCaptureIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate jdbc;
  @Autowired RawLedgerQuery ledger;

  @Test
  void everyActiveWebhookRetainsEmptyMalformedAndBinaryBodiesBeforeProcessing() throws Exception {
    List<String> endpoints =
        List.of(
            "lightspeed",
            "lightspeed-products",
            "lightspeed-zreport",
            "lightspeed-payments",
            "lightspeed-deleted-sales",
            "lightspeed-sale-items",
            "lightspeed-all-sales",
            "lightspeed-receipt-mapping",
            "ctb-invoices",
            "opentable",
            "opentable-reservations",
            "opentable-reviews",
            "opentable-menu-items");
    for (String endpoint : endpoints) {
      for (byte[] body :
          List.of(
              new byte[0],
              new byte[] {'{', 'b', 'a', 'd'},
              new byte[] {(byte) 0xff, 0, (byte) 0xc3, 0x28})) {
        Long before = jdbc.queryForObject("select count(*) from raw_record", Long.class);
        try {
          var response =
              mvc.perform(
                      post("/api/ingest/" + endpoint)
                          .queryParam("siteNumber", "96181")
                          .queryParam("siteName", "Test Venue")
                          .header("X-Webhook-Token", "test-token")
                          .contentType(MediaType.APPLICATION_JSON)
                          .content(body))
                  .andReturn()
                  .getResponse();
          assertThat(response.getStatus()).as(endpoint).isIn(202, 400);
        } catch (ServletException processingFailure) {
          assertThat(processingFailure.getCause()).isInstanceOf(RuntimeException.class);
        }
        assertThat(jdbc.queryForObject("select count(*) from raw_record", Long.class))
            .as(endpoint)
            .isGreaterThan(before);
        UUID id =
            jdbc.queryForObject(
                "select id from raw_record order by fetched_at desc limit 1", UUID.class);
        assertThat(ledger.payloadBytes(id)).as(endpoint).containsExactly(body);
      }
    }
  }

  @Test
  void emptyUnauthorizedDeliveryStillFailsAuthenticationWithoutRetainingData() throws Exception {
    Long before = jdbc.queryForObject("select count(*) from raw_record", Long.class);
    assertThat(
            mvc.perform(
                    post("/api/ingest/lightspeed-payments").contentType(MediaType.APPLICATION_JSON))
                .andReturn()
                .getResponse()
                .getStatus())
        .isEqualTo(401);
    assertThat(jdbc.queryForObject("select count(*) from raw_record", Long.class))
        .isEqualTo(before);
  }
}
