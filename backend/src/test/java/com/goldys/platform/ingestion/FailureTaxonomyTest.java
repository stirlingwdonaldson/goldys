package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.ingestion.FailureTaxonomy.FailureClass;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class FailureTaxonomyTest {
  private static final Path MAIN = Path.of("src/main/java");

  private static final Pattern RAISING_FILE =
      Pattern.compile(
          "ConnectorFetchException|recordQualification|recordFailure|recordException|ConnectorFailureScope|recordPollFailure|recordSftpPollNote|failureType");

  private static final Pattern FAILURE_SHAPED_LITERAL =
      Pattern.compile("\"([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)\"");

  private static final Pattern RAISED_AT_CALL =
      Pattern.compile(
          "(?:new\\s+ConnectorFetchException|record(?:Qualification|Failure|Exception|PollFailure|SftpPollFailure|SftpPollNote))\\(\\s*(?:[^,()\"]+,\\s*)?\"([A-Z][A-Z0-9_]*)\"");

  private static final Set<String> NOT_INGESTION_FAILURE_TYPES =
      Set.of(
          "ACK_PENDING",
          "CTB_PORTAL",
          "LIGHTSPEED_PORTAL",
          "PLATFORM_SCRAPER",
          "INC_TAX",
          "EX_TAX",
          "TAX_ONLY",
          "NOT_APPLICABLE",
          "TO_DATE",
          "COOKING_METHOD",
          "DISH_TYPE",
          "EQUIPMENT_OPTIONS",
          "INGREDIENT_METHODS",
          "MAJOR_FLAVOUR",
          "MAJOR_INGREDIENT",
          "NO_SHOW",
          "WALK_IN",
          "NO_NEW_DATA",
          "NOT_FOUND",
          "NOT_PERMITTED",
          "NOT_CONFIGURED",
          "VALIDATION_FAILED",
          "WORKSPACE_CONFLICT",
          "RECOMPUTATION_PENDING",
          "DUPLICATE_DELIVERY",
          "INVOICE_WITHHELD",
          "TRANSIENT_EXECUTION_FAILURE",
          "PROCESSING_REQUIRES_REVIEW",
          "MISSING_PAYMENT_AMOUNT",
          "MISSING_RECONCILIATION_STATUS",
          "MISSING_SALE_NUMBER",
          "ROW_WIDTH_MISMATCH",
          "PAYMENT_PUBLICATION_FAILED",
          "PAYMENT_REPORT_WITHHELD",
          "CLASSIFIED_SOURCE_FAILURE",
          "PROCESSING_EXCEPTION",
          "SOURCE_AUTHENTICATION_FAILED",
          "SOURCE_ACCESS_DENIED",
          "SOURCE_RATE_LIMITED",
          "SOURCE_FILE_DELIVERY_FAILED",
          "SOURCE_FETCH_FAILED",
          "SOURCE_PROCESSING_FAILED",
          "SOURCE_REPORT_WITHHELD",
          "SOURCE_PUBLICATION_HELD",
          "SOURCE_IDENTITY_WITHHELD",
          "SOURCE_SIGN_IN_NEEDED");

  @Test
  void everyFailureTypeRaisedInMainCodeIsClassified() throws IOException {
    var unclassified = new TreeMap<String, Set<String>>();
    try (Stream<Path> files = Files.walk(MAIN)) {
      for (Path file : files.filter(p -> p.toString().endsWith(".java")).toList()) {
        String text = Files.readString(file);
        if (!RAISING_FILE.matcher(text).find()) continue;
        var candidates = new TreeSet<String>();
        FAILURE_SHAPED_LITERAL.matcher(text).results().forEach(m -> candidates.add(m.group(1)));
        RAISED_AT_CALL.matcher(text).results().forEach(m -> candidates.add(m.group(1)));
        for (String type : candidates)
          if (FailureTaxonomy.registered(type).isEmpty()
              && !NOT_INGESTION_FAILURE_TYPES.contains(type))
            unclassified
                .computeIfAbsent(type, k -> new TreeSet<>())
                .add(MAIN.relativize(file).toString());
      }
    }
    assertThat(unclassified)
        .as(
            "Classify each failure type in FailureTaxonomy, or list it in NOT_INGESTION_FAILURE_TYPES if it is not an ingestion_failure type")
        .isEmpty();
  }

  @Test
  void theScanFindsTypesRaisedThroughVariablesAndCalls() throws IOException {
    String tanda =
        Files.readString(MAIN.resolve("com/goldys/platform/connectors/tanda/TandaClient.java"));
    String runner =
        Files.readString(MAIN.resolve("com/goldys/platform/ingestion/ConnectorRunner.java"));
    assertThat(FAILURE_SHAPED_LITERAL.matcher(tanda).results().map(m -> m.group(1)))
        .contains("TANDA_TOKEN_REJECTED");
    assertThat(RAISED_AT_CALL.matcher(runner).results().map(m -> m.group(1)))
        .contains("UNEXPECTED", "EXECUTOR_REJECTED");
  }

  @Test
  void exclusionsAreNotAlsoClassified() {
    assertThat(NOT_INGESTION_FAILURE_TYPES)
        .noneMatch(type -> FailureTaxonomy.registered(type).isPresent());
  }

  @Test
  void everyNeedsReviewAndFalseFlagTypeIsANoteAndOnlyThose() {
    for (String type : FailureTaxonomy.registeredTypes()) {
      FailureClass failureClass = FailureTaxonomy.typeClass(type);
      assertThat(IngestionFailure.isNoteType(type))
          .as(type + " is " + failureClass)
          .isEqualTo(!failureClass.failsRun());
    }
    assertThat(FailureTaxonomy.typesOf(FailureClass.NEEDS_REVIEW))
        .contains("CTB_REVENUE_CAPTURE_HELD", "TANDA_PUBLICATION_HELD", "INVOICE_IDENTITY_WITHHELD")
        .allMatch(IngestionFailure::isNoteType);
  }

  @Test
  void onlyRecoverableAndNonRecoverableFailRuns() {
    assertThat(FailureClass.RECOVERABLE.failsRun()).isTrue();
    assertThat(FailureClass.NON_RECOVERABLE.failsRun()).isTrue();
    assertThat(FailureClass.NEEDS_REVIEW.failsRun()).isFalse();
    assertThat(FailureClass.FALSE_FLAG.failsRun()).isFalse();
  }

  @Test
  void unknownTypesFailRunsUntilClassified() {
    assertThat(FailureTaxonomy.typeClass("SOMETHING_NEW")).isEqualTo(FailureClass.NON_RECOVERABLE);
    assertThat(IngestionFailure.isNoteType("SOMETHING_NEW")).isFalse();
  }

  @Test
  void rowClassAccountsForNotesAndCompanions() {
    assertThat(FailureTaxonomy.classify("PROCESSING_CANONICALIZED_FAILED", "ctb-invoices", false))
        .isEqualTo(FailureClass.RECOVERABLE);
    assertThat(FailureTaxonomy.classify("PROCESSING_CANONICALIZED_FAILED", "ctb-invoices", true))
        .isEqualTo(FailureClass.FALSE_FLAG);
    assertThat(
            FailureTaxonomy.classify(
                "RECEIPT_EVIDENCE_UNVERIFIED", "lightspeed-receipt-mapping-scope", true))
        .isEqualTo(FailureClass.FALSE_FLAG);
    assertThat(
            FailureTaxonomy.classify("RECEIPT_EVIDENCE_UNVERIFIED", "lightspeed-sale-items", true))
        .isEqualTo(FailureClass.FALSE_FLAG);
    assertThat(FailureTaxonomy.classify("CONNECTOR_TRUNCATED", "opentable-api", true))
        .isEqualTo(FailureClass.NEEDS_REVIEW);
  }

  @Test
  void coverageClosableTypesAreTransportFailures() {
    assertThat(FailureTaxonomy.coverageClosableTypes())
        .allMatch(type -> FailureTaxonomy.typeClass(type) == FailureClass.RECOVERABLE)
        .contains("RUN_INTERRUPTED", "CONNECTOR_AUTH_FAILED", "CONNECTOR_FETCH_FAILED")
        .doesNotContain("CONNECTOR_SCHEMA_MISMATCH", "PROCESSING_PARSED_FAILED");
  }
}
