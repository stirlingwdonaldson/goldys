package com.goldys.platform.connectors;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.connectors.ctb.CtInvoiceCsvIngestService;
import com.goldys.platform.connectors.ctb.CtInvoiceCsvParser;
import com.goldys.platform.connectors.lightspeed.LightspeedSaleItemIngestService;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties = "spring.application.name=retained-failed-delivery-rehearsal")
@Import(PostgresContainerConfiguration.class)
@EnabledIfEnvironmentVariable(named = "GOLDYS_FAILED_DELIVERY_CORPUS", matches = ".+")
class RetainedFailedDeliveryRehearsalIntegrationTest {
  @Autowired IngestionService ingestion;
  @Autowired CtInvoiceCsvParser invoiceParser;
  @Autowired CtInvoiceCsvIngestService invoices;
  @Autowired LightspeedSaleItemIngestService saleItems;
  @Autowired JdbcTemplate jdbc;

  @Test
  void retainedDeliveriesUseNormalGuardsAndDoNotDuplicateBusinessVersions() throws Exception {
    Path directory = Path.of(System.getenv("GOLDYS_FAILED_DELIVERY_CORPUS"));
    var manifest =
        new ObjectMapper().readTree(Files.readAllBytes(directory.resolve("manifest.json")));
    assertThat(manifest.isArray()).isTrue();
    assertThat(manifest.size()).isBetween(1, 100);
    long total = 0;
    for (var entry : manifest) {
      UUID original = UUID.fromString(entry.required("rawId").asText());
      Path file = directory.resolve(original + ".payload");
      long size = Files.size(file);
      assertThat(size).isBetween(1L, 8_000_000L);
      total += size;
      assertThat(total).isLessThanOrEqualTo(32_000_000L);
      byte[] bytes = Files.readAllBytes(file);
      String digest = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
      assertThat(digest).isEqualTo(entry.required("sha256").asText());
      String source = entry.required("source").asText();
      try {
        long afterFirst = -1;
        String firstBusinessState = null;
        UUID firstInvoiceRaw = null;
        for (int attempt = 0; attempt < 2; attempt++) {
          if (source.equals("CTB_INVOICES")) {
            long before = businessVersions();
            var parsed = invoiceParser.parse(bytes).invoices();
            assertThat(parsed.size()).isEqualTo(entry.required("invoices").asInt());
            assertThat(parsed.stream().mapToInt(invoice -> invoice.lines().size()).sum())
                .isEqualTo(entry.required("lines").asInt());
            UUID raw =
                ingestion.ingestPushForProcessing(
                    "CTB",
                    "ctb-invoices",
                    FetchMethod.FILE_EXPORT,
                    "text/csv",
                    bytes,
                    "UTF-8",
                    "ctb-invoices");
            var result = invoices.processRetained(bytes, raw);
            if (attempt == 0) firstInvoiceRaw = raw;
            assertThat(result.acceptedInvoices()).isEqualTo(entry.required("accepted").asInt());
            assertThat(result.acceptedLines()).isEqualTo(entry.required("acceptedLines").asInt());
            assertThat(result.holds()).hasSize(entry.required("held").asInt());
            assertThat(result.holds().stream().mapToInt(hold -> hold.lineCount()).sum())
                .isEqualTo(entry.required("lines").asInt() - result.acceptedLines());
            if (!result.holds().isEmpty()) {
              assertThat(
                      result.holds().stream()
                          .allMatch(
                              hold ->
                                  hold.failureType().equals(entry.required("holdType").asText())))
                  .isTrue();
            }
            assertThat(
                    jdbc.queryForObject(
                        "select sum(total_amount) from canonical_invoice where raw_record_id=?",
                        java.math.BigDecimal.class,
                        firstInvoiceRaw))
                .isEqualByComparingTo(entry.required("acceptedHeaderIncTax").asText());
            assertThat(
                    jdbc.queryForObject(
                        "select sum(amount_ex_tax) from canonical_invoice where raw_record_id=?",
                        java.math.BigDecimal.class,
                        firstInvoiceRaw))
                .isEqualByComparingTo(entry.required("acceptedHeaderExTax").asText());
            assertThat(
                    jdbc.queryForObject(
                        "select sum(line_total) from canonical_invoice_line where raw_record_id=?",
                        java.math.BigDecimal.class,
                        firstInvoiceRaw))
                .isEqualByComparingTo(entry.required("acceptedLineExTax").asText());
            assertThat(businessVersions() - before)
                .isEqualTo(attempt == 0 ? result.acceptedInvoices() + result.acceptedLines() : 0);
            assertThat(
                    java.util.Arrays.equals(
                        bytes,
                        jdbc.queryForObject(
                            "select payload_bytes from raw_record where id=?", byte[].class, raw)))
                .isTrue();
          } else if (source.equals("LIGHTSPEED_SALE_ITEMS")) {
            long before = businessVersions();
            assertThatThrownBy(() -> saleItems.ingest(bytes))
                .isInstanceOf(ConnectorFetchException.class)
                .hasFieldOrPropertyWithValue("failureType", entry.required("failureType").asText());
            assertThat(businessVersions()).isEqualTo(before);
            assertThat(
                    jdbc.queryForObject(
                        """
              select count(*) from raw_record r join ingestion_stage s on s.ingestion_run_id=r.ingestion_run_id
              where r.payload_sha256=? and s.stage='PARSED' and s.outcome='FAILED'
              """,
                        Integer.class,
                        digest))
                .isEqualTo(attempt + 1);
          } else {
            fail("Unsupported rehearsal source");
          }
          long versions = businessVersions();
          if (attempt == 0) {
            afterFirst = versions;
            firstBusinessState = businessState();
          } else {
            assertThat(versions).isEqualTo(afterFirst);
            assertThat(businessState()).isEqualTo(firstBusinessState);
          }
        }
        System.out.println(
            "Retained delivery " + original + ": two guarded attempts verified; source=" + source);
      } catch (RuntimeException | AssertionError failure) {
        throw new AssertionError(
            "Retained delivery " + original + " failed: " + failure.getClass().getSimpleName());
      }
    }
  }

  private String businessState() {
    return jdbc.queryForObject(
        """
        select jsonb_build_object(
          'headers', (select jsonb_agg(to_jsonb(c) order by id) from canonical_invoice c),
          'lines', (select jsonb_agg(to_jsonb(c) order by id) from canonical_invoice_line c),
          'sales', (select jsonb_agg(to_jsonb(c) order by id) from canonical_sale_item c))::text
        """,
        String.class);
  }

  private long businessVersions() {
    return jdbc.queryForObject(
        """
        select (select count(*) from canonical_invoice)
          +(select count(*) from canonical_invoice_line)
          +(select count(*) from canonical_sale_item)
        """,
        Long.class);
  }
}
