package com.goldys.platform.connectors.tanda;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class TandaConnector implements SourceConnector {
  private final TandaClient client;
  private final String tokenFile;
  private final VenueClock clock;
  private final int historyDays;
  private final TandaPublicationService publication;
  private final LocalDate coverageStart;

  public TandaConnector(
      String tokenFile, int historyDays, VenueClock clock, TandaPublicationService publication) {
    this(new TandaClient(), tokenFile, historyDays, clock, publication);
  }

  @org.springframework.beans.factory.annotation.Autowired
  public TandaConnector(
      @Value("${tanda.token-file:}") String tokenFile,
      @Value("${tanda.history-days:30}") int historyDays,
      @Value("${tanda.coverage-start:2026-11-23}") String coverageStart,
      VenueClock clock,
      TandaPublicationService publication) {
    this(
        new TandaClient(),
        tokenFile,
        historyDays,
        LocalDate.parse(coverageStart),
        clock,
        publication);
  }

  TandaConnector(
      TandaClient client,
      String tokenFile,
      int historyDays,
      VenueClock clock,
      TandaPublicationService publication) {
    this(client, tokenFile, historyDays, LocalDate.MIN, clock, publication);
  }

  TandaConnector(
      TandaClient client,
      String tokenFile,
      int historyDays,
      LocalDate coverageStart,
      VenueClock clock,
      TandaPublicationService publication) {
    this.coverageStart = java.util.Objects.requireNonNull(coverageStart);
    this.publication = java.util.Objects.requireNonNull(publication);
    if (historyDays < 1 || historyDays > 366)
      throw new IllegalArgumentException("Tanda history days must be 1–366");
    this.client = client;
    this.tokenFile = tokenFile;
    this.historyDays = historyDays;
    this.clock = clock;
  }

  @Override
  public String sourceSystem() {
    return "TANDA";
  }

  @Override
  public String connectorName() {
    return "tanda-api";
  }

  @Override
  public void fetch(String watermark, IngestionSink sink) {
    String token = readToken();
    LocalDate today = clock.today();
    LocalDate from = today.minusDays(historyDays - 1L);
    if (from.isBefore(coverageStart)
        || (coverageStart.isAfter(today.minusDays(366))
            && publication.needsShiftHistory(coverageStart)))
      from = coverageStart.isAfter(today) ? today : coverageStart;
    var receipt = publication.begin(from, today, today.plusDays(14), clock.zone());
    try {
      var plan = TandaCapturePlan.publication(from, today, today.plusDays(14));
      for (int ordinal = 0; ordinal < plan.size(); ordinal++) {
        capture(plan.get(ordinal), ordinal, receipt, token, sink);
      }
      publication.publish(receipt);
    } catch (RuntimeException e) {
      publication.hold(
          receipt,
          e instanceof ConnectorFetchException failure
              ? failure.failureType()
              : "TANDA_CAPTURE_FAILED");
      throw e;
    }
  }

  private void capture(
      TandaCapturePlan.Request request,
      int ordinal,
      java.util.UUID receipt,
      String token,
      IngestionSink sink) {
    for (int page = 1; page <= 1000; page++) {
      String path = TandaPublicationService.path(request, page);
      byte[] bytes = client.get(path, token);
      var rawId =
          sink.accept(
              new FetchedPayload(
                  FetchMethod.API,
                  "application/json",
                  bytes,
                  "UTF-8",
                  "tanda-" + request.dataset(),
                  path));
      publication.retain(receipt, ordinal, page, rawId);
      int count;
      try {
        var data = new com.fasterxml.jackson.databind.ObjectMapper().readTree(bytes);
        if (data == null || !data.isArray()) throw new IOException();
        count = data.size();
      } catch (IOException e) {
        throw new ConnectorFetchException(
            "TANDA_SCHEMA_MISMATCH",
            "Tanda " + request.dataset() + " was not an array. Raw response retained for review.");
      }
      if (!request.paged() || count < 100) return;
    }
    throw new ConnectorFetchException(
        "TANDA_PAGE_LIMIT", "Tanda pagination exceeded the capture limit; data is incomplete.");
  }

  private String readToken() {
    if (tokenFile.isBlank())
      throw new ConnectorFetchException(
          "TANDA_NOT_CONFIGURED",
          "Set up the Tanda token using ops/tanda-token.py, then configure TANDA_TOKEN_FILE.");
    try {
      Path path = Path.of(tokenFile);
      if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)
          || !Files.getPosixFilePermissions(path, LinkOption.NOFOLLOW_LINKS)
              .equals(PosixFilePermissions.fromString("rw-------"))
          || Files.size(path) > 4097) throw new IOException();
      String token = Files.readString(path).strip();
      if (token.isBlank() || !token.matches("[A-Za-z0-9._~-]{16,4096}")) throw new IOException();
      return token;
    } catch (IOException | RuntimeException e) {
      throw new ConnectorFetchException(
          "TANDA_TOKEN_FILE",
          "Tanda token file must be a regular owner-readable 0600 file containing a valid token. Check configuration without sharing its contents.");
    }
  }
}
