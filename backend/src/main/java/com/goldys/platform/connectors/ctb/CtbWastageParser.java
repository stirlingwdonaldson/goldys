package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.ProductNameKey;
import com.goldys.platform.canonical.WastageInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Parses CTB's wastage-detail envelope ({@code
 * WastageRecord/GetWastageRecordDetailByWastageRecordId}) into canonical wastage inputs. Wastage
 * has no stock code in the source, so product identity is the normalized {@code stockDesc}. CTB
 * JSON may contain literal {@code \u0000} escapes; string fields are sanitised before they reach a
 * canonical column.
 */
@Component
public class CtbWastageParser {
  private static final ObjectMapper MAPPER = new ObjectMapper();
  private static final List<DateTimeFormatter> DATE_FORMATS =
      List.of(
          DateTimeFormatter.ofPattern("EEEE, d MMMM uuuu", Locale.ENGLISH),
          DateTimeFormatter.ISO_LOCAL_DATE);

  public List<WastageInput> parse(byte[] json, UUID rawRecordId) {
    JsonNode data = data(json);
    List<WastageInput> out = new ArrayList<>();
    for (JsonNode n : data) {
      out.add(
          new WastageInput(
              "CTB",
              requiredInt(n.get("wastageRecordId"), "wastageRecordId"),
              requiredInt(n.get("wastageRecordDetailId"), "wastageRecordDetailId"),
              requiredDate(n.get("recordDate")),
              ProductNameKey.normalize(sanitize(n.get("stockDesc"))),
              requiredDecimal(n.get("quantity"), "quantity"),
              decimal(n.get("cost")),
              sanitize(n.get("reason")),
              sanitize(n.get("supplierName")),
              sanitize(n.get("unitOfMeasurementName")),
              sanitize(n.get("unitSize")),
              recipeId(n.get("recipeId")),
              rawRecordId));
    }
    // Collapse exact-duplicate lines so a repeated source row is not double-counted.
    return new ArrayList<>(new LinkedHashSet<>(out));
  }

  static JsonNode data(byte[] json) {
    JsonNode root;
    try {
      root = MAPPER.readTree(json);
    } catch (Exception e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Non-JSON CTB wastage response");
    }
    JsonNode data = root == null ? null : root.get("data");
    if (data == null || !data.isArray())
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "CTB wastage response requires a data array");
    return data;
  }

  private static LocalDate requiredDate(JsonNode n) {
    if (n == null || n.isNull() || n.asText().isBlank()) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Missing wastage record date");
    }
    String text = n.asText().trim();
    // CTB sends a long-form English date ("Wednesday, 21 October 2026", captured live
    // 2026-10-23). ISO is still accepted so already-normalized inputs keep working.
    for (DateTimeFormatter format : DATE_FORMATS) {
      try {
        return LocalDate.parse(text, format);
      } catch (DateTimeParseException e) {
        // try the next accepted format
      }
    }
    throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Invalid wastage record date");
  }

  /**
   * CTB uses {@code -1} for "no recipe" (a plain stock item); anything non-positive is not a real
   * recipe id, so it is recorded as absent rather than as a bogus link.
   */
  private static Integer recipeId(JsonNode n) {
    Integer id = integer(n);
    return id == null || id <= 0 ? null : id;
  }

  static int requiredInt(JsonNode n, String field) {
    if (n == null || n.isNull()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Missing integer field " + field);
    }
    if (n.isIntegralNumber()) {
      if (!n.canConvertToInt())
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Integer field is out of range: " + field);
      return n.asInt();
    }
    String s = n.asText();
    try {
      return Integer.parseInt(s.trim());
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Invalid integer field " + field);
    }
  }

  private static BigDecimal requiredDecimal(JsonNode n, String field) {
    if (n == null || n.isNull()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Missing decimal field " + field);
    }
    if (n.isNumber()) {
      return n.decimalValue();
    }
    String s = n.asText();
    if (s == null || s.isBlank()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Missing decimal field " + field);
    }
    try {
      return new BigDecimal(s.trim());
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Invalid decimal field " + field);
    }
  }

  private static Integer integer(JsonNode n) {
    if (n == null || n.isNull()) {
      return null;
    }
    if (n.isIntegralNumber()) {
      return n.asInt();
    }
    String s = n.asText();
    if (s == null || s.isBlank()) {
      return null;
    }
    try {
      return Integer.valueOf(s.trim());
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static BigDecimal decimal(JsonNode n) {
    if (n == null || n.isNull()) {
      return null;
    }
    if (n.isNumber()) {
      return n.decimalValue();
    }
    String s = n.asText();
    if (s == null || s.isBlank()) {
      return null;
    }
    try {
      return new BigDecimal(s.trim());
    } catch (NumberFormatException e) {
      return null;
    }
  }

  private static String sanitize(JsonNode n) {
    if (n == null || n.isNull()) {
      return null;
    }
    return n.asText().replace("\u0000", "");
  }
}
