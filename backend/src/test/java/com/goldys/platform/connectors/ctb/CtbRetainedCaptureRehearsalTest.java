package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalStockCountIngest;
import com.goldys.platform.canonical.CanonicalStocktakeIngest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/** Private retained source bytes; mocked facades cannot publish or retire canonical membership. */
@EnabledIfEnvironmentVariable(named = "GOLDYS_CTB_RETAINED_DIRECTORY", matches = ".+")
class CtbRetainedCaptureRehearsalTest {
  @Test
  void originalPagesPassOccurrenceParsingAndRefreshTransportValidation() throws Exception {
    Path directory = Path.of(System.getenv("GOLDYS_CTB_RETAINED_DIRECTORY"));
    var manifest =
        new ObjectMapper().readTree(Files.readAllBytes(directory.resolve("manifest.json")));
    var parser = new CtbStocktakeParser();
    assertThat(manifest.size()).isEqualTo(6);
    for (int parent : new int[] {41, 45}) {
      int expected = parent == 41 ? 420 : 422;
      LocalDate date = LocalDate.parse(parent == 41 ? "2026-11-04" : "2026-11-24");
      var client = mock(CtbClient.class);
      var headers = mock(CanonicalStocktakeIngest.class);
      var counts = mock(CanonicalStockCountIngest.class);
      // Header scaffolding supplies independently observed date context; detail bytes are original.
      String header =
          "{\"data\":[{\"stocktakeId\":" + parent + ",\"stocktakeDate\":\"" + date + "\"}]}";
      when(client.searchStocktakes(0, 200)).thenReturn(new CtbClient.CtbPage(header, 1));
      var unique = new LinkedHashMap<Integer, String>();
      int occurrences = 0;
      int page = 0;
      for (var entry : manifest) {
        if (!entry.path("source_record_ref").asText().equals("stocktake:" + parent)) continue;
        Path file = directory.resolve(entry.path("id").asText() + ".json");
        byte[] bytes = Files.readAllBytes(file);
        assertThat(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)))
            .isEqualTo(entry.path("payload_sha256").asText());
        var rows =
            parser.parseStocktakeLineOccurrences(
                bytes, UUID.fromString(entry.path("id").asText()), parent, date);
        assertThat(rows.size()).isEqualTo(entry.path("rows").asInt());
        for (var row : rows) {
          String previous = unique.putIfAbsent(row.value().lineId(), row.sourceText());
          if (previous != null) assertThat(row.sourceText()).isEqualTo(previous);
        }
        occurrences += rows.size();
        when(client.getStocktakeDetail(parent, page++ * 200, 200))
            .thenReturn(
                new CtbClient.CtbPage(
                    new String(bytes, java.nio.charset.StandardCharsets.UTF_8),
                    entry.path("totalCount").asInt()));
      }
      assertThat(page).isEqualTo(3);
      assertThat(occurrences).isEqualTo(expected);
      assertThat(unique).hasSize(expected);
      new CtbStocktakeRefresh(parser, headers, counts).fetch(client, payload -> UUID.randomUUID());
      verify(counts)
          .recordAll(
              argThat(
                  rows ->
                      rows.size() == expected
                          && rows.stream()
                              .allMatch(
                                  row ->
                                      row.stocktakeId() == parent
                                          && row.countedDate().equals(date))));
      System.out.println(
          "Retained stocktake "
              + parent
              + ": accepted="
              + expected
              + ", held=0, rejected=0; transport only, membership replacement unproven");
    }
  }
}
