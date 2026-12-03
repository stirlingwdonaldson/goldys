package com.goldys.platform.connectors.opentable;

import com.goldys.platform.connectors.opentable.cdp.CdpException;
import com.goldys.platform.connectors.opentable.session.BrowserResponse;
import com.goldys.platform.connectors.opentable.session.OpenTableBrowser;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Duration;

public class OpenTableApiClient {
  static final int MAX_ATTEMPTS = 10;
  static final Duration FIRST_BACKOFF = Duration.ofSeconds(5);
  static final Duration MAX_BACKOFF = Duration.ofSeconds(90);

  @FunctionalInterface
  public interface Sleeper {
    void sleep(Duration duration);
  }

  private final OpenTableBrowser browser;
  private final Duration spacing;
  private final Sleeper sleeper;

  public OpenTableApiClient(OpenTableBrowser browser, Duration spacing, Sleeper sleeper) {
    this.browser = browser;
    this.spacing = spacing;
    this.sleeper = sleeper;
  }

  public boolean isAuthenticated() {
    try {
      return browser.isAuthenticated();
    } catch (CdpException e) {
      throw browserFailed(e);
    }
  }

  public BrowserResponse get(String path) {
    return send("GET", path, null, r -> null);
  }

  public BrowserResponse post(String path, String jsonBody) {
    return send("POST", path, jsonBody, r -> null);
  }

  public BrowserResponse get(
      String path, java.util.function.Function<BrowserResponse, java.util.UUID> rejected) {
    return send("GET", path, null, rejected);
  }

  public BrowserResponse post(
      String path,
      String body,
      java.util.function.Function<BrowserResponse, java.util.UUID> rejected) {
    return send("POST", path, body, rejected);
  }

  private BrowserResponse send(
      String method,
      String path,
      String jsonBody,
      java.util.function.Function<BrowserResponse, java.util.UUID> rejected) {
    java.util.List<java.util.UUID> rejectedIds = new java.util.ArrayList<>();
    Duration backoff = FIRST_BACKOFF;
    for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      sleeper.sleep(spacing);
      BrowserResponse response;
      try {
        response = browser.fetch(method, path, jsonBody);
      } catch (CdpException e) {
        throw rejectedFailure(
            "CONNECTOR_BROWSER_FAILED", "OpenTable browser sidecar unavailable", rejectedIds);
      }
      // Preserve rejected HTTP exchanges too, including each received retry response. A status
      // of zero has no HTTP response body and is only a transport failure.
      if (response.status() != 0 && (response.status() != 200 || !response.isJson())) {
        java.util.UUID rawId = rejected.apply(response);
        if (rawId != null) rejectedIds.add(rawId);
      }
      int status = response.status();
      if (status == 401 || status == 403) {
        throw rejectedFailure(
            "CONNECTOR_AUTH_FAILED",
            "OpenTable session ended (HTTP "
                + status
                + "); sign in again from Data health → Sync OpenTable",
            rejectedIds);
      }
      if (status == 429 || status >= 500 || status == 0) {
        sleeper.sleep(backoff);
        backoff =
            backoff.multipliedBy(2).compareTo(MAX_BACKOFF) > 0
                ? MAX_BACKOFF
                : backoff.multipliedBy(2);
        continue;
      }
      if (status != 200) {
        throw rejectedFailure(
            "CONNECTOR_FETCH_FAILED", "OpenTable endpoint returned HTTP " + status, rejectedIds);
      }
      if (!response.isJson()) {
        throw rejectedFailure(
            "CONNECTOR_SCHEMA_MISMATCH",
            "OpenTable endpoint returned a non-JSON response",
            rejectedIds);
      }
      return response;
    }
    throw rejectedFailure(
        "CONNECTOR_RATE_LIMITED",
        "OpenTable kept refusing requests after " + MAX_ATTEMPTS + " attempts",
        rejectedIds);
  }

  private static ConnectorFetchException rejectedFailure(
      String type, String message, java.util.List<java.util.UUID> ids) {
    return new ConnectorFetchException(
        type, message + (ids.isEmpty() ? "" : "; raw records " + ids));
  }

  private static ConnectorFetchException browserFailed(CdpException e) {
    return new ConnectorFetchException(
        "CONNECTOR_BROWSER_FAILED", "OpenTable browser sidecar unavailable: " + e.getMessage(), e);
  }
}
