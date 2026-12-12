package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.StockOrderInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Parses {@code StockOrder/SearchStockOrders} pages. Headers only: CTB returns no lines. */
@Component
public class CtbStockOrderParser {
  private static final ObjectMapper MAPPER = new ObjectMapper();
  private static final DateTimeFormatter LONG_DATE =
      DateTimeFormatter.ofPattern("EEEE, d MMMM uuuu", Locale.ENGLISH)
          .withResolverStyle(ResolverStyle.STRICT);

  public List<StockOrderInput> parse(byte[] json, UUID rawRecordId) {
    return CtbEvidenceParsing.parse(rawRecordId, () -> parseHeaders(json, rawRecordId));
  }

  private static List<StockOrderInput> parseHeaders(byte[] json, UUID rawRecordId) {
    JsonNode root;
    try {
      root = MAPPER.readTree(json);
    } catch (java.io.IOException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Not valid stock-order JSON");
    }
    JsonNode data = root == null ? null : root.get("data");
    if (data == null || !data.isArray())
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Stock-order page has no data");
    List<StockOrderInput> out = new ArrayList<>();
    for (JsonNode n : data) {
      Integer proforma = integer(n.get("proformaInvoiceId"));
      out.add(
          new StockOrderInput(
              "CTB",
              requiredInt(n.get("stockOrderId")),
              text(n.get("stockOrderNo")),
              requiredDate(n.get("stockOrderDate")),
              integer(n.get("supplierId")),
              text(n.get("supplierName")),
              text(n.get("status")),
              decimal(n.get("stockOrderTotal")),
              text(n.get("invoiceReferenceNo")),
              // CTB sends -1 when no proforma invoice is attached; keep that missing.
              proforma == null || proforma <= 0 ? null : proforma,
              bool(n.get("isCreditNoteOrder")),
              bool(n.get("isTemplate")),
              rawRecordId));
    }
    return out;
  }

  private static int requiredInt(JsonNode n) {
    Integer value = integer(n);
    if (value == null || value <= 0)
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Missing or invalid stockOrderId");
    return value;
  }

  private static LocalDate requiredDate(JsonNode n) {
    String value = text(n);
    if (value == null)
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Missing stock-order date");
    try {
      return value.matches("\\d{4}-\\d{2}-\\d{2}")
          ? LocalDate.parse(value)
          : LocalDate.parse(value, LONG_DATE);
    } catch (java.time.format.DateTimeParseException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Bad stock-order date");
    }
  }

  private static Integer integer(JsonNode n) {
    if (n == null || n.isNull()) return null;
    if (n.isIntegralNumber()) return n.asInt();
    String s = n.asText().trim();
    if (s.isEmpty()) return null;
    try {
      return Integer.valueOf(s);
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Bad stock-order integer");
    }
  }

  private static BigDecimal decimal(JsonNode n) {
    if (n == null || n.isNull()) return null;
    if (n.isNumber()) return n.decimalValue();
    String s = n.asText().trim();
    if (s.isEmpty()) return null;
    try {
      return new BigDecimal(s);
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Bad stock-order total");
    }
  }

  private static Boolean bool(JsonNode n) {
    return n == null || n.isNull() ? null : n.asBoolean();
  }

  /** Blank source text (e.g. {@code invoiceReferenceNo: ""}) is missing, not a value. */
  private static String text(JsonNode n) {
    if (n == null || n.isNull()) return null;
    String s = n.asText().replace("\u0000", "").trim();
    return s.isEmpty() ? null : s;
  }
}
