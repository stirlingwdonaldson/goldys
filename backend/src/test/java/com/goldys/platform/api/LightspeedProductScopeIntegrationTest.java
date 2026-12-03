package com.goldys.platform.api;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "lightspeed.webhook-token=product-scope-test-token")
@AutoConfigureMockMvc
@Import(PostgresContainerConfiguration.class)
class LightspeedProductScopeIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate jdbc;
  @Autowired ObjectMapper json;
  private static final String ROUTE = "/api/ingest/lightspeed-products";

  @ParameterizedTest
  @ValueSource(strings = {"2026-04-05", "2026-10-04", "2026-11-01"})
  void dateLookingMetadataCannotPublishUndatedRetainedProductSample(String claimedDate)
      throws Exception {
    String csv;
    try (var input =
        getClass().getResourceAsStream("/fixtures/lightspeed/product_sales_sample.csv")) {
      csv = new String(Objects.requireNonNull(input).readAllBytes(), StandardCharsets.UTF_8);
    }
    byte[] body =
        json.writeValueAsBytes(
            Map.of(
                "date",
                claimedDate,
                "from",
                claimedDate,
                "to",
                claimedDate,
                "timezone",
                "Australia/Melbourne",
                "site",
                "unverified-site",
                "attachment",
                Map.of("data", csv, "filename", "products-" + claimedDate + ".csv")));
    assertRetainedAndHeld(body);
    assertRetainedAndHeld(body);
  }

  @Test
  void invalidUtf8BytesRemainByteFaithfulAndCannotCreateCanonicalFacts() throws Exception {
    assertRetainedAndHeld(
        new byte[] {(byte) 0xef, (byte) 0xbb, (byte) 0xbf, (byte) 0xff, 0, 13, 10});
  }

  private void assertRetainedAndHeld(byte[] body) throws Exception {
    Set<UUID> before = rawIds();
    String canonical = snapshot("canonical_product_sales"),
        resolved = snapshot("resolved_product_sales");
    mvc.perform(
            post(ROUTE)
                .header("X-Webhook-Token", "product-scope-test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("UNVERIFIED_PRODUCT_REPORT_SCOPE"))
        .andExpect(
            jsonPath("$.message")
                .value(
                    "Product report period and site are unverified; establish scope from retained source evidence before publication"));
    Set<UUID> after = rawIds();
    after.removeAll(before);
    assertThat(after).hasSize(1);
    UUID raw = after.iterator().next();
    var record =
        jdbc.queryForMap(
            "SELECT ingestion_run_id,payload_bytes,payload_sha256,payload_byte_length FROM raw_record WHERE id=?",
            raw);
    assertThat((byte[]) record.get("payload_bytes")).containsExactly(body);
    assertThat(record.get("payload_sha256"))
        .isEqualTo(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body)));
    assertThat(((Number) record.get("payload_byte_length")).longValue()).isEqualTo(body.length);
    UUID run = (UUID) record.get("ingestion_run_id");
    assertThat(
            jdbc.queryForObject("SELECT status FROM ingestion_run WHERE id=?", String.class, run))
        .isEqualTo("PARTIAL");
    assertThat(
            jdbc.queryForList(
                "SELECT stage||':'||outcome FROM ingestion_stage WHERE ingestion_run_id=?",
                String.class,
                run))
        .containsExactly("PARSED:FAILED");
    assertThat(
            jdbc.queryForList(
                "SELECT failure_type FROM ingestion_failure WHERE ingestion_run_id=?",
                String.class,
                run))
        .containsExactly("PROCESSING_PARSED_FAILED");
    assertThat(snapshot("canonical_product_sales")).isEqualTo(canonical);
    assertThat(snapshot("resolved_product_sales")).isEqualTo(resolved);
  }

  @Test
  void webhookAuthenticationStillPrecedesRawCaptureAndScopeFailure() throws Exception {
    Set<UUID> before = rawIds();
    byte[] bytes = "PRIVATE_PRODUCT_MARKER".getBytes(StandardCharsets.UTF_8);
    mvc.perform(post(ROUTE).contentType(MediaType.APPLICATION_JSON).content(bytes))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            post(ROUTE)
                .header("X-Webhook-Token", "wrong")
                .contentType(MediaType.APPLICATION_JSON)
                .content(bytes))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            post(ROUTE)
                .param("token", "product-scope-test-token")
                .header("X-Webhook-Token", "wrong")
                .contentType(MediaType.APPLICATION_JSON)
                .content(bytes))
        .andExpect(status().isUnauthorized());
    assertThat(rawIds()).isEqualTo(before);
    var response =
        mvc.perform(
                post(ROUTE)
                    .param("token", "product-scope-test-token")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(bytes))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("UNVERIFIED_PRODUCT_REPORT_SCOPE"))
            .andReturn();
    assertThat(response.getResponse().getContentAsString())
        .doesNotContain("PRIVATE_PRODUCT_MARKER", "product-scope-test-token");
    Set<UUID> after = rawIds();
    after.removeAll(before);
    assertThat(after).hasSize(1);
  }

  private Set<UUID> rawIds() {
    return new HashSet<>(
        jdbc.query(
            "SELECT id FROM raw_record WHERE fetcher_identity='lightspeed-products'",
            (rs, row) -> rs.getObject(1, UUID.class)));
  }

  private String snapshot(String table) {
    return jdbc.queryForObject(
        "SELECT coalesce(string_agg(to_jsonb(t)::text,E'\\n' ORDER BY to_jsonb(t)::text),'') FROM "
            + table
            + " t",
        String.class);
  }
}
