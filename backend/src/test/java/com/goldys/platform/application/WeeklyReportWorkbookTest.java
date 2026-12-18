package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.io.*;
import java.math.BigDecimal;
import java.util.*;
import java.util.zip.ZipInputStream;
import javax.xml.parsers.DocumentBuilderFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.w3c.dom.*;

class WeeklyReportWorkbookTest {
  private static final ObjectMapper JSON = new ObjectMapper().registerModule(new JavaTimeModule());

  @ParameterizedTest
  @ValueSource(strings = {"complete", "empty", "mixed_two_weeks", "cost_tax_withdrawn"})
  void preservesEveryBaselineFieldDailyValueUnitStatusAndQualification(String scenario)
      throws Exception {
    WeeklyReport report;
    try (var input =
        getClass().getResourceAsStream("/weekly-report-output/" + scenario + ".json")) {
      report = JSON.readValue(input, WeeklyReport.class);
    }
    if (scenario.equals("mixed_two_weeks")) {
      var rows = report.weeks().getFirst().rows();
      var rate =
          rows.stream()
              .filter(r -> r.id().equals("total_wastage_percent"))
              .findFirst()
              .orElseThrow();
      assertThat(rate.total()).isNull();
      assertThat(rate.notes()).anyMatch(n -> n.contains("unknown included costs"));
      assertThat(
              rows.stream()
                  .filter(r -> r.id().equals("total_wastage"))
                  .findFirst()
                  .orElseThrow()
                  .total())
          .isEqualByComparingTo("23.25");
    }
    byte[] bytes = WeeklyReportWorkbook.render(report);
    assertThat(WeeklyReportWorkbook.render(report)).containsExactly(bytes);
    var files = unzip(bytes);
    assertThat(files).containsKeys("[Content_Types].xml", "xl/workbook.xml", "xl/styles.xml");
    int weekIndex = 2;
    for (var week : report.weeks()) {
      var cells = cells(files.get("xl/worksheets/sheet" + weekIndex++ + ".xml"));
      int row = 4;
      for (var field : week.rows()) {
        assertThat(cells.get("A" + row)).isEqualTo(field.section());
        assertThat(cells.get("B" + row)).isEqualTo(field.label());
        assertThat(cells.get("C" + row)).isEqualTo(field.unit());
        assertThat(cells.get("D" + row)).isEqualTo(field.status());
        for (int d = 0; d < 7; d++)
          assertNumeric(cells.get("" + (char) ('E' + d) + row), field.days().get(d));
        assertNumeric(cells.get("L" + row), field.total());
        row++;
      }
    }
    var notes = cells(files.get("xl/worksheets/sheet" + (report.weeks().size() + 2) + ".xml"));
    int noteRow = 2;
    for (var week : report.weeks())
      for (var field : week.rows())
        for (String note : field.notes()) {
          assertThat(notes.get("F" + noteRow++)).isEqualTo(note);
        }
    for (var xml : files.entrySet()) if (xml.getKey().endsWith(".xml")) parse(xml.getValue());
  }

  @Test
  void summaryAndDetailUsePercentageFormatForTheSameRetainedRatio() throws Exception {
    WeeklyReport report;
    try (var input = getClass().getResourceAsStream("/weekly-report-output/complete.json")) {
      report = JSON.readValue(input, WeeklyReport.class);
    }
    var files = unzip(WeeklyReportWorkbook.render(report));
    assertThat(files.get("xl/worksheets/sheet1.xml"))
        .contains("<c r=\"E12\" s=\"3\"><v>-0.12500000</v></c>");
    assertThat(files.get("xl/worksheets/sheet2.xml"))
        .contains("<c r=\"L9\" s=\"3\"><v>-0.12500000</v></c>");
    assertThat(files.get("xl/styles.xml")).contains("numFmtId=\"10\"");
  }

