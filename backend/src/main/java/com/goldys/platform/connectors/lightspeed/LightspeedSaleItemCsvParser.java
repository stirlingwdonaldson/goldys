package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Component;

@Component
public class LightspeedSaleItemCsvParser {

  static final List<String> REQUIRED_LIVE_COLUMNS =
      List.of(
          "Sales Data Receipt Line ID",
          "Sales Data Sale Closed Date",
          "Sales Data Product Quantity",
          "Sales Data Total Inc Tax",
          "Sales Data Total Tax");

  static final List<String> REVIEWED_LIVE_COLUMNS =
      List.of(
          "Products Product Name",
          "Products POS Category Name",
          "Sales Data Total Ex Tax",
          "Advanced Dimensions Sold Price Inc Tax",
          "Sales Data Cost Inc Tax",
          "Sales Data Order Type",
          "Sales Data Sale Type",
          "Staff Sale Closed Staff Name",
          "Register Closed Register Name",
          "Tables Table Number",
          "Site Numeric ID",
          "Sales Data Sale Closed Minute 10",
          "Sales Adjustments Gross Sale Inc Tax",
          "Sales Adjustments Gross Sale Ex Tax",
          "Sales Adjustments Total Adjustment Amount Inc Tax",
          "Sales Adjustments Total Adjustment Amount Ex Tax",
          "Sales Adjustments Adjustment Type",
          "Sales Adjustments Adjustment Reason",
          "Sales Adjustments Adjustment Level",
          "Sales Adjustments Promotion Name");

  public List<LightspeedSaleItem> parse(byte[] csv) {
    List<CSVRecord> records = readAll(csv);
    if (records.isEmpty()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Empty Lightspeed sale-items CSV");
    }

    Map<String, Integer> columns = columnIndex(records.get(0));
    require(columns, "Sales Data Receipt Line ID", "Sales Data Sale Closed Date");

    List<LightspeedSaleItem> out = new ArrayList<>();
    for (int i = 1; i < records.size(); i++) {
      CSVRecord r = records.get(i);
      if (text(r, columns, "Sales Data Receipt Line ID") == null) {
        continue;
      }
      out.add(
          new LightspeedSaleItem(
              text(r, columns, "Sales Data Receipt Line ID"),
              date(r, columns, "Sales Data Sale Closed Date"),
              text(r, columns, "Saleline Payments Sale Number"),
              text(r, columns, "Products Product Name"),
              text(r, columns, "Products Product Number"),
              text(r, columns, "Products SKU"),
              text(r, columns, "Products POS Category Name"),
              decimal(r, columns, "Sales Data Product Quantity"),
              money(r, columns, "Sales Data Total Inc Tax"),
              money(r, columns, "Advanced Dimensions Sold Price Inc Tax"),
              money(r, columns, "Sales Data Total Tax"),
              money(r, columns, "Sales Data Cost Inc Tax"),
              text(r, columns, "Sales Data Order Type"),
              text(r, columns, "Sales Data Sale Type"),
              text(r, columns, "Staff Sale Closed Staff Name"),
              text(r, columns, "Register Closed Register Name"),
              text(r, columns, "Tables Table Number"),
              new com.goldys.platform.semantic.SaleAdjustment(
                  money(r, columns, "Sales Data Total Ex Tax"),
                  money(r, columns, "Sales Adjustments Gross Sale Inc Tax"),
                  money(r, columns, "Sales Adjustments Gross Sale Ex Tax"),
                  money(r, columns, "Sales Adjustments Total Adjustment Amount Inc Tax"),
                  money(r, columns, "Sales Adjustments Total Adjustment Amount Ex Tax"),
                  text(r, columns, "Sales Adjustments Adjustment Type"),
                  text(r, columns, "Sales Adjustments Adjustment Reason"),
                  text(r, columns, "Sales Adjustments Adjustment Level"),
                  text(r, columns, "Sales Adjustments Promotion Name")),
              siteNumber(r, columns),
              saleClosedTenMinuteTime(r, columns)));
    }
    return out;
  }

  void requireReceiptLineGrain(byte[] csv) {
    for (String name : header(csv)) {
      if (name.startsWith("Saleline Payments ")
          || name.startsWith("Payments ")
          || name.startsWith("Payment Data ")
          || name.equals("Product Salelines Product ID"))
        throw new ConnectorFetchException(
            "UNSAFE_REPORT_GRAIN",
            "Sale-item report includes an unsafe payment/product join; retain raw evidence and review the source report");
    }
  }

