package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.StockVarianceInput.Line;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class CtbStockVarianceParser {
  private static final ObjectMapper MAPPER =
      new ObjectMapper().enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS);

  record Page(List<Line> lines, BigDecimal varianceTotal) {}

  Page parse(byte[] json, UUID rawRecordId) {
    return CtbEvidenceParsing.parse(rawRecordId, () -> page(json));
  }

  private static Page page(byte[] json) {
    JsonNode data;
    try {
      data = MAPPER.readTree(json).path("data");
    } catch (java.io.IOException e) {
      throw mismatch("Not valid stock variance JSON");
    }
    if (!data.path("items").isArray()) throw mismatch("Stock variance report has no items");
    List<Line> lines = new ArrayList<>();
    for (JsonNode item : data.path("items")) lines.add(line(item));
    return new Page(lines, number(data.path("varianceReportSummary"), "varianceTotal"));
  }

  private static Line line(JsonNode item) {
    if (!item.path("stockSupplierId").canConvertToInt())
      throw mismatch("Stock variance row has no stockSupplierId");
    return new Line(
        item.path("stockSupplierId").intValue(),
        text(item.path("supplierStockCode")),
        text(item.path("stockDesc")),
        text(item.path("stockCategoryName")),
        text(item.path("stockUOM")),
        number(item, "supplierCost"),
        number(item, "startCount"),
        number(item, "purchaseCount"),
        number(item, "stockSold"),
        number(item, "tsoh"),
        number(item, "endCount"),
        number(item, "variance"),
        number(item, "varianceAmount"));
  }

  private static BigDecimal number(JsonNode node, String field) {
    if (!node.path(field).isNumber()) throw mismatch("Stock variance row has no " + field);
    return node.path(field).decimalValue();
  }

  private static String text(JsonNode node) {
    if (!node.isValueNode() || node.isNull()) return null;
    String value = node.asText().replace("\u0000", "").trim();
    return value.isEmpty() ? null : value;
  }

  private static ConnectorFetchException mismatch(String message) {
    return new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", message);
  }
}
