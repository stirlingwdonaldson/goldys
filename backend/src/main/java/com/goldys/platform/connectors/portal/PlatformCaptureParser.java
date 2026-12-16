package com.goldys.platform.connectors.portal;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.PlatformFigureInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

final class PlatformCaptureParser {
  static final String SCHEMA = "goldys.platform-capture/1";
  static final Set<String> SOURCES = Set.of("CTB_PORTAL", "LIGHTSPEED_PORTAL");
  private static final Set<String> KINDS = Set.of("DAY", "PERIOD", "TO_DATE");
  private static final Set<String> UNITS = Set.of("AUD", "RATIO", "COUNT");
  private static final Set<String> TAX =
      Set.of("INC_TAX", "EX_TAX", "TAX_ONLY", "NOT_APPLICABLE", "UNKNOWN");
  private static final Pattern SLUG = Pattern.compile("[a-z0-9][a-z0-9-]{0,63}");
  private static final ObjectMapper MAPPER = new ObjectMapper();

  record Envelope(String source, String report, String captureId, JsonNode root) {}

  private PlatformCaptureParser() {}

  static Envelope envelope(byte[] body) {
    JsonNode root;
    try {
      root = MAPPER.readTree(body);
    } catch (IOException e) {
      throw invalid("Capture is not JSON");
    }
    if (root == null || !SCHEMA.equals(text(root, "schema")))
      throw invalid("Capture schema is not " + SCHEMA);
    String source = text(root, "source");
    if (!SOURCES.contains(source)) throw invalid("Unknown capture source");
    String report = text(root, "report");
    if (report == null || !SLUG.matcher(report).matches()) throw invalid("Invalid report name");
    String captureId = text(root, "captureId");
    try {
      UUID.fromString(captureId == null ? "" : captureId);
    } catch (IllegalArgumentException e) {
      throw invalid("Invalid capture id");
    }
    return new Envelope(source, report, captureId, root);
  }

  static List<PlatformFigureInput> figures(Envelope capture, UUID rawRecordId) {
    JsonNode root = capture.root();
    verifyDocument(root.path("document"));
    JsonNode extraction = root.path("extraction");
    if (!"OK".equals(text(extraction, "status"))) {
      String reason = text(extraction, "error");
      throw new ConnectorFetchException(
          "PORTAL_EXTRACTION_FAILED",
          "Scraper could not read " + capture.report() + ": " + truncate(reason));
    }
    Instant capturedAt = instant(text(root, "fetchedAt"));
    JsonNode figures = root.path("figures");
    if (!figures.isArray() || figures.isEmpty())
      throw invalid("Capture reported success with no figures");
    List<PlatformFigureInput> out = new ArrayList<>();
    for (JsonNode f : figures) out.add(figure(capture, f, capturedAt, rawRecordId));
    return out;
  }

  private static PlatformFigureInput figure(
      Envelope capture, JsonNode f, Instant capturedAt, UUID rawRecordId) {
    String metric = text(f, "metric");
    String scope = text(f, "scope");
    String kind = text(f, "periodKind");
    LocalDate start = date(text(f, "periodStart"));
    LocalDate end = date(text(f, "periodEnd"));
    String unit = text(f, "unit");
    String tax = text(f, "taxBasis");
    if (metric == null || !SLUG.matcher(metric).matches()) throw invalid("Invalid metric");
    if (scope == null || scope.isBlank() || scope.length() > 255) throw invalid("Invalid scope");
    if (!KINDS.contains(kind) || !UNITS.contains(unit) || !TAX.contains(tax))
      throw invalid("Invalid period kind, unit or tax basis");
    if (start.isAfter(end)) throw invalid("Figure period starts after it ends");
    BigDecimal value;
    try {
      value = new BigDecimal(text(f, "value")).setScale(6, RoundingMode.HALF_UP);
    } catch (NumberFormatException | NullPointerException e) {
      throw invalid("Figure value is not a decimal");
    }
    if (value.abs().compareTo(new BigDecimal("1e12")) >= 0) throw invalid("Figure value too large");
    return new PlatformFigureInput(
        capture.source(),
        capture.report(),
        metric,
        scope,
        kind,
        start,
        end,
        value,
        unit,
        tax,
        capturedAt,
        rawRecordId);
  }

  private static void verifyDocument(JsonNode document) {
    String expected = text(document, "sha256");
    String encoded = text(document, "base64");
    if (expected == null || encoded == null) throw invalid("Capture has no source document");
    try {
      byte[] bytes = Base64.getDecoder().decode(encoded);
      String actual = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
      if (!actual.equalsIgnoreCase(expected)) throw invalid("Source document digest mismatch");
    } catch (IllegalArgumentException e) {
      throw invalid("Source document is not base64");
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  private static String text(JsonNode node, String field) {
    JsonNode v = node == null ? null : node.get(field);
    return v == null || v.isNull() ? null : v.asText();
  }

  private static LocalDate date(String value) {
    try {
      return LocalDate.parse(value == null ? "" : value);
    } catch (DateTimeParseException e) {
      throw invalid("Invalid figure date");
    }
  }

  private static Instant instant(String value) {
    try {
      return java.time.OffsetDateTime.parse(value == null ? "" : value).toInstant();
    } catch (DateTimeParseException e) {
      throw invalid("Invalid capture time");
    }
  }

  private static String truncate(String reason) {
    if (reason == null) return "no reason given";
    return reason.length() > 300 ? reason.substring(0, 300) : reason;
  }

  private static ConnectorFetchException invalid(String message) {
    return new ConnectorFetchException("PORTAL_CAPTURE_INVALID", message);
  }
}
