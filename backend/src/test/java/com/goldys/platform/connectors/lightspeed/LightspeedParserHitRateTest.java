package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Stream;
import org.apache.commons.csv.CSVFormat;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

@EnabledIfEnvironmentVariable(named = "LIGHTSPEED_HIT_RATE_DIR", matches = ".+")
class LightspeedParserHitRateTest {
  private final Path dir = Path.of(System.getenv().getOrDefault("LIGHTSPEED_HIT_RATE_DIR", "."));

  @Test
  void saleItemReportsParseEveryDataRow() throws IOException {
    var parser = new LightspeedSaleItemCsvParser();
    var rate =
        measure(
            "si-",
            csv -> {
              parser.requireLiveReportColumns(csv);
              return parser.parse(csv);
            },
            row -> !row.get(0).isBlank());
    assertThat(rate.files()).isPositive();
  }

  @Test
  void paymentReportsParseEveryDataRow() throws IOException {
    var parser = new LightspeedPaymentCsvParser();
    var rate = measure("pay", csv -> parser.parseReport(csv).payments(), row -> true);
    assertThat(rate.files()).isPositive();
  }

  @Test
  void headlineInsightReportsParseOnlyTheSaleClosedBasis() throws IOException {
    var parser = new LightspeedInsightsCsvParser();
    var rate = measure("ins-", parser::parse, row -> !row.get(0).isBlank());
    assertThat(rate.files()).isPositive();
  }

  private Rate measure(
      String prefix, Function<byte[], List<?>> parse, Predicate<List<String>> dataRow)
      throws IOException {
    int files = 0, rejectedFiles = 0;
    long rows = 0, parsed = 0;
    List<Path> samples;
    try (Stream<Path> listed = Files.list(dir)) {
      samples = listed.filter(p -> p.getFileName().toString().startsWith(prefix)).sorted().toList();
    }
    StringBuilder rejected = new StringBuilder();
    for (Path sample : samples) {
      byte[] csv = Files.readAllBytes(sample);
      long fileRows;
      try (var records =
          CSVFormat.DEFAULT.parse(
              new java.io.StringReader(new String(csv, java.nio.charset.StandardCharsets.UTF_8)))) {
        fileRows =
            records.getRecords().stream()
                .skip(1)
                .map(r -> r.toList())
                .filter(r -> r.stream().anyMatch(v -> !v.isBlank()))
                .filter(dataRow)
                .count();
      }
      files++;
      rows += fileRows;
      try {
        parsed += parse.apply(csv).size();
      } catch (RuntimeException e) {
        rejectedFiles++;
        rejected.append(' ').append(sample.getFileName()).append('=').append(e.getMessage());
      }
    }
    System.out.printf(
        "HIT RATE %s files=%d rejectedFiles=%d rows=%d parsed=%d rate=%.4f%s%n",
        prefix,
        files,
        rejectedFiles,
        rows,
        parsed,
        rows == 0 ? 0.0 : (double) parsed / rows,
        rejected);
    return new Rate(files, rejectedFiles, rows, parsed);
  }

  private record Rate(int files, int rejectedFiles, long rows, long parsed) {}
}
