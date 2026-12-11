package com.goldys.platform.ingestion;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

final class IngestionDiagnostics {
  private IngestionDiagnostics() {}

  static String type(String type) {
    return type != null && type.matches("[A-Z][A-Z0-9_]{0,63}")
        ? type
        : "UNCLASSIFIED_SOURCE_FAILURE";
  }

  static String historicalType(String storedType) {
    if (storedType == null) return "UNCLASSIFIED_SOURCE_FAILURE";
    return switch (storedType) {
      case "AUTH_FAILED",
          "CONNECTOR_AUTH_FAILED",
          "TANDA_TOKEN_REJECTED",
          "TANDA_NOT_CONFIGURED",
          "TANDA_TOKEN_FILE" ->
          "SOURCE_AUTHENTICATION_FAILED";
      case "OPENTABLE_SIGN_IN_NEEDED" -> "SOURCE_SIGN_IN_NEEDED";
      case "CONNECTOR_PERMISSION_DENIED", "TANDA_ACCESS_DENIED" -> "SOURCE_ACCESS_DENIED";
      case "CONNECTOR_SCHEMA_MISMATCH", "SCHEMA_MISMATCH", "TANDA_SCHEMA_MISMATCH" ->
          "CONNECTOR_SCHEMA_MISMATCH";
      case "TANDA_RATE_LIMITED", "CONNECTOR_RATE_LIMITED" -> "SOURCE_RATE_LIMITED";
      case "RUN_INTERRUPTED" -> "RUN_INTERRUPTED";
      case "SFTP_LIST_FAILED",
          "SFTP_DOWNLOAD_FAILED",
          "SFTP_RETRY_CHECK_FAILED",
          "SFTP_PROCESSING_FAILED",
          "SFTP_PROCESSING_INCOMPLETE",
          "SFTP_MARK_PROCESSED_FAILED" ->
          "SOURCE_FILE_DELIVERY_FAILED";
      case "CONNECTOR_FETCH_FAILED", "CONNECTOR_HTTP_FAILED", "NETWORK_ERROR", "UNEXPECTED" ->
          "SOURCE_FETCH_FAILED";
      case "PROCESSING_PARSED_FAILED",
          "PROCESSING_CANONICALIZED_FAILED",
          "PROCESSING_ENRICHED_FAILED" ->
          "SOURCE_PROCESSING_FAILED";
      case "CONNECTOR_TRUNCATED",
          "UNSAFE_REPORT_GRAIN",
          "UNSAFE_DAILY_SALES_BASIS",
          "LEGACY_SALE_ITEM_REPLAY_WITHHELD" ->
          "SOURCE_REPORT_WITHHELD";
      case "TANDA_PUBLICATION_HELD",
          "SFTP_DELIVERY_HELD",
          "CTB_REVENUE_CAPTURE_HELD",
          "INVENTORY_PARENT_CAPTURE_HELD",
          "INVENTORY_REPLAY_WITHHELD" ->
          "SOURCE_PUBLICATION_HELD";
      case "INVOICE_IDENTITY_WITHHELD", "INVOICE_REVISION_WITHHELD" -> "SOURCE_IDENTITY_WITHHELD";
      case "RECEIPT_EVIDENCE_UNVERIFIED", "SALE_ITEM_METADATA_UNOBSERVED" ->
          "SOURCE_COVERAGE_UNVERIFIED";
      default -> "UNCLASSIFIED_SOURCE_FAILURE";
    };
  }

  static String source(String source) {
    return Set.of(
                "CTB",
                "LIGHTSPEED",
                "OPENTABLE",
                "TANDA",
                "DEPUTY",
                "MARKETMAN",
                "GOOGLE",
                "WEATHER")
            .contains(source == null ? "" : source)
        ? source
        : "OTHER";
  }

  static String detail(String type) {
    return switch (type(type)) {
      case "AUTH_FAILED",
          "CONNECTOR_AUTH_FAILED",
          "TANDA_TOKEN_REJECTED",
          "TANDA_NOT_CONFIGURED",
          "TANDA_TOKEN_FILE" ->
          "Source authentication failed; check connector credentials/configuration without sharing their values";
      case "OPENTABLE_SIGN_IN_NEEDED" ->
          "OpenTable sign-in needed; reservation outcomes after the last capture stay missing until someone signs in from Data health, Sync OpenTable";
      case "CONNECTOR_PERMISSION_DENIED", "TANDA_ACCESS_DENIED" ->
          "Source access denied; check connector account permissions";
      case "TANDA_RATE_LIMITED" -> "Source rate limited; retry according to connector backoff";
      case "CONNECTOR_SCHEMA_MISMATCH", "SCHEMA_MISMATCH", "TANDA_SCHEMA_MISMATCH" ->
          "Source schema rejected; inspect authorized retained evidence before retrying";
      case "TANDA_PUBLICATION_HELD" ->
          "Prior facts preserved; review retained capture before publication";
      case "SFTP_DELIVERY_HELD" ->
          "SFTP delivery retained and held; review its delivery recovery evidence";
      default ->
          "Ingestion failed; inspect this run's retained evidence and message-free stack frames before retrying";
    };
  }

  static String cause(Throwable failure) {
    if (failure == null) return null;
    var chain = new java.util.ArrayList<String>();
    var seen =
        java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<Throwable, Boolean>());
    for (Throwable cause = failure;
        cause != null && seen.add(cause) && chain.size() < 6;
        cause = cause.getCause())
      chain.add(
          cause instanceof com.goldys.platform.ingestion.port.ConnectorFetchException fetch
              ? cause.getClass().getName() + "(" + type(fetch.failureType()) + ")"
              : cause.getClass().getName());
    return "cause " + String.join(" <- ", chain);
  }

  static String frames(Throwable failure) {
    if (failure == null) return null;
    return Arrays.stream(failure.getStackTrace())
        .limit(100)
        .map(frame -> "\tat " + frame.toString())
        .collect(Collectors.joining("\n"));
  }
}
