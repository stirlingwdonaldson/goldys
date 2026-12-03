package com.goldys.platform.connectors.opentable;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;

@Service
public class OpenTableMenuItemsCsvIngestService {
  private final IngestionService ingestion;
  private final OpenTableMenuItemsCsvParser parser;

  public OpenTableMenuItemsCsvIngestService(
      IngestionService ingestion, OpenTableMenuItemsCsvParser parser) {
    this.ingestion = ingestion;
    this.parser = parser;
  }

  public void ingest(byte[] csv) {
    ingestion.ingestPush(
        "OPENTABLE",
        "opentable-menu-items",
        FetchMethod.FILE_EXPORT,
        "text/csv",
        csv,
        StandardCharsets.UTF_8.name(),
        "opentable-menu-items");

    parser.parse(csv);
  }
}
