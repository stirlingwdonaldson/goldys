package com.goldys.platform.connectors.opentable;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;

@Service
public class OpenTableCsvIngestService {
  private final IngestionService ingestion;

  public OpenTableCsvIngestService(IngestionService ingestion) {
    this.ingestion = ingestion;
  }

  public void ingest(byte[] csv) {
    ingestion.ingestPush(
        "OPENTABLE",
        "opentable-csv-drop",
        FetchMethod.FILE_EXPORT,
        "text/csv",
        csv,
        StandardCharsets.UTF_8.name(),
        "opentable-csv-drop");
  }
}