  @Test
  void formulaLookingTextIsLiteralWhileKnownZeroAndMissingRemainDistinct() throws Exception {
    WeeklyReport baseline;
    try (var input = getClass().getResourceAsStream("/weekly-report-output/empty.json")) {
      baseline = JSON.readValue(input, WeeklyReport.class);
    }
    var original = baseline.weeks().getFirst();
    var field =
        new WeeklyReport.Row(
            "private",
            "Sales",
            "=HYPERLINK(\"https://invalid\")",
            "AUD",
            Arrays.asList(BigDecimal.ZERO, null, null, null, null, null, null),
            BigDecimal.ZERO,
            "QUALIFIED",
            List.of("+SUM(1,2) <&>"));
    var week =
        new WeeklyReport.Week(
            original.start(),
            original.end(),
            original.dates(),
            List.of(field),
            original.targets(),
            original.wastage(),
            original.stockCounts(),
            Map.of(
                "private",
                new WeeklyReport.Assessment(
                    WeeklyReport.AssessmentOutcome.WITHHELD,
                    WeeklyReport.AssessmentReason.INCOMPLETE_EVIDENCE)));
    var report =
        new WeeklyReport(
            baseline.from(),
            baseline.to(),
            baseline.generatedAt(),
            baseline.timezone(),
            List.of(week));
    var files = unzip(WeeklyReportWorkbook.render(report));
    var detail = cells(files.get("xl/worksheets/sheet2.xml"));
    assertThat(detail.get("B4")).isEqualTo(field.label());
    assertThat(detail.get("E4")).isEqualTo("0");
    assertThat(files.get("xl/worksheets/sheet2.xml")).contains("<c r=\"E4\" s=\"4\"><v>0</v></c>");
    assertThat(detail.get("F4")).isNull();
    assertThat(detail.get("M4")).isEqualTo("WITHHELD");
    assertThat(detail.get("N4")).isEqualTo("INCOMPLETE_EVIDENCE");
    assertThat(cells(files.get("xl/worksheets/sheet3.xml")).get("F2")).isEqualTo("+SUM(1,2) <&>");
    for (String xml : files.values()) {
      assertThat(xml).doesNotContain("<f>", "<f ", "externalLink", "vbaProject");
    }
  }

  @Test
  void weekToDateExportTitlesTheFileAndBlanksDaysStillToCome() throws Exception {
    WeeklyReport report;
    try (var input = getClass().getResourceAsStream("/weekly-report-output/complete.json")) {
      report = JSON.readValue(input, WeeklyReport.class);
    }
    var week = report.weeks().getFirst();
    var today = week.dates().get(2);
    var files = unzip(WeeklyReportWorkbook.render(report, today));
    assertThat(cells(files.get("xl/worksheets/sheet1.xml")).get("A1"))
        .isEqualTo("Goldy's weekly report — Week to date");
    var detail = cells(files.get("xl/worksheets/sheet2.xml"));
    assertThat(detail.get("A1")).isEqualTo("Goldy's weekly report — Week to date");
    var field = week.rows().getFirst();
    assertNumeric(detail.get("E4"), field.days().get(0));
    assertNumeric(detail.get("G4"), field.days().get(2));
    for (String column : List.of("H", "I", "J", "K")) assertThat(detail.get(column + "4")).isNull();
    assertNumeric(detail.get("L4"), field.total());

    var finished = week.end().plusDays(1);
    assertThat(WeeklyReportWorkbook.render(report, finished))
        .containsExactly(WeeklyReportWorkbook.render(report));
    assertThat(
            cells(
                    unzip(WeeklyReportWorkbook.render(report, finished))
                        .get("xl/worksheets/sheet1.xml"))
                .get("A1"))
        .isEqualTo("Goldy's weekly report");
  }

  private static void assertNumeric(String actual, BigDecimal expected) {
    if (expected == null) assertThat(actual).isNull();
    else assertThat(new BigDecimal(actual)).isEqualByComparingTo(expected);
  }

  private static Map<String, String> unzip(byte[] bytes) throws Exception {
    Map<String, String> files = new HashMap<>();
    try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
      for (var entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry())
        files.put(
            entry.getName(),
            new String(zip.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
    }
    return files;
  }

  private static Map<String, String> cells(String xml) throws Exception {
    var document = parse(xml);
    Map<String, String> cells = new HashMap<>();
    var nodes = document.getElementsByTagName("c");
    for (int i = 0; i < nodes.getLength(); i++) {
      var cell = (Element) nodes.item(i);
      cells.put(cell.getAttribute("r"), cell.getTextContent());
    }
    return cells;
  }

  private static Document parse(String xml) throws Exception {
    var factory = DocumentBuilderFactory.newInstance();
    factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
    return factory
        .newDocumentBuilder()
        .parse(new ByteArrayInputStream(xml.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
  }
}
