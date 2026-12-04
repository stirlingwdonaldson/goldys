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
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Component;

@Component
public class LightspeedPaymentCsvParser {

  public record RejectedRow(long rowNumber, String reasonCode, LocalDate observedDate) {}

  public record Report(
      List<LightspeedPayment> payments,
      List<RejectedRow> rejectedRows,
      List<Long> acceptedRowNumbers,
      long recordCount) {
    public Report {
      payments = List.copyOf(payments);
      rejectedRows = List.copyOf(rejectedRows);
      acceptedRowNumbers = List.copyOf(acceptedRowNumbers);
    }
  }

  public List<LightspeedPayment> parse(byte[] csv) {
    Report report = parseReport(csv);
    if (!report.rejectedRows().isEmpty()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Payment report contains quarantined rows");
    }
    return report.payments();
  }

  public Report parseReport(byte[] csv) {
    List<CSVRecord> records = readAll(csv);
    if (records.isEmpty()) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Empty Lightspeed payments CSV");
    }

    Map<String, Integer> columns = columnIndex(records.get(0));
    require(columns, "Payment Data Created Date", "Payments Sale Number", "Payment Data Amount");

    List<LightspeedPayment> out = new ArrayList<>();
    List<RejectedRow> rejected = new ArrayList<>();
    List<Long> acceptedNumbers = new ArrayList<>();
    var keys = new HashSet<String>();
    for (int i = 1; i < records.size(); i++) {
      CSVRecord r = records.get(i);
      if (r.stream().allMatch(String::isBlank)) {
        continue;
      }
      LocalDate observedDate = observedDate(r, columns);

      String sale = text(r, columns, "Payments Sale Number");
      if (sale != null && observedDate != null) {
        var key =
            String.join(
                "|",
                sale,
                Objects.toString(text(r, columns, "Payment Data Payment Type Code"), ""),
                Objects.toString(text(r, columns, "Register Closed Register Code"), ""),
                observedDate.toString());
        if (!keys.add(key)) {
          throw new ConnectorFetchException(
              "UNSAFE_PAYMENT_GRAIN",
              "Payment report repeats a sale/type/register/date key; review report grouping before importing");
        }
      }
      String reason = null;
      if (r.size() != records.getFirst().size()) reason = "ROW_WIDTH_MISMATCH";
      else if (sale == null) reason = "MISSING_SALE_NUMBER";
      else if (observedDate == null) reason = "INVALID_PAYMENT_DATE";
      else if (text(r, columns, "Payment Data Amount") == null) reason = "MISSING_PAYMENT_AMOUNT";
      else if (text(r, columns, "Payment Data Reconciled") == null)
        reason = "MISSING_RECONCILIATION_STATUS";
      if (reason != null) {
        rejected.add(new RejectedRow(r.getRecordNumber(), reason, observedDate));
        continue;
      }
      try {
        validateText(r, columns);
        out.add(payment(r, columns));
        acceptedNumbers.add(r.getRecordNumber());
      } catch (ConnectorFetchException invalidValue) {
        rejected.add(
            new RejectedRow(r.getRecordNumber(), invalidValue.failureType(), observedDate));
      }
    }
    return new Report(out, rejected, acceptedNumbers, records.size());
  }

  private static void validateText(CSVRecord row, Map<String, Integer> columns) {
    for (String name :
        List.of(
            "Payments Sale Number",
            "Payment Data Payment Type Code",
            "Payment Data Payment Type Name",
            "Payment Data Payment Source Type",
            "Payment Data LS Pay Payment Mode",
            "Payment Data Clearing Account",
            "Payment Data Reconciled",
            "Register Closed Register Code",
            "Register Closed Register Name",
            "Staff Sale Closed Staff Name",
            "Staff Sale Closed Staff Code",
            "Site Numeric ID",
            "Customer Name")) {
      String value = text(row, columns, name);
      int max = name.equals("Payment Data Reconciled") ? 64 : 255;
      if (value != null
          && (value.codePointCount(0, value.length()) > max || value.indexOf('\0') >= 0))
        throw new ConnectorFetchException(
            "INVALID_PAYMENT_TEXT", "Payment text exceeds canonical storage limits");
    }
    String ref =
        String.join(
            "|",
            text(row, columns, "Payments Sale Number"),
            Objects.toString(text(row, columns, "Payment Data Payment Type Code"), ""),
            Objects.toString(text(row, columns, "Register Closed Register Code"), ""),
            text(row, columns, "Payment Data Created Date"));
    if (ref.codePointCount(0, ref.length()) > 512)
      throw new ConnectorFetchException(
          "INVALID_PAYMENT_IDENTITY", "Payment identity exceeds canonical storage limits");
  }

  private static LocalDate observedDate(CSVRecord r, Map<String, Integer> columns) {
    try {
      return LocalDate.parse(text(r, columns, "Payment Data Created Date"));
    } catch (RuntimeException invalidDate) {
      return null;
    }
  }

  private static LightspeedPayment payment(CSVRecord r, Map<String, Integer> columns) {
    return new LightspeedPayment(
        date(r, columns, "Payment Data Created Date"),
        text(r, columns, "Payments Sale Number"),
        text(r, columns, "Payment Data Payment Type Code"),
        text(r, columns, "Payment Data Payment Type Name"),
        text(r, columns, "Payment Data Payment Source Type"),
        text(r, columns, "Payment Data LS Pay Payment Mode"),
        text(r, columns, "Payment Data Clearing Account"),
        money(r, columns, "Payment Data Amount"),
        money(r, columns, "Payment Data Tip"),
        money(r, columns, "Payment Data Tendered"),
        money(r, columns, "Payment Data Payment Surcharge"),
        integer(r, columns, "Payment Data Number Of Payments"),
        integer(r, columns, "Payment Data Number of Tips"),
        text(r, columns, "Payment Data Reconciled"),
        text(r, columns, "Register Closed Register Code"),
        text(r, columns, "Register Closed Register Name"),
        text(r, columns, "Staff Sale Closed Staff Name"),
        text(r, columns, "Staff Sale Closed Staff Code"),
        text(r, columns, "Site Numeric ID"),
        text(r, columns, "Customer Name"));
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
      if (out.putIfAbsent(header.get(i).trim(), i) != null) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Duplicate Lightspeed payments CSV header");
      }
    }
    return out;
  }

  private static void require(Map<String, Integer> columns, String... names) {
    for (String name : names) {
      if (!columns.containsKey(name)) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "Missing column '" + name + "' in Lightspeed payments CSV");
      }
    }
  }

  private static LocalDate date(CSVRecord r, Map<String, Integer> columns, String name) {
    String value = text(r, columns, name);
    try {
      return LocalDate.parse(value);
    } catch (RuntimeException e) {
      throw new ConnectorFetchException(
          "INVALID_PAYMENT_DATE", "Invalid payment date in Lightspeed payments CSV");
    }
  }

  private static BigDecimal money(CSVRecord r, Map<String, Integer> columns, String name) {
    String value = text(r, columns, name);
    if (value == null || value.isBlank()) {
      return null;
    }
    try {
      BigDecimal amount = new BigDecimal(value.replace("$", "").replace(",", "").trim());
      BigDecimal normalized = amount.stripTrailingZeros();

      if (normalized.scale() > 4 || (long) normalized.precision() - normalized.scale() > 10)
        throw new ConnectorFetchException(
            "PAYMENT_AMOUNT_OUT_OF_RANGE", "Payment amount exceeds canonical precision");
      return normalized;
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "INVALID_PAYMENT_AMOUNT", "Invalid payment amount in Lightspeed payments CSV");
    }
  }

  private static Integer integer(CSVRecord r, Map<String, Integer> columns, String name) {
    String value = text(r, columns, name);
    if (value == null || value.isBlank()) {
      return null;
    }
    try {
      return Integer.parseInt(value.trim());
    } catch (NumberFormatException e) {
      throw new ConnectorFetchException(
          "INVALID_PAYMENT_COUNT", "Invalid payment count in Lightspeed payments CSV");
    }
  }

  private static String text(CSVRecord r, Map<String, Integer> columns, String name) {
    Integer i = columns.get(name);
    if (i == null || i >= r.size()) {
      return null;
    }
    String v = r.get(i);
    return v == null || v.isBlank() ? null : v;
  }
}
