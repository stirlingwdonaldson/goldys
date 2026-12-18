package com.goldys.platform.application;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

final class WeeklyReportWorkbook {
  private WeeklyReportWorkbook() {}

  private record NumberCell(Number value, String unit) {}

  private static Object numeric(Number value, String unit) {
    return value == null ? null : new NumberCell(value, unit);
  }

  private record Sheet(String name, List<List<Object>> rows) {}

  static final String TITLE = "Goldy's weekly report";
  static final String WEEK_TO_DATE_TITLE = TITLE + " — Week to date";

  static byte[] render(WeeklyReport report) {
    return render(report, null);
  }

  static boolean weekToDate(WeeklyReport report, LocalDate today) {
    return today != null && !report.to().isBefore(today);
  }

  static byte[] render(WeeklyReport report, LocalDate today) {
    String title = weekToDate(report, today) ? WEEK_TO_DATE_TITLE : TITLE;
    List<Sheet> sheets = new ArrayList<>();
    List<List<Object>> summary = new ArrayList<>();
    summary.add(row(title));
    summary.add(row("From", report.from(), "To", report.to()));
    summary.add(row("Generated", report.generatedAt(), "Timezone", report.timezone()));
    summary.add(
        row(
            "Definition",
            WeeklyReportIssuance.DEFINITION_VERSION,
            "Calculation",
            WeeklyReportIssuance.CALCULATION_VERSION));
    summary.add(
        row(
            "Missing cells are unavailable, not zero. Known totals may be incomplete. Qualifications remain part of this report."));
    summary.add(
        row(
            "Week",
            "Section",
            "Field",
            "Unit",
            "Value",
            "Status",
            "Assessment",
            "Withheld reason"));
    List<List<Object>> notes = new ArrayList<>();
    notes.add(row("Week", "Section", "Field", "Unit", "Status", "Qualification"));
    List<List<Object>> targets = new ArrayList<>();
    targets.add(row("Week", "Field", "Value", "Effective from", "Source"));
    List<List<Object>> waste = new ArrayList<>();
    waste.add(
        row(
            "Week",
            "Reason",
            "Original reasons",
            "Lines",
            "Valued lines",
            "Value AUD",
            "Share of known value",
            "Reason coverage by lines",
            "Reason coverage by value"));
    List<List<Object>> stock = new ArrayList<>();
    stock.add(
        row(
            "Week",
            "Count date",
            "Stocktake",
            "Lines",
            "Valued lines",
            "Value AUD",
            "Partial",
            "Locked"));
    for (var week : report.weeks()) {
      List<List<Object>> detail = new ArrayList<>();
      detail.add(row(title, week.start(), week.end()));
      detail.add(row("Generated", report.generatedAt(), "Timezone", report.timezone()));
      var headings = row("Section", "Field", "Unit", "Status");
      headings.addAll(week.dates());
      headings.addAll(row("Weekly value", "Assessment", "Withheld reason"));
      detail.add(headings);
      for (var field : week.rows()) {
        var assessment = week.assessments() == null ? null : week.assessments().get(field.id());
        Object outcome = assessment == null ? null : assessment.outcome();
        Object reason = assessment == null ? null : assessment.reason();
        summary.add(
            row(
                week.start(),
                field.section(),
                field.label(),
                field.unit(),
                numeric(field.total(), field.unit()),
                field.status(),
                outcome,
                reason));
        var values = row(field.section(), field.label(), field.unit(), field.status());
        for (int day = 0; day < field.days().size(); day++) {
          boolean toCome = today != null && week.dates().get(day).isAfter(today);
          values.add(toCome ? null : numeric(field.days().get(day), field.unit()));
        }
        values.addAll(row(numeric(field.total(), field.unit()), outcome, reason));
        detail.add(values);
        for (String note : field.notes())
          notes.add(
              row(
                  week.start(),
                  field.section(),
                  field.label(),
                  field.unit(),
                  field.status(),
                  note));
      }
      sheets.add(new Sheet(week.start().toString(), detail));
      for (var target : week.targets())
        targets.add(
            row(
                week.start(),
                target.id(),
                target.value(),
                target.effectiveFrom(),
                target.source()));
      var w = week.wastage();
      waste.add(
          row(
              week.start(),
              "All recorded wastage",
              "",
              w.lines(),
              w.valuedLines(),
              w.value(),
              null,
              w.reasonCoverageLines(),
              w.reasonCoverageValue()));
      for (var r : w.reasons())
        waste.add(
            row(
                week.start(),
                r.reason(),
                String.join(" | ", r.originalReasons()),
                r.lines(),
                r.valuedLines(),
                r.value(),
                r.shareOfValue(),
                w.reasonCoverageLines(),
                w.reasonCoverageValue()));
      for (var c : week.stockCounts())
        stock.add(
            row(
                week.start(),
                c.date(),
                c.stocktakeId(),
                c.lines(),
                c.valuedLines(),
                c.value(),
                c.partial() == null ? "Unknown" : c.partial(),
                c.locked() == null ? "Unknown" : c.locked()));
    }
    sheets.addFirst(new Sheet("Summary", summary));
    sheets.add(new Sheet("Field notes", notes));
    sheets.add(new Sheet("Targets", targets));
    sheets.add(new Sheet("Wastage reasons", waste));
    sheets.add(new Sheet("Stock counts", stock));
    return zip(sheets);
  }

  private static List<Object> row(Object... values) {
    return new ArrayList<>(Arrays.asList(values));
  }

