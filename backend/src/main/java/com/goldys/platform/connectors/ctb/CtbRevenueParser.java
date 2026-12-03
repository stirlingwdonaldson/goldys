package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class CtbRevenueParser {
  private static final ObjectMapper MAPPER = new ObjectMapper();

  private final VenueClock venueClock;

  private static final long TICKS_PER_SECOND = 10_000_000L;
  private static final long EPOCH_TICKS = 621_355_968_000_000_000L;

  public CtbRevenueParser(VenueClock venueClock) {
    this.venueClock = venueClock;
  }

  public List<CtbRevenue> parse(byte[] json) {
    return parse(json, Integer.MAX_VALUE);
  }

  public List<CtbRevenue> parse(byte[] json, int maxRows) {
    if (maxRows < 0) throw new IllegalArgumentException("Negative revenue row limit");
    JsonNode root;
    try {
      root = MAPPER.readTree(json);
    } catch (Exception e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Invalid CTB revenue JSON");
    }
    JsonNode data = root == null ? null : root.get("data");
    if (data == null || !data.isArray()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "CTB revenue data must be an array");
    }
    if (data.size() > maxRows)
      throw new IllegalArgumentException("Retained revenue page row limit exceeded");
    List<CtbRevenue> out = new ArrayList<>();
    for (JsonNode n : data) {
      out.add(
          new CtbRevenue(
              n.get("revenueId").asLong(),
              toLocalDate(n.get("revenueDate").asLong()),
              n.get("businessDepartmentName").asText(),
              decimal(n.get("kitchenRevenueTotal")),
              decimal(n.get("totalSales")),
              decimal(n.get("GSTTotal")),
              n.get("outletName").asText()));
    }
    return out;
  }

  private LocalDate toLocalDate(long ticks) {
    Instant instant = Instant.ofEpochSecond((ticks - EPOCH_TICKS) / TICKS_PER_SECOND);
    return instant.atZone(venueClock.zone()).toLocalDate();
  }

  private static BigDecimal decimal(JsonNode n) {
    return n == null || n.isNull() ? null : n.decimalValue();
  }
}
