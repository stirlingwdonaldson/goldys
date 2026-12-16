package com.goldys.platform.connectors.portal;

import com.goldys.platform.canonical.CanonicalPlatformFigureIngest;
import com.goldys.platform.canonical.PlatformFigureInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionProcessing;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class PlatformCaptureIngestService {
  static final String UNIDENTIFIED_SOURCE = "PLATFORM_SCRAPER";

  private final IngestionService ingestion;
  private final CanonicalPlatformFigureIngest figures;

  public PlatformCaptureIngestService(
      IngestionService ingestion, CanonicalPlatformFigureIngest figures) {
    this.ingestion = ingestion;
    this.figures = figures;
  }

  public void ingest(byte[] body) {
    PlatformCaptureParser.Envelope capture;
    ConnectorFetchException unreadable = null;
    try {
      capture = PlatformCaptureParser.envelope(body);
    } catch (ConnectorFetchException e) {
      capture = null;
      unreadable = e;
    }
    String report = capture == null ? "unidentified" : capture.report();
    UUID rawId =
        ingestion.ingestPushForProcessing(
            capture == null ? UNIDENTIFIED_SOURCE : capture.source(),
            "platform-scraper",
            FetchMethod.SCRAPE,
            "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "platform-scraper:" + report);
    var processing = IngestionProcessing.forPush(ingestion);
    var envelope = capture;
    var failure = unreadable;
    List<PlatformFigureInput> rows =
        processing.parse(
            rawId,
            () -> {
              if (failure != null) throw failure;
              return PlatformCaptureParser.figures(envelope, rawId);
            });
    processing.canonicalize(rawId, List.of(rows), figures::recordAll);
  }
}