  List<String> requireLiveReportColumns(byte[] csv) {
    List<String> header = header(csv);
    List<String> missing =
        REQUIRED_LIVE_COLUMNS.stream().filter(name -> !header.contains(name)).toList();
    if (!missing.isEmpty())
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH",
          "Sale-item report is missing required columns: " + String.join(", ", missing));
    return REVIEWED_LIVE_COLUMNS.stream().filter(name -> !header.contains(name)).toList();
  }

  private static List<String> header(byte[] csv) {
    try (var in = new InputStreamReader(new ByteArrayInputStream(csv), StandardCharsets.UTF_8);
        var records = CSVFormat.DEFAULT.parse(in)) {
      var rows = records.iterator();
      if (!rows.hasNext()) return List.of();
      List<String> names = new ArrayList<>();
      for (String column : rows.next()) names.add(column.trim());
      return names;
    } catch (IOException | UncheckedIOException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Malformed sale-item CSV", e);
    }
  }

  private static java.time.LocalTime saleClosedTenMinuteTime(
      CSVRecord row, Map<String, Integer> columns) {
    String value = text(row, columns, "Sales Data Sale Closed Minute 10");
    if (value == null) return null;
    try {
      java.time.LocalTime time =
          value.contains(":")
              ? java.time.LocalTime.parse(value)
              : java.time.LocalTime.parse(
                  String.format("%04d", Integer.parseInt(value)),
                  java.time.format.DateTimeFormatter.ofPattern("HHmm")
                      .withResolverStyle(java.time.format.ResolverStyle.STRICT));
      if (time.getMinute() % 10 != 0 || time.getSecond() != 0 || time.getNano() != 0)
        throw new IllegalArgumentException();
      return time;
    } catch (RuntimeException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Invalid sale-closed ten-minute bucket");
    }
  }

  private static Long siteNumber(CSVRecord row, Map<String, Integer> columns) {
    String value = text(row, columns, "Site Numeric ID");
    if (value == null) return null;
    try {
      long site = Long.parseLong(value);
      if (site <= 0) throw new NumberFormatException();
      return site;
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Invalid site identifier in sale-item CSV");
    }
  }

  private static List<CSVRecord> readAll(byte[] csv) {
    try (var in = new InputStreamReader(new ByteArrayInputStream(csv), StandardCharsets.UTF_8)) {
      return CSVFormat.DEFAULT.parse(in).getRecords();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static Map<String, Integer> columnIndex(CSVRecord header) {
    Map<String, Integer> out = new HashMap<>();
    for (int i = 0; i < header.size(); i++) {
      out.put(header.get(i).trim(), i);
    }
    return out;
  }

  private static void require(Map<String, Integer> columns, String... names) {
    for (String name : names) {
      if (!columns.containsKey(name)) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "Missing column '" + name + "' in Lightspeed sale-items CSV");
      }
    }
  }

  private static LocalDate date(CSVRecord r, Map<String, Integer> columns, String name) {
    String value = text(r, columns, name);
    try {
      return LocalDate.parse(value);
    } catch (RuntimeException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Bad date '" + value + "' in Lightspeed sale-items CSV", e);
    }
  }

  private static BigDecimal money(CSVRecord r, Map<String, Integer> columns, String name) {
    String value = text(r, columns, name);
    if (value == null || value.isBlank()) {
      return null;
    }
    try {
      return new BigDecimal(value.replace("$", "").replace(",", "").trim());
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH",
          "Bad amount '" + value + "' in Lightspeed sale-items CSV",
          e);
    }
  }

  private static BigDecimal decimal(CSVRecord r, Map<String, Integer> columns, String name) {
    String value = text(r, columns, name);
    if (value == null || value.isBlank()) {
      return null;
    }
    try {
      return new BigDecimal(value.replace(",", "").trim());
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH",
          "Bad quantity '" + value + "' in Lightspeed sale-items CSV",
          e);
    }
  }

  private static String text(CSVRecord r, Map<String, Integer> columns, String name) {
    Integer i = columns.get(name);
    if (i == null) {
      return null;
    }
    String v = r.get(i);
    return v == null || v.isBlank() ? null : v;
  }
}
