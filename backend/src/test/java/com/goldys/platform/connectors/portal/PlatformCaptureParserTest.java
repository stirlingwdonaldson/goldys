package com.goldys.platform.connectors.portal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PlatformCaptureParserTest {
  private static final byte[] DOC = "<table>report</table>".getBytes(StandardCharsets.UTF_8);

  private static String bundle(String sha, String status, String figures) throws Exception {
    String digest =
        sha != null
            ? sha
            : HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(DOC));
    return """
        {"schema":"goldys.platform-capture/1","captureId":"%s","source":"LIGHTSPEED_PORTAL",
         "report":"sales-summary","fetchedAt":"2026-12-16T07:00:00+00:00","venueDate":"2026-12-16",
         "document":{"contentType":"text/html","sha256":"%s","base64":"%s"},
         "extraction":{"status":"%s","error":"No table with headers","checks":[]},
         "figures":%s}
        """
        .formatted(
            UUID.randomUUID(), digest, Base64.getEncoder().encodeToString(DOC), status, figures);
  }

  private static final String ONE =
      """
      [{"metric":"gross-sales","scope":"site:96181","periodKind":"DAY","periodStart":"2026-12-15",
        "periodEnd":"2026-12-15","value":"16042.73","unit":"AUD","taxBasis":"INC_TAX"}]
      """;

  private static java.util.List<com.goldys.platform.canonical.PlatformFigureInput> parse(
      String json) {
    var envelope = PlatformCaptureParser.envelope(json.getBytes(StandardCharsets.UTF_8));
    return PlatformCaptureParser.figures(envelope, UUID.randomUUID());
  }

  @Test
  void readsFiguresWhenTheDocumentDigestMatches() throws Exception {
    var figures = parse(bundle(null, "OK", ONE));
    assertThat(figures)
        .singleElement()
        .satisfies(
            f -> {
              assertThat(f.sourceSystem()).isEqualTo("LIGHTSPEED_PORTAL");
              assertThat(f.periodStart()).isEqualTo(LocalDate.of(2026, 12, 15));
              assertThat(f.value()).isEqualByComparingTo(new BigDecimal("16042.73"));
            });
  }

  @Test
  void storesValuesAtTheColumnScaleSoRepeatCapturesAreTheSameFact() throws Exception {
    var figures = parse(bundle(null, "OK", ONE.replace("16042.73", "43268.94268960326")));
    assertThat(figures.getFirst().value()).isEqualTo(new BigDecimal("43268.942690"));
  }

  @Test
  void rejectsATamperedDocument() throws Exception {
    assertThatThrownBy(() -> parse(bundle("0".repeat(64), "OK", ONE)))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("digest");
  }

  @Test
  void aFailedExtractionIsAFailureNotAnEmptySuccess() throws Exception {
    assertThatThrownBy(() -> parse(bundle(null, "FAILED", "[]")))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("could not read");
    assertThatThrownBy(() -> parse(bundle(null, "OK", "[]"))).hasMessageContaining("no figures");
  }

  @Test
  void rejectsAnUnknownSource() {
    assertThatThrownBy(
            () ->
                PlatformCaptureParser.envelope(
                    "{\"schema\":\"goldys.platform-capture/1\",\"source\":\"CTB\"}"
                        .getBytes(StandardCharsets.UTF_8)))
        .hasMessageContaining("source");
  }
}