  private static byte[] zip(List<Sheet> sheets) {
    String ns = "http://schemas.openxmlformats.org/";
    Map<String, String> files = new LinkedHashMap<>();
    StringBuilder overrides = new StringBuilder();
    StringBuilder names = new StringBuilder();
    StringBuilder relationships = new StringBuilder();
    for (int i = 0; i < sheets.size(); i++) {
      int number = i + 1;
      overrides
          .append("<Override PartName=\"/xl/worksheets/sheet")
          .append(number)
          .append(
              ".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
      names
          .append("<sheet name=\"")
          .append(xml(sheets.get(i).name()))
          .append("\" sheetId=\"")
          .append(number)
          .append("\" r:id=\"rId")
          .append(number)
          .append("\"/>");
      relationships
          .append("<Relationship Id=\"rId")
          .append(number)
          .append("\" Type=\"")
          .append(ns)
          .append("officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet")
          .append(number)
          .append(".xml\"/>");
      files.put("xl/worksheets/sheet" + number + ".xml", sheet(sheets.get(i)));
    }
    files.put(
        "[Content_Types].xml",
        "<Types xmlns=\""
            + ns
            + "package/2006/content-types\">"
            + "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>"
            + "<Default Extension=\"xml\" ContentType=\"application/xml\"/>"
            + "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>"
            + "<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>"
            + overrides
            + "</Types>");
    files.put(
        "_rels/.rels",
        "<Relationships xmlns=\""
            + ns
            + "package/2006/relationships\">"
            + "<Relationship Id=\"rId1\" Type=\""
            + ns
            + "officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
    files.put(
        "xl/workbook.xml",
        "<workbook xmlns=\""
            + ns
            + "spreadsheetml/2006/main\" xmlns:r=\""
            + ns
            + "officeDocument/2006/relationships\"><sheets>"
            + names
            + "</sheets></workbook>");
    files.put(
        "xl/_rels/workbook.xml.rels",
        "<Relationships xmlns=\""
            + ns
            + "package/2006/relationships\">"
            + relationships
            + "<Relationship Id=\"styles\" Type=\""
            + ns
            + "officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>");
    files.put(
        "xl/styles.xml",
        """
        <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
        <fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Arial"/></font></fonts>
        <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF18384A"/></patternFill></fill></fills>
        <borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
        <cellXfs count="5"><xf fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="0" fillId="0" borderId="0" xfId="0" numFmtId="4" applyNumberFormat="1"/><xf fontId="0" fillId="0" borderId="0" xfId="0" numFmtId="10" applyNumberFormat="1"/><xf fontId="0" fillId="0" borderId="0" xfId="0" numFmtId="7" applyNumberFormat="1"/></cellXfs>
        <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
        </styleSheet>
        """);
    try {
      var bytes = new ByteArrayOutputStream();
      try (var zip = new ZipOutputStream(bytes, StandardCharsets.UTF_8)) {
        for (var file : files.entrySet()) {
          var entry = new ZipEntry(file.getKey());
          entry.setTime(0);
          zip.putNextEntry(entry);
          zip.write(file.getValue().getBytes(StandardCharsets.UTF_8));
          zip.closeEntry();
        }
      }
      return bytes.toByteArray();
    } catch (IOException failure) {
      throw new IllegalStateException("Report workbook could not be generated", failure);
    }
  }

  private static String sheet(Sheet sheet) {
    StringBuilder result =
        new StringBuilder(
            "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetViews><sheetView workbookViewId=\"0\"/></sheetViews><cols><col min=\"1\" max=\"1\" width=\"24\" customWidth=\"1\"/><col min=\"2\" max=\"2\" width=\"42\" customWidth=\"1\"/><col min=\"3\" max=\"14\" width=\"22\" customWidth=\"1\"/></cols><sheetData>");
    for (int i = 0; i < sheet.rows().size(); i++) {
      result.append("<row r=\"").append(i + 1).append("\">");
      List<Object> values = sheet.rows().get(i);
      for (int c = 0; c < values.size(); c++) {
        Object value = values.get(c);
        if (value == null) continue;
        String ref = column(c) + (i + 1);
        if (value instanceof Number || value instanceof NumberCell) {
          Number number = value instanceof NumberCell typed ? typed.value() : (Number) value;
          int style =
              value instanceof NumberCell typed
                  ? switch (typed.unit()) {
                    case "PERCENT" -> 3;
                    case "AUD" -> 4;
                    default -> 2;
                  }
                  : 2;
          String numeric =
              number instanceof BigDecimal decimal ? decimal.toPlainString() : number.toString();
          result
              .append("<c r=\"")
              .append(ref)
              .append("\" s=\"")
              .append(style)
              .append("\"><v>")
              .append(numeric)
              .append("</v></c>");
        } else {
          result
              .append("<c r=\"")
              .append(ref)
              .append("\" t=\"inlineStr\" s=\"")
              .append(i == 0 ? 1 : 0)
              .append("\"><is><t xml:space=\"preserve\">")
              .append(xml(value.toString()))
              .append("</t></is></c>");
        }
      }
      result.append("</row>");
    }
    return result.append("</sheetData></worksheet>").toString();
  }

  private static String column(int index) {
    StringBuilder value = new StringBuilder();
    for (int n = index + 1; n > 0; n = (n - 1) / 26) value.insert(0, (char) ('A' + (n - 1) % 26));
    return value.toString();
  }

  private static String xml(String value) {
    if (value.length() > 32767
        || value
            .codePoints()
            .anyMatch(
                c ->
                    !(c == 9
                        || c == 10
                        || c == 13
                        || (c >= 32 && c <= 0xD7FF)
                        || (c >= 0xE000 && c <= 0xFFFD)
                        || (c >= 0x10000 && c <= 0x10FFFF))))
      throw new IllegalArgumentException("Report text cannot be represented safely in Excel");
    return value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
        .replace("'", "&apos;");
  }
}
