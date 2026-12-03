package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;

@Service
public class LightspeedZReportIngestService {
  private final IngestionService ingestion;

  public LightspeedZReportIngestService(IngestionService ingestion) {
    this.ingestion = ingestion;
  }

  public void ingest(byte[] body) {
    ingestion.ingestPush(
        "LIGHTSPEED",
        "lightspeed-zreport",
        FetchMethod.FILE_EXPORT,
        "application/json",
        body,
        StandardCharsets.UTF_8.name(),
        "lightspeed-zreport");
  }
}
