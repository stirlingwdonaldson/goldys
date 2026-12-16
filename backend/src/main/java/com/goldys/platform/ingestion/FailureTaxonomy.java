package com.goldys.platform.ingestion;

import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

public final class FailureTaxonomy {
  public enum FailureClass {
    FALSE_FLAG,
    NEEDS_REVIEW,
    RECOVERABLE,
    NON_RECOVERABLE;

    public boolean failsRun() {
      return this == RECOVERABLE || this == NON_RECOVERABLE;
    }
  }

  private static final Map<String, FailureClass> CLASSES =
      Map.ofEntries(
          Map.entry("SALE_ITEM_METADATA_UNOBSERVED", FailureClass.FALSE_FLAG),
          Map.entry("INVENTORY_REPLAY_WITHHELD", FailureClass.FALSE_FLAG),
          Map.entry("PAYMENT_REPLAY_WITHHELD", FailureClass.FALSE_FLAG),
          Map.entry("RECIPE_COST_REPLAY_WITHHELD", FailureClass.FALSE_FLAG),
          Map.entry("RECIPE_INGREDIENT_REPLAY_WITHHELD", FailureClass.FALSE_FLAG),
          Map.entry("OPENTABLE_REVIEW_REPLAY_WITHHELD", FailureClass.FALSE_FLAG),
          Map.entry("PARENT_IMPORT_FAILED", FailureClass.FALSE_FLAG),
          Map.entry("RECEIPT_EVIDENCE_UNVERIFIED", FailureClass.FALSE_FLAG),
          Map.entry("SALE_ITEM_COLUMNS_UNOBSERVED", FailureClass.NEEDS_REVIEW),
          Map.entry("SOURCE_COVERAGE_UNVERIFIED", FailureClass.NEEDS_REVIEW),
          Map.entry("SOURCE_TIMEZONE_UNVERIFIED", FailureClass.NEEDS_REVIEW),
          Map.entry("INVOICE_IDENTITY_WITHHELD", FailureClass.NEEDS_REVIEW),
          Map.entry("INVOICE_REVISION_WITHHELD", FailureClass.NEEDS_REVIEW),
          Map.entry("INVENTORY_PARENT_CAPTURE_HELD", FailureClass.NEEDS_REVIEW),
          Map.entry("PAYMENT_ROWS_QUARANTINED", FailureClass.NEEDS_REVIEW),
          Map.entry("PAYMENT_REVISION_HELD", FailureClass.NEEDS_REVIEW),
          Map.entry("DAILY_SALES_EMPTY_UNVERIFIED", FailureClass.NEEDS_REVIEW),
          Map.entry("PDF_ENRICHMENT_INCOMPLETE", FailureClass.NEEDS_REVIEW),
          Map.entry("SFTP_DELIVERY_HELD", FailureClass.NEEDS_REVIEW),
          Map.entry("SFTP_PROCESSING_FAILED", FailureClass.NEEDS_REVIEW),
          Map.entry("CTB_REVENUE_CAPTURE_HELD", FailureClass.NEEDS_REVIEW),
          Map.entry("TANDA_PUBLICATION_HELD", FailureClass.NEEDS_REVIEW),
          Map.entry("OPENTABLE_SIGN_IN_NEEDED", FailureClass.NEEDS_REVIEW),
          Map.entry("PROCESSING_PARSED_FAILED", FailureClass.RECOVERABLE),
          Map.entry("PROCESSING_CANONICALIZED_FAILED", FailureClass.RECOVERABLE),
          Map.entry("PROCESSING_ENRICHED_FAILED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_AUTH_FAILED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_PERMISSION_DENIED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_FETCH_FAILED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_RATE_LIMITED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_BROWSER_FAILED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_HTTP_REJECTED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_INCOMPLETE", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_SCHEMA_MISMATCH", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_TRUNCATED", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_FETCH_TRUNCATED", FailureClass.RECOVERABLE),
          Map.entry("PORTAL_EXTRACTION_FAILED", FailureClass.RECOVERABLE),
          Map.entry("PORTAL_CAPTURE_INVALID", FailureClass.RECOVERABLE),
          Map.entry("UNSAFE_REPORT_GRAIN", FailureClass.RECOVERABLE),
          Map.entry("UNSAFE_DAILY_SALES_BASIS", FailureClass.RECOVERABLE),
          Map.entry("UNSAFE_PAYMENT_GRAIN", FailureClass.RECOVERABLE),
          Map.entry("UNVERIFIED_PRODUCT_REPORT_SCOPE", FailureClass.RECOVERABLE),
          Map.entry("LEGACY_SALE_ITEM_REPLAY_WITHHELD", FailureClass.RECOVERABLE),
          Map.entry("AMBIGUOUS_INVOICE_IDENTITY", FailureClass.RECOVERABLE),
          Map.entry("INVALID_PAYMENT_AMOUNT", FailureClass.RECOVERABLE),
          Map.entry("INVALID_PAYMENT_COUNT", FailureClass.RECOVERABLE),
          Map.entry("INVALID_PAYMENT_DATE", FailureClass.RECOVERABLE),
          Map.entry("INVALID_PAYMENT_IDENTITY", FailureClass.RECOVERABLE),
          Map.entry("INVALID_PAYMENT_TEXT", FailureClass.RECOVERABLE),
          Map.entry("PAYMENT_AMOUNT_OUT_OF_RANGE", FailureClass.RECOVERABLE),
          Map.entry("UNEXPECTED", FailureClass.RECOVERABLE),
          Map.entry("AUTH_FAILED", FailureClass.RECOVERABLE),
          Map.entry("SCHEMA_MISMATCH", FailureClass.RECOVERABLE),
          Map.entry("NETWORK_ERROR", FailureClass.RECOVERABLE),
          Map.entry("CONNECTOR_HTTP_FAILED", FailureClass.RECOVERABLE),
          Map.entry("RUN_INTERRUPTED", FailureClass.RECOVERABLE),
          Map.entry("RUN_TIMED_OUT", FailureClass.RECOVERABLE),
          Map.entry("EXECUTOR_REJECTED", FailureClass.RECOVERABLE),
          Map.entry("SFTP_LIST_FAILED", FailureClass.RECOVERABLE),
          Map.entry("SFTP_DOWNLOAD_FAILED", FailureClass.RECOVERABLE),
          Map.entry("SFTP_RETRY_CHECK_FAILED", FailureClass.RECOVERABLE),
          Map.entry("SFTP_PROCESSING_INCOMPLETE", FailureClass.RECOVERABLE),
          Map.entry("SFTP_MARK_PROCESSED_FAILED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_NOT_CONFIGURED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_TOKEN_FILE", FailureClass.RECOVERABLE),
          Map.entry("TANDA_TOKEN_REJECTED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_ACCESS_DENIED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_RATE_LIMITED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_HTTP_ERROR", FailureClass.RECOVERABLE),
          Map.entry("TANDA_INTERRUPTED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_NETWORK_ERROR", FailureClass.RECOVERABLE),
          Map.entry("TANDA_SCHEMA_MISMATCH", FailureClass.RECOVERABLE),
          Map.entry("TANDA_PAGE_LIMIT", FailureClass.RECOVERABLE),
          Map.entry("TANDA_VALIDATION_FAILED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_PROOF_FAILED", FailureClass.RECOVERABLE),
          Map.entry("TANDA_CAPTURE_FAILED", FailureClass.RECOVERABLE),
          Map.entry("UNCLASSIFIED_SOURCE_FAILURE", FailureClass.NON_RECOVERABLE));

  private static final Set<String> COVERAGE_CLOSABLE =
      Set.of(
          "RUN_INTERRUPTED",
          "RUN_TIMED_OUT",
          "EXECUTOR_REJECTED",
          "CONNECTOR_AUTH_FAILED",
          "CONNECTOR_FETCH_FAILED",
          "CONNECTOR_RATE_LIMITED",
          "CONNECTOR_BROWSER_FAILED",
          "TANDA_TOKEN_REJECTED",
          "TANDA_RATE_LIMITED",
          "TANDA_HTTP_ERROR",
          "TANDA_INTERRUPTED",
          "TANDA_NETWORK_ERROR");

  private FailureTaxonomy() {}

  public static Optional<FailureClass> registered(String failureType) {
    return Optional.ofNullable(failureType == null ? null : CLASSES.get(failureType));
  }

  static FailureClass typeClass(String failureType) {
    return registered(failureType).orElse(FailureClass.NON_RECOVERABLE);
  }

  static boolean isNoteType(String failureType) {
    return !typeClass(failureType).failsRun();
  }

  public static FailureClass classify(String failureType, String connectorName, boolean note) {
    FailureClass type = typeClass(failureType);
    if (!note) return type;
    if (connectorName != null && connectorName.endsWith("-scope")) return FailureClass.FALSE_FLAG;
    if (!type.failsRun()) return type;
    return failureType.startsWith("PROCESSING_")
        ? FailureClass.FALSE_FLAG
        : FailureClass.NEEDS_REVIEW;
  }

  static Set<String> coverageClosableTypes() {
    return COVERAGE_CLOSABLE;
  }

  static Set<String> typesOf(FailureClass failureClass) {
    return CLASSES.entrySet().stream()
        .filter(e -> e.getValue() == failureClass)
        .map(Map.Entry::getKey)
        .collect(Collectors.toUnmodifiableSet());
  }

  static Set<String> registeredTypes() {
    return CLASSES.keySet();
  }
}
